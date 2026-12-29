/* eslint-disable no-undef -- this script mixes Node code and code that runs in the page (window, document) */
// M5-C flow check: reveal, five stops, wrap, a tap mid-turn, back, drag; headless.
// node tests/e2e/m5c-flow.mjs <base url> <out dir> [gl]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, out, gl] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const q = `?quality=medium${gl ? '&forceWebGL=1' : ''}`;
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
for (const [size, viewport] of [['desk', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  const phone = size === 'phone';
  const ctx = await browser.newContext({ viewport, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && console.log(size, 'CONSOLE', m.text().slice(0, 200)));
  p.on('pageerror', (e) => console.log(size, 'PAGEERROR', e.message));
  const shot = (name) => p.screenshot({ path: `${out}/${size}-${name}.png` });
  const state = () => p.evaluate(() => { const s = window.__hall.state(); return s.name + (s.room ? ':' + s.room : ''); });
  const facing = () => p.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.textContent).filter(Boolean).join('|'));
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
  // Reveal beats, from the front door.
  await p.goto(`${base}/${q}`);
  await p.waitForTimeout(2500);
  const labels = await p.evaluate(() => window.__hall.labels('reveal'));
  for (const [i, label] of labels.entries()) { await p.evaluate((l) => window.__hall.seek(l, 'reveal'), label); await shot(`reveal-${i}-${label.replace(':', '')}`); }
  // The court, all the way round to the right, then once left.
  await p.goto(`${base}/court${q}`);
  await p.waitForTimeout(5000);
  await shot('stop-0');
  for (let i = 1; i <= 5; i++) { await drag(-150); await p.waitForTimeout(1900); await shot(`stop-${i}`); console.log(size, 'right', i, await facing(), await state()); }
  await drag(150); await p.waitForTimeout(1900); console.log(size, 'left', await facing());
  // Three quick turns keep going the same way.
  for (let i = 0; i < 3; i++) { await drag(-150); await p.waitForTimeout(150); }
  await p.waitForTimeout(3000); console.log(size, 'three quick right', await facing());
  // Tap a tunnel: face the Locker room, then press the middle of the mouth.
  await p.goto(`${base}/court${q}`); await p.waitForTimeout(5000);
  await drag(-150); await p.waitForTimeout(450); await shot('midturn');
  await (phone ? p.touchscreen.tap(viewport.width / 2, viewport.height / 2) : p.mouse.click(viewport.width / 2, viewport.height / 2));
  await p.waitForTimeout(250); console.log(size, 'tap mid-turn', await state());
  await p.waitForTimeout(1300); await shot('walk-1550');
  await p.waitForFunction(() => window.__hall.state().name === 'room', null, { timeout: 20000 }).catch(() => console.log(size, 'NO ROOM'));
  console.log(size, 'arrived', await state());
  await p.waitForTimeout(600);
  await p.evaluate(() => [...document.querySelectorAll('a, button')].find((b) => /back to court/i.test(b.textContent))?.click());
  await p.waitForTimeout(1900); console.log(size, 'back', await state(), await facing()); await shot('back');
  await ctx.close();
}
await browser.close();
