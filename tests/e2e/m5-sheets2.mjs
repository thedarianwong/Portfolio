/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5 contact sheet from a REAL run: plays the walk-in in real time, keeps screencast frames, and picks the frame at each beat label's time.
// Needs ImageMagick. node tests/e2e/m5-sheets2.mjs <base> <tier> <room> <desk|phone> <out jpg> <tmp dir> '<label times json>'
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, tier, room, size, outFile, tmp, timesJson] = process.argv.slice(2);
const times = JSON.parse(timesJson);
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
mkdirSync(tmp, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const c = await b.newContext({ viewport: vp, hasTouch: phone, isMobile: phone, ignoreHTTPSErrors: true });
const p = await c.newPage(); const cdp = await c.newCDPSession(p);
p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log('ERR', m.text().slice(0, 140)));
const frames = []; cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined); });
await p.goto(`${base}/court?mode=motion&quality=${tier}`); await p.waitForTimeout(6500);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80 });
if (phone) await p.locator('.jumbo-btn').click();
await p.waitForTimeout(250);
await p.evaluate((r) => document.querySelector(`nav.jumbotron a[data-room="${r}"]`).click(), room);
await p.waitForFunction(() => window.__hall.state().name === 'walkIn', null, { timeout: 5000 });
const t0 = Date.now();
await p.waitForFunction((r) => { const s = window.__hall.state(); return s.name === 'room' && s.room === r; }, room, { timeout: 30000 });
const took = Date.now() - t0; await p.waitForTimeout(300); await cdp.send('Page.stopScreencast'); await b.close();
const first = frames.find(([t]) => t >= t0 - 40)?.[0] ?? frames[0][0];
const picks = Object.entries(times).map(([label, at]) => {
  const want = first + (label === 'end' ? Math.min(at, took / 1000) - 0.1 : at + 0.15) * 1000;
  let best = frames[0]; for (const f of frames) if (Math.abs(f[0] - want) < Math.abs(best[0] - want)) best = f;
  return [label, at, best];
});
const files = picks.map(([label, at, f], i) => { const file = `${tmp}/${String(i).padStart(2, '0')}.jpg`; writeFileSync(file, Buffer.from(f[1], 'base64')); return [file, `${label} ${at}s (frame at ${((f[0] - first) / 1000).toFixed(2)}s)`]; });
const w = phone ? 240 : 400;
const cells = files.flatMap(([f, l]) => ['(', f, '-resize', `${w}x`, '-gravity', 'North', '-background', '#222', '-fill', 'white', '-pointsize', '13', '-splice', '0x20', '-annotate', '+0+3', l, ')']);
const cols = phone ? 5 : 3;
const rows = []; for (let i = 0; i < files.length; i += cols) rows.push(cells.slice(i * 18, (i + cols) * 18));
const rowFiles = rows.map((r, i) => { const rf = `${tmp}/row${i}.jpg`; execFileSync('magick', [...r, '+append', rf]); return rf; });
execFileSync('magick', [...rowFiles, '-append', '-quality', '70', outFile]);
console.log(room, size, 'walk-in took', took, 'ms;', files.length, 'frames ->', outFile);
