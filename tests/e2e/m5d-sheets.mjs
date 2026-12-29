/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5-D contact sheet: the pop-up over each room. Needs ImageMagick. node tests/e2e/m5d-sheets.mjs <base> <tier> <w> <h> <out jpg> <tmp dir>
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, tier, W, H, outFile, tmp] = process.argv.slice(2); const w = +W, h = +H; const touch = w < 500;
mkdirSync(tmp, { recursive: true });
const PAGES = [['projects', '/projects/unified-quant-system'], ['categories', '/projects/data'], ['work', '/work/bci'], ['research', '/research/confidence-scored-nutrition'], ['education', '/education/simon-fraser-university'], ['personal', '/personal/basketball'], ['press', '/press'], ['room list (In this room)', '/projects']];
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const files = [];
for (const [i, [label, route]] of PAGES.entries()) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, ignoreHTTPSErrors: true })).newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log('ERR', route, m.text().slice(0, 120)));
  await p.goto(`${base}${route}?mode=motion&quality=${tier}`); await p.waitForTimeout(6500);
  if (label.startsWith('room list')) { await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => /in this room/i.test(e.textContent))?.click()); await p.waitForTimeout(1500); }
  const f = `${tmp}/${String(i).padStart(2, '0')}.png`; await p.screenshot({ path: f }); files.push([f, label]); await p.context().close();
}
await b.close();
const cw = w >= 1000 ? 420 : w >= 380 ? 230 : 190;
const cells = files.flatMap(([f, l]) => ['(', f, '-resize', `${cw}x`, '-gravity', 'North', '-background', '#222', '-fill', 'white', '-pointsize', '13', '-splice', '0x20', '-annotate', '+0+3', l, ')']);
const cols = w >= 1000 ? 3 : 4; const rowFiles = [];
for (let r = 0; r * cols < files.length; r++) { const rf = `${tmp}/row${r}.png`; execFileSync('magick', [...cells.slice(r * cols * 18, (r + 1) * cols * 18), '+append', rf]); rowFiles.push(rf); }
execFileSync('magick', [...rowFiles, '-append', '-quality', '70', outFile]);
console.log(w + 'x' + h, files.length, 'frames ->', outFile);
