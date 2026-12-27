/* eslint-disable no-undef -- this script mixes Node code and code that runs in the page (window, document) */
// M5-A flow check: real walk-ins, swipes, tap, close, back; headless. node tests/e2e/m5a-flow.mjs <base> <out>
import { chromium } from '@playwright/test';
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const say = (...a) => console.log(...a);
async function open(viewport, touch, path) {
  const ctx = await browser.newContext({ viewport, ignoreHTTPSErrors: true, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && say('CONSOLE', m.text().slice(0, 300)));
  page.on('pageerror', (e) => say('PAGEERROR', e.message));
  await page.goto(base + path + '?quality=low');
  await page.evaluate(() => window.__hall.seek('end'));
  return page;
}
const state = (p) => p.evaluate(() => JSON.stringify(window.__hall.state()));
const shown = (p) => p.evaluate(() => [...document.querySelectorAll('#hall-stage a, #hall-stage button')].map((e) => {
  const r = e.getBoundingClientRect(); return `${(e.getAttribute('aria-label') ?? e.textContent).trim().replace(/\s+/g, ' ')} [${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} o${getComputedStyle(e).opacity}${e.ariaDisabled ? ' dis' : ''}]`; }).join(' | '));
async function swipe(p, dx) {
  const c = await p.context().newCDPSession(p);
  const [x, y] = [195, 640];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 6; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 6, y }] });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
for (const room of ['work', 'research']) {
  const p = await open({ width: 1280, height: 800 }, false, '/' + room);
  await p.waitForTimeout(800);
  say(room, 'desktop deep link', await state(p), '\n  ', await shown(p));
  await p.context().close();
}
const p = await open({ width: 390, height: 844 }, true, '/court');
await p.reload();
await p.waitForTimeout(6000);
for (const room of ['work', 'research']) {
  await p.evaluate((r) => { const a = document.querySelector(`a[href="/${r}"]`); a.click(); }, room);
  const t = Date.now();
  await p.waitForFunction((r) => { const s = window.__hall.state(); return s.name === 'room' && s.room === r; }, room, { timeout: 30000 });
  say(room, 'phone walk-in took', Date.now() - t, 'ms');
  await p.waitForTimeout(700);
  say('  ', await shown(p));
  await p.screenshot({ path: `${out}/${room}-0.png` });
  if (room === 'work') {
    for (const [i, dx] of [[1, -160], [2, -160], [3, -160], [4, 160], [5, 160], [6, 160], [7, 160], [8, 160], [9, 160], [10, 160]]) {
      await swipe(p, dx); await p.waitForTimeout(900);
      await p.screenshot({ path: `${out}/work-${i}.png` });
      say('  swipe', dx, await p.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 30)), await state(p));
    }
    say('  ', await shown(p));
    await swipe(p, -160); await p.waitForTimeout(900);
    await p.touchscreen.tap(195, 420); await p.waitForTimeout(900);
    say('  tap', await state(p)); await p.screenshot({ path: `${out}/work-open.png` });
    await p.evaluate(() => [...document.querySelectorAll('button, a')].find((b) => /close/i.test(b.textContent + b.ariaLabel))?.click()); await p.waitForTimeout(900);
    say('  close', await state(p)); await p.screenshot({ path: `${out}/work-closed.png` });
  }
  await p.evaluate(() => [...document.querySelectorAll('button, a')].find((b) => /back to court/i.test(b.textContent))?.click());
  await p.waitForTimeout(1800);
  say('  back', await state(p)); await p.screenshot({ path: `${out}/${room}-back.png` });
}
await browser.close();
