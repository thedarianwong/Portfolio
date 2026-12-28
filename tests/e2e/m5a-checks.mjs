/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5-A browser checks: skips, back, reduced motion, simple mode, rotation, deep-link close, swipe on a plate.
// node tests/e2e/m5a-checks.mjs <base> [gl]
import { chromium } from '@playwright/test';
const [base, gl] = process.argv.slice(2);
const q = gl ? 'forceWebGL=1&quality=low' : 'quality=low';
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const say = (...a) => console.log(...a);
const errs = [];
async function open(vp, touch, path, extra = {}) {
  const ctx = await browser.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: touch, isMobile: touch, ...extra });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 200)}`));
  page.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  await page.goto(`${base}${path}${path.includes('?') ? '&' : '?'}${q}`);
  return page;
}
const st = (p) => p.evaluate(() => window.__hall.state());
const nm = async (p) => { const s = await st(p); return s.name + (s.room ? ':' + s.room : '') + (s.id ? ':' + s.id : ''); };
async function warm() { /* scene preload */ }
// 1. skip at two beats per room, then back mid-walk
for (const room of ['work', 'research']) {
  for (const t of [1800, 5800]) {
    const p = await open({ width: 1280, height: 800 }, false, '/court');
    await p.waitForTimeout(5000);
    await p.evaluate((r) => document.querySelector(`a[href="/${r}"]`).click(), room);
    await p.waitForFunction(() => window.__hall.state().name === 'walkIn', null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(t);
    const before = await nm(p);
    const t0 = Date.now();
    await p.keyboard.press('Space');
    await p.waitForFunction((r) => { const s = window.__hall.state(); return s.name === 'room' && s.room === r; }, room, { timeout: 4000 }).catch(() => {});
    say(`SKIP ${room} @${t}ms: ${before} -> ${await nm(p)} in ${Date.now() - t0}ms; url ${new URL(p.url()).pathname}`);
    await p.context().close();
  }
  const p = await open({ width: 1280, height: 800 }, false, '/court');
  await p.waitForTimeout(5000);
  await p.evaluate((r) => document.querySelector(`a[href="/${r}"]`).click(), room);
  await p.waitForFunction(() => window.__hall.state().name === 'walkIn', null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(3500);
  await p.goBack(); await p.waitForTimeout(1500);
  say(`BACK mid-walk ${room}: state ${await nm(p)} url ${new URL(p.url()).pathname}`);
  await p.waitForTimeout(1500);
  say(`  still ${await nm(p)} after 1.5s more`);
  await p.context().close();
}
// 2. reduced motion with ?mode=motion
for (const room of ['work', 'research']) {
  const p = await open({ width: 1280, height: 800 }, false, `/${room}?mode=motion`, { reducedMotion: 'reduce' });
  await p.waitForTimeout(2500);
  say(`REDUCED ?mode=motion /${room}: mode ${await p.evaluate(() => window.__hall.mode())} state ${await nm(p)} canvas ${await p.evaluate(() => !!document.querySelector('canvas'))}`);
  await p.context().close();
  const p2 = await open({ width: 1280, height: 800 }, false, `/court?mode=motion`, { reducedMotion: 'reduce' });
  await p2.waitForTimeout(5000);
  const t0 = Date.now();
  await p2.evaluate((r) => document.querySelector(`a[href="/${r}"]`)?.click(), room);
  await p2.waitForFunction((r) => { const s = window.__hall.state(); return s.name === 'room' && s.room === r; }, room, { timeout: 15000 }).catch(() => {});
  say(`  court->${room} reduced: ${await nm(p2)} in ${Date.now() - t0}ms`);
  await p2.context().close();
}
// 3. simple mode
for (const route of ['/work', '/research']) {
  const p = await open({ width: 1280, height: 800 }, false, `${route}?mode=simple`);
  await p.waitForTimeout(1200);
  say(`SIMPLE ${route}: canvas ${await p.evaluate(() => !!document.querySelector('canvas'))} h1 "${await p.evaluate(() => document.querySelector('h1')?.textContent)}" links ${await p.evaluate(() => document.querySelectorAll('main a').length)}`);
  await p.context().close();
}
// 4. phone: rotate at side stop, swipe starting on plate, deep link close
const ph = await open({ width: 390, height: 844 }, true, '/court');
await ph.waitForTimeout(6000);
await ph.evaluate(() => document.querySelector('a[href="/work"]').click());
await ph.waitForFunction(() => { const s = window.__hall.state(); return s.name === 'room'; }, null, { timeout: 30000 });
await ph.waitForTimeout(800);
const cdp = await ph.context().newCDPSession(ph);
async function swipe(p, x, y, dx) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 6, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const plateRect = () => ph.evaluate(() => { const l = [...document.querySelectorAll('#hall-stage a')].filter((a) => a.getAttribute('href')?.startsWith('/work/')).map((a) => ({ id: a.getAttribute('href'), r: a.getBoundingClientRect() })).filter((o) => o.r.width > 100); return l.map((o) => `${o.id}@${Math.round(o.r.x)},${Math.round(o.r.y)} ${Math.round(o.r.width)}x${Math.round(o.r.height)}`); });
say('PHONE plates at start', await plateRect());
await swipe(ph, 195, 640, -160); await ph.waitForTimeout(900);
say('after swipe left', await nm(ph), await plateRect());
const pr = await ph.evaluate(() => { const a = [...document.querySelectorAll('#hall-stage a')].find((a) => a.getAttribute('href')?.startsWith('/work/') && a.getBoundingClientRect().width > 100); if (!a) return null; const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
say('plate centre', pr);
if (pr) {
  await swipe(ph, pr.x + 60, pr.y, -120); await ph.waitForTimeout(900);
  say('swipe starting ON plate:', await nm(ph), await plateRect());
}
// rotate at side stop
await ph.setViewportSize({ width: 844, height: 390 }); await ph.waitForTimeout(1200);
say('rotated landscape:', await nm(ph), await plateRect());
await ph.setViewportSize({ width: 390, height: 844 }); await ph.waitForTimeout(1200);
say('rotated back:', await nm(ph), await plateRect());
await ph.context().close();
// deep link exhibit, close
for (const [vp, touch] of [[{ width: 1280, height: 800 }, false], [{ width: 390, height: 844 }, true]]) {
  const p = await open(vp, touch, '/work/bci');
  await p.waitForTimeout(2500);
  say(`DEEPLINK /work/bci ${vp.width}: ${await nm(p)}`);
  await p.evaluate(() => [...document.querySelectorAll('button, a')].find((b) => /close/i.test((b.textContent ?? '') + (b.ariaLabel ?? '')))?.click());
  await p.waitForTimeout(1500);
  say(`  closed: ${await nm(p)} url ${new URL(p.url()).pathname}`);
  await p.context().close();
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 8));
await browser.close();
