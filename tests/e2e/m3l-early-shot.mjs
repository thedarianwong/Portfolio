/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M3-L: shoot as early as possible, while the warm-up (sliced court draw on high) is still running behind the door.
// Per run (hardware GPU, fresh browser): the make time, when the door lifts (#front-door leaves or fades), the wait between
// the make and the lift, the worst frame over that wait and the reveal, and the darkest frame seen from the lift
// onwards (mean luminance of the canvas, 16x16 downsample, every frame): a partly drawn court would read black.
//   node tests/e2e/m3l-early-shot.mjs --base https://localhost:4462 --label branch --runs 6 --config high-webgpu,high-webgl
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const base = opt('base'); const runs = +opt('runs', 6); const label = opt('label', 'run'); const out = opt('out');
const configs = opt('config', 'high-webgpu,high-webgl').split(',');
const browser = await chromium.launch({ channel: 'chromium' });
const result = { label, configs: {} };
for (const cfg of configs) {
  const [tier, backend] = cfg.split('-');
  const rows = [];
  for (let run = 0; run < runs; run++) {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      const w = window; w.__e = { make: null, lift: null, maxGap: 0, minLum: 255, lums: [] };
      const probe = document.createElement('canvas'); probe.width = probe.height = 16; const g = probe.getContext('2d', { willReadFrequently: true });
      let last = performance.now();
      const tick = (n) => {
        const e = w.__e; const s = w.__hall && w.__hall.state().name;
        if (e.make === null && s && s !== 'frontDoor') e.make = n;
        const door = document.querySelector('#front-door');
        if (e.make !== null) {
          e.maxGap = Math.max(e.maxGap, n - last);
          if (e.lift === null && (!door || Number(getComputedStyle(door).opacity) < 1)) e.lift = n;
          const cv = document.querySelector('canvas.hall-canvas');
          if (e.lift !== null && cv && n - e.lift < 4000) { try { g.drawImage(cv, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; const lum = t / (256 * 3); e.lums.push(Math.round(lum)); } catch { /* tainted or not drawable */ } }
        }
        last = n; requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const q = `quality=${tier}${backend === 'webgl' ? '&forceWebGL=1' : ''}`;
    await page.goto(`${base}/?mode=motion&${q}`);
    await page.locator('.door-shoot').waitFor({ timeout: 60_000 });
    const t0 = await page.evaluate(() => Math.round(performance.now()));
    for (let i = 0; i < 16; i++) { // shoot straight away, again after each miss
      await page.evaluate(() => document.querySelector('.door-shoot')?.click());
      let moved = false;
      for (let j = 0; j < 60; j++) { if ((await page.evaluate(() => window.__hall.state().name)) !== 'frontDoor') { moved = true; break; } await page.waitForTimeout(100); }
      if (moved) break;
    }
    // Screenshot burst from the make: after the door is gone (opacity 0 or removed) the canvas must already show a full court.
    const lums = [];
    const t = Date.now();
    while (Date.now() - t < 4500) {
      const doorGone = await page.evaluate(() => { const d = document.querySelector('#front-door'); return !d || Number(getComputedStyle(d).opacity) === 0; });
      const png = await page.screenshot();
      if (doorGone) {
        const f = join(tmpdir(), `m3l-early-${process.pid}.png`);
        writeFileSync(f, png);
        // bottom 40% of the viewport is the floor; the whole frame's mean as well
        const lumFloor = Number(execSync(`magick ${f} -gravity south -crop 100%x40%+0+0 -colorspace Gray -format "%[fx:mean*255]" info:`).toString());
        const lumAll = Number(execSync(`magick ${f} -colorspace Gray -format "%[fx:mean*255]" info:`).toString());
        lums.push([Math.round(lumFloor), Math.round(lumAll)]);
      }
    }
    const e = await page.evaluate(() => window.__e);
    rows.push({ shootableAt: t0, makeAt: Math.round(e.make), waitMakeToDoorFadeStartMs: e.lift && e.make ? Math.round(e.lift - e.make) : null, maxGapMs: Math.round(e.maxGap), framesAfterDoorGone: lums.length, darkestFloorLum: Math.min(...lums.map((x) => x[0])), darkestFrameLum: Math.min(...lums.map((x) => x[1])), firstLums: lums.slice(0, 5) });
    await ctx.close();
  }
  result.configs[cfg] = rows;
  const w = rows.map((r) => r.waitMakeToDoorFadeStartMs);
  console.log(label, cfg, 'waitMakeToDoorFadeStart', JSON.stringify(w), 'maxGap', JSON.stringify(rows.map((r) => r.maxGapMs)), 'darkestFloorLum', JSON.stringify(rows.map((r) => r.darkestFloorLum)), 'frames', JSON.stringify(rows.map((r) => r.framesAfterDoorGone)), 'first', JSON.stringify(rows[0].firstLums));
}
if (out) writeFileSync(out, JSON.stringify(result, null, 2));
await browser.close(); process.exit(0);
