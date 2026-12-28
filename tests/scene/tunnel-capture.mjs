/* eslint-disable no-undef -- mixes Node code and code that runs in the page (window, document) */
// Captures for "tunnels become part of the stands": the five court stops, and the walk-ins to the two front tunnels at each of their labels,
// at 1280x800 and 390x844, headless. Not a vitest test. node tests/scene/tunnel-capture.mjs <base url> <out dir> [gl]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, out, gl] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const q = `?quality=medium${gl ? '&forceWebGL=1' : ''}`;
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const only = process.env.ONLY;
for (const [size, viewport] of [['desk', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  if (only && only !== size) continue;
  const phone = size === 'phone';
  const ctx = await browser.newContext({ viewport, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 1 : Number(process.env.DPR ?? 2) });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && console.log(size, 'CONSOLE', m.text().slice(0, 200)));
  p.on('pageerror', (e) => console.log(size, 'PAGEERROR', e.message));
  const shot = (name) => p.screenshot({ path: `${out}/${size}-${name}.png` });
  const cdp = await ctx.newCDPSession(p);
  async function drag(dx, y = viewport.height * 0.62) {
    const x = viewport.width / 2;
    if (phone) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 6, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y, { steps: 6 }); await p.mouse.up();
    }
  }
  await p.goto(`${base}/court${q}`);
  await p.waitForTimeout(6000);
  await shot('stop-hoop');
  const names = ['work', 'research', 'press', 'projects'];
  for (const n of names) { await drag(-150); await p.waitForTimeout(2100); await shot(`stop-${n}`); }
  // Walk-ins to the two front tunnels, at each of their labels (the seek goes through the cut and into the corridor).
  for (const room of ['projects', 'work']) {
    await p.goto(`${base}/court${q}`);
    await p.waitForTimeout(6000);
    const labels = await p.evaluate((r) => window.__hall.labels(r), room);
    console.log(size, room, labels.join(' '));
    for (const [i, l] of labels.entries()) {
      await p.evaluate(([l2, r]) => window.__hall.seek(l2, r), [l, room]);
      await p.waitForTimeout(350);
      await shot(`walk-${room}-${String(i).padStart(2, '0')}-${l.replace(/[^a-z0-9]/gi, '')}`);
    }
  }
  // The real walk-in to each front tunnel, played at speed: a frame every ~150 ms until the room stands.
  if (process.env.PLAY !== '0') {
    for (const [room, name] of [['projects', 'Walk of Fame'], ['work', 'Locker Room']]) {
      await p.goto(`${base}/court${q}`);
      await p.waitForTimeout(6000);
      await p.evaluate((n) => { const b = [...document.querySelectorAll('a, button')].find((x) => x.textContent.trim().startsWith(n)); b?.click(); }, phone ? name : name);
      const t0 = Date.now();
      let i = 0;
      while (Date.now() - t0 < 9500) {
        await shot(`play-${room}-${String(i++).padStart(3, '0')}`);
      }
      console.log(size, room, 'frames', i);
    }
  }
  await ctx.close();
}
await browser.close();
