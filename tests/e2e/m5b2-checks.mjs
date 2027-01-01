/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5-B2 browser checks for Press Conference and Shoot Around.
// node tests/e2e/m5b2-checks.mjs <base> <desk|phone> <low|medium|high> <press|personal|projects> [gl]  (projects: M6 Hall of Fame room)
import { chromium } from '@playwright/test';
const [base, size, tier, room, gl] = process.argv.slice(2);
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const q = `quality=${tier}${gl ? '&forceWebGL=1' : ''}`;
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const say = (...a) => console.log(size, tier, room, gl ? 'gl' : '', ...a);
async function open(path, extra = {}) {
  const ctx = await b.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone, ...extra });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 160)}`));
  p.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  await p.goto(`${base}${path}${path.includes('?') ? '&' : '?'}${q}`);
  return p;
}
const st = (p) => p.evaluate(() => { const s = window.__hall.state(); return s.name + (s.room ? ':' + s.room : '') + (s.id ? ':' + s.id : ''); });
const path = (p) => new URL(p.url()).pathname;
const court = async () => { const p = await open('/court'); await p.waitForTimeout(6500); return p; };
const inRoom = (p, ms = 25000) => p.waitForFunction((r) => { const s = window.__hall.state(); return s.name === 'room' && s.room === r; }, room, { timeout: ms }).then(() => true, () => false);
const walking = (p) => p.waitForFunction(() => window.__hall.state().name === 'walkIn', null, { timeout: 5000 }).then(() => Date.now(), () => 0);
const look = (p, dir, n) => (async () => { for (let i = 0; i < n; i++) { await p.evaluate((d) => [...document.querySelectorAll('button')].find((e) => new RegExp(`look ${d}`, 'i').test(e.ariaLabel || e.textContent))?.click(), dir); await p.waitForTimeout(1800); } })();
const tap = (p, x, y) => (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
// The stop of each room from the hoop: Press is two looks left, Shoot Around is the ball at the hoop view.
const stop = room === 'press' ? ['left', 2] : room === 'projects' ? ['left', 1] : [null, 0];
const labels = await (async () => { const p = await court(); const l = await p.evaluate((r) => window.__hall.labels(r), room); await p.context().close(); return l; })();
say('LABELS', labels.join(','));

// 1. Ways in: menu, tunnel (or ball), direct link.
{
  const p = await court();
  if (phone) await p.locator('.jumbo-btn').click();
  await p.waitForTimeout(300);
  await p.evaluate((r) => document.querySelector(`nav.jumbotron a[data-room="${r}"]`).click(), room);
  const t0 = await walking(p); const ok = await inRoom(p);
  say('WAY IN menu: walkIn', !!t0, 'room', ok, t0 ? `${Date.now() - t0}ms from walkIn` : '', path(p));
  await p.context().close();
}
{
  const p = await court();
  if (stop[0]) await look(p, stop[0], stop[1]);
  const t = Date.now();
  if (room !== 'personal') await tap(p, vp.width / 2, vp.height / 2);
  else await tap(p, vp.width / 2, phone ? 639 : 606); // the ball at the top of the key in the hoop view
  const w = await walking(p); const ok = await inRoom(p);
  say(room !== 'personal' ? 'WAY IN tunnel tap:' : 'WAY IN ball tap:', 'walkIn', !!w, 'room', ok, `${Date.now() - t}ms total`);
  await p.context().close();
}
{
  const p = await open(`/${room}`); await p.waitForTimeout(3500);
  say(`DEEP LINK /${room}:`, await st(p), 'canvas', await p.evaluate(() => !!document.querySelector('canvas')));
  await p.context().close();
}
// 2. Every beat label, held, with the state it is in (captures come from the sheet script).
{
  const p = await court();
  const seen = [];
  for (const l of labels) { const q2 = await court(); try { await q2.evaluate(([la, r]) => window.__hall.seek(la, r), [l, room]); seen.push(`${l}:${await st(q2)}`); } catch (e) { seen.push(`${l}:ERR ${String(e.message).slice(0, 60)}`); } await q2.context().close(); }
  say('SEEK each label ->', seen.join(' '));
  await p.context().close();
}
// 3. Skip in two beats (timed from walkIn), back, browser back mid-moment.
for (const t of [2000, 5500]) {
  const p = await court();
  if (stop[0]) await look(p, stop[0], stop[1]);
  await p.evaluate((r) => document.querySelector(`nav.jumbotron a[data-room="${r}"]`)?.click(), room);
  const w = await walking(p); await p.waitForTimeout(Math.max(0, t - (Date.now() - w)));
  const before = await st(p); const t0 = Date.now();
  await p.keyboard.press('Space'); const ok = await inRoom(p, 4000);
  say(`SKIP at ${t}ms: ${before} -> ${await st(p)} in ${Date.now() - t0}ms ok=${ok} url ${path(p)}`);
  await p.waitForTimeout(800);
  if (t === 2000) {
    await p.evaluate(() => [...document.querySelectorAll('a, button')].find((e) => /back to court/i.test(e.textContent))?.click());
    await p.waitForTimeout(2500);
    say('BACK to court:', await st(p), path(p));
  }
  await p.context().close();
}
{
  const p = await court();
  await p.evaluate((r) => document.querySelector(`nav.jumbotron a[data-room="${r}"]`)?.click(), room);
  await walking(p); await p.waitForTimeout(3500);
  await p.goBack(); await p.waitForTimeout(1500); const a = await st(p); await p.waitForTimeout(1500);
  say('BROWSER BACK mid-moment:', a, 'then', await st(p), path(p));
  await p.context().close();
}
// 4. Links and their targets (href only), reduced motion, simple mode, rotation.
{
  const p = await open(`/${room}`); await p.waitForTimeout(3500);
  const links = await p.evaluate(() => [...document.querySelectorAll('main a, #hall-stage a, .room-labels a, .press-question a')].map((a) => `${(a.getAttribute('aria-label') ?? a.textContent).trim().replace(/\s+/g, ' ').slice(0, 40)} -> ${a.getAttribute('href')} [${Math.round(a.getBoundingClientRect().width)}x${Math.round(a.getBoundingClientRect().height)}]`));
  say('LINKS', links.length); for (const l of [...new Set(links)]) say('  ', l);
  await p.context().close();
  const r = await open(`/court?mode=motion`, { reducedMotion: 'reduce' }); await r.waitForTimeout(6500);
  const t0 = Date.now();
  await r.evaluate((rm) => document.querySelector(`nav.jumbotron a[data-room="${rm}"]`)?.click(), room);
  const ok = await inRoom(r, 15000);
  say('REDUCED MOTION: room', ok, `${Date.now() - t0}ms`, await st(r), 'flash-free by design not measured');
  await r.context().close();
  const s = await open(`/${room}?mode=simple`); await s.waitForTimeout(1500);
  say('SIMPLE: canvas', await s.evaluate(() => !!document.querySelector('canvas')), 'h1', await s.evaluate(() => document.querySelector('h1')?.textContent), 'main text', await s.evaluate(() => document.querySelector('main')?.innerText.replace(/\s+/g, ' ').slice(0, 160)));
  await s.context().close();
  const rot = await open(`/${room}`); await rot.waitForTimeout(3500);
  await rot.setViewportSize({ width: vp.height, height: vp.width }); await rot.waitForTimeout(1200);
  const a = await st(rot); await rot.setViewportSize(vp); await rot.waitForTimeout(1200);
  say('ROTATE:', a, 'then', await st(rot));
  await rot.context().close();
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 5));
await b.close();
