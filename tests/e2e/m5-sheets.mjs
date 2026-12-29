/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5 contact sheets. Needs ImageMagick. node tests/e2e/m5-sheets.mjs <base> <tier> <stops|tunnels|retire> <desk|phone> <out jpg> <tmp dir>
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, tier, what, size, outFile, tmp] = process.argv.slice(2);
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const open = async (path) => { const p = await (await b.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone })).newPage(); p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log('ERR', m.text().slice(0, 140))); await p.goto(`${base}${path}?mode=motion&quality=${tier}`); await p.waitForTimeout(6500); return p; };
const files = []; let i = 0;
const shot = async (p, label) => { const f = `${tmp}/${String(i++).padStart(2, '0')}.png`; await p.screenshot({ path: f }); files.push([f, label]); };
const seek = async (p, label, path) => { await p.evaluate(([l, pa]) => window.__hall.seek(l, pa), [label, path]); await p.waitForTimeout(500); };
if (what === 'stops') {
  const p = await open('/court');
  for (let s = 0; s < 5; s++) { await shot(p, `stop ${s}`); await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => /look right/i.test(e.ariaLabel || e.textContent))?.click()); await p.waitForTimeout(1800); }
} else if (what === 'tunnels') {
  for (const room of ['work', 'projects']) {
    const p = await open('/court');
    const labels = await p.evaluate((r) => window.__hall.labels(r), room);
    const want = labels.filter((l) => /^(turn|pull|tunnel)/.test(l));
    for (const l of want) { const q = await open('/court'); await seek(q, l, room); await shot(q, `${room} ${l}`); await q.context().close(); }
    await p.context().close();
  }
} else {
  const p0 = await open('/court'); await shot(p0, 'hoop view'); await p0.context().close();
  const labels = await (await open('/court')).evaluate(() => window.__hall.labels('education'));
  for (const l of labels) { const q = await open('/court'); await seek(q, l, 'education'); await shot(q, l); await q.context().close(); }
}
await b.close();
const args = files.flatMap(([f, l]) => ['(', f, '-resize', phone ? '260x' : '420x', '-gravity', 'North', '-background', '#222', '-fill', 'white', '-pointsize', '14', '-splice', '0x22', '-annotate', '+0+3', l, ')']);
execFileSync('magick', [...args, '+append', '-quality', '82', outFile]);
console.log(what, size, files.length, 'frames', outFile);
