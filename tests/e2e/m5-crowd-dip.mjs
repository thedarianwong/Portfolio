/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5 fix checks, phone-shaped window, low tier. Needs ImageMagick. node tests/e2e/m5-crowd-dip.mjs <base> <out dir> <sway|dip>
//  sway: stand still at the hoop for 13 s; difference between consecutive frames must show no spike at one moment (the crowd used to jump every 5.7 s).
//  dip:  the 11 model files arrive 1 s apart; press ArrowRight about 6.4 s after navigating (inside the 0.25 s light dip),
//        then wait: the models must come in with one more dip once the view is still. Prints the dips found in the frames.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, out0, mode] = process.argv.slice(2);
const out = `${out0}/${mode}`; rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ignoreHTTPSErrors: true });
const p = await c.newPage(); const cdp = await c.newCDPSession(p);
const frames = []; cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined); });
let n = 0;
if (mode === 'dip') await p.route('**/assets/court/*.glb', async (r) => { const i = n++; await new Promise((res) => setTimeout(res, 1000 * (i + 1))); await r.continue().catch(() => undefined); });
const t0 = Date.now();
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 50, maxWidth: 98, maxHeight: 211 });
await p.goto(`${base}/court?quality=low`);
if (mode === 'sway') { await p.waitForTimeout(8000); frames.length = 0; await p.waitForTimeout(13000); }
else {
  await p.waitForTimeout(Math.max(0, 6400 - (Date.now() - t0)));
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(22000);
}
await cdp.send('Page.stopScreencast'); const requests = n; await b.close();
const start = frames[0]?.[0] ?? 0;
frames.forEach(([t, d], i) => writeFileSync(`${out}/${String(i).padStart(4, '0')}_${Math.round(t - start)}.jpg`, Buffer.from(d, 'base64')));
const sh = (s) => execFileSync('sh', ['-c', s], { maxBuffer: 1e9 }).toString();
if (mode === 'sway') {
  const names = sh(`cd ${out} && ls *.jpg`).trim().split('\n');
  const diffs = [];
  for (let i = 1; i < names.length; i++) {
    const r = sh(`cd ${out} && magick compare -metric MAE ${names[i - 1]} ${names[i]} null: 2>&1 || true`).trim();
    diffs.push([+(/\(([\d.e-]+)\)/.exec(r)?.[1] ?? 0), names[i].split('_')[1].replace('.jpg', '')]);
  }
  const sorted = diffs.map((d) => d[0]).sort((x, y) => x - y); const med = sorted[Math.floor(sorted.length / 2)];
  const top = [...diffs].sort((x, y) => y[0] - x[0]).slice(0, 4);
  console.log(`sway: ${frames.length} frames, median diff ${med.toFixed(5)}, top`, top.map(([d, t]) => `${d.toFixed(5)}@${t}ms`).join(' '), 'max/median', (top[0][0] / (med || 1e-9)).toFixed(1));
} else {
  const lines = sh(`cd ${out} && magick *.jpg -colorspace Gray -format "%[fx:mean] %f\\n" info:`).trim().split('\n').map((l) => l.split(' '));
  const vals = lines.map(([m, f]) => [+m, +f.split('_')[1].replace('.jpg', '')]);
  const sorted = vals.map((v) => v[0]).sort((x, y) => x - y); const med = sorted[Math.floor(sorted.length / 2)];
  const dips = []; let cur = null;
  for (const [m, t] of vals) { if (m < med * 0.85) { if (cur === null) cur = [t, t, m]; else { cur[1] = t; cur[2] = Math.min(cur[2], m); } } else if (cur) { dips.push(cur); cur = null; } }
  if (cur) dips.push(cur);
  console.log(`dip: ${frames.length} frames, glb requests ${requests}, median brightness ${med.toFixed(3)}, dips (start ms, end ms, min):`, dips.map((d) => `${d[0]}-${d[1]} ${d[2].toFixed(3)}`).join(' | ') || 'none');
}
