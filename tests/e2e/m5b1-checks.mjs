/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5-B1 browser checks for The Retirement: ways in, skip, browser back, deep link, reduced motion, simple mode, rotation.
// node tests/e2e/m5b1-checks.mjs <base> <desk|phone> <low|high> [gl]
import { chromium } from '@playwright/test';
const [base, size, tier, gl] = process.argv.slice(2);
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const q = `quality=${tier}${gl ? '&forceWebGL=1' : ''}`;
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const say = (...a) => console.log(size, tier, ...a);
async function open(path, extra = {}) {
  const ctx = await b.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone, ...extra });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 160)}`));
  p.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  await p.goto(`${base}${path}${path.includes('?') ? '&' : '?'}${q}`);
  return p;
}
const nm = (p) => p.evaluate(() => { const s = window.__hall.state(); return s.name + (s.room ? ':' + s.room : '') + (s.id ? ':' + s.id : ''); });
const path = (p) => new URL(p.url()).pathname;
const inRoom = (p) => p.waitForFunction(() => { const s = window.__hall.state(); return s.name === 'room' && s.room === 'education'; }, null, { timeout: 20000 }).then(() => true, () => false);
const tap = (p, x, y) => (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
const court = async () => { const p = await open('/court'); await p.waitForTimeout(5500); return p; };
const walking = (p) => p.waitForFunction(() => window.__hall.state().name === 'walkIn', null, { timeout: 5000 }).then(() => true, () => false);

// 1. Ways in: link (button), menu, jersey tap.
{
  const p = await court();
  await p.evaluate(() => document.querySelector('a[href="/education"]').click());
  say('LINK walks in:', await walking(p), '-> room', await inRoom(p), path(p));
  await p.context().close();
}
{
  const p = await court();
  const btn = p.locator('.jumbo-btn');
  if (await btn.isVisible()) await btn.click();
  await p.waitForTimeout(300);
  const link = p.locator('nav.jumbotron a[href="/education"]');
  const vis = await link.isVisible();
  await link.click().catch(() => {});
  say('MENU visible link:', vis, 'walks in:', await walking(p), '-> room', await inRoom(p));
  await p.context().close();
}
{
  const p = await court();
  await tap(p, vp.width / 2, phone ? 205 : 185);
  await p.waitForTimeout(9500); say('JERSEY TAP walks in:', await walking(p), '-> room', await inRoom(p), 'links', await p.evaluate(() => [...document.querySelectorAll('.room-labels a')].map((a) => a.getAttribute('aria-label') ?? a.textContent.trim()).join(' | ')));
  await p.waitForTimeout(500);
  await p.evaluate(() => [...document.querySelectorAll('button, a')].find((e) => /back to court/i.test(e.textContent))?.click());
  await p.waitForTimeout(2000);
  say('BACK to court:', await nm(p), path(p));
  await p.context().close();
}
// 2. Skip in two beats (about 2 s and 5 s in).
for (const t of [2000, 5000]) {
  const p = await court();
  await p.evaluate(() => document.querySelector('a[href="/education"]').click());
  await walking(p); await p.waitForTimeout(t);
  const before = await nm(p); const t0 = Date.now();
  await p.keyboard.press('Space');
  const ok = await inRoom(p);
  say(`SKIP @${t}ms: ${before} -> ${await nm(p)} in ${Date.now() - t0}ms ok=${ok} url ${path(p)}`);
  await p.context().close();
}
// 3. Browser back in the middle.
{
  const p = await court();
  await p.evaluate(() => document.querySelector('a[href="/education"]').click());
  await walking(p); await p.waitForTimeout(3500);
  await p.goBack(); await p.waitForTimeout(1500);
  const a = await nm(p); await p.waitForTimeout(1500);
  say('BACK mid-moment:', a, 'then', await nm(p), 'url', path(p));
  await p.context().close();
}
// 4. Direct link: no moment, end light.
{
  const p = await open('/education'); await p.waitForTimeout(3000);
  say('DEEP LINK /education:', await nm(p), 'canvas', await p.evaluate(() => !!document.querySelector('canvas')));
  const p2 = await open('/education/simon-fraser-university'); await p2.waitForTimeout(2500);
  say('DEEP LINK /education/simon-fraser-university:', await nm(p2), path(p2));
  await p.context().close(); await p2.context().close();
}
// 5. Reduced motion with ?mode=motion, simple mode, rotation.
{
  const p = await open('/court?mode=motion', { reducedMotion: 'reduce' }); await p.waitForTimeout(5500);
  const t0 = Date.now();
  await p.evaluate(() => document.querySelector('a[href="/education"]').click());
  say('REDUCED mode', await p.evaluate(() => window.__hall.mode()), '-> room', await inRoom(p), `${Date.now() - t0}ms`);
  await p.context().close();
  const s = await open('/education?mode=simple'); await s.waitForTimeout(1500);
  say('SIMPLE: canvas', await s.evaluate(() => !!document.querySelector('canvas')), 'h1', await s.evaluate(() => document.querySelector('h1')?.textContent), 'links', await s.evaluate(() => [...document.querySelectorAll('main a')].map((a) => a.textContent.trim()).join(' | ')));
  await s.context().close();
  const r = await open('/education'); await r.waitForTimeout(3000);
  await r.setViewportSize({ width: vp.height, height: vp.width }); await r.waitForTimeout(1200);
  const a = await nm(r); await r.setViewportSize(vp); await r.waitForTimeout(1200);
  say('ROTATE:', a, 'then', await nm(r), 'links in view', await r.evaluate(() => document.querySelectorAll('.room-labels a').length));
  await r.context().close();
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 5));
await b.close();
