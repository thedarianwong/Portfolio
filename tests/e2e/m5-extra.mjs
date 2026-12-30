/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5 extra browser checks: axe, simple mode, rotation, reduced motion, walk-ins from each stop, mini map, deep link, jersey links.
// node tests/e2e/m5-extra.mjs <base> <desk|phone> <low|medium|high> [gl]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
const [base, size, tier, gl] = process.argv.slice(2);
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const q = `quality=${tier}${gl ? '&forceWebGL=1' : ''}`;
const axeSrc = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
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
const st = (p) => p.evaluate(() => { const s = window.__hall.state(); return s.name + (s.room ? ':' + s.room : ''); });
const facing = (p) => p.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.textContent).filter(Boolean).join('|'));
const waitFacing = (p, text) => p.waitForFunction((t) => [...document.querySelectorAll('[role=status]')].some((e) => e.textContent.includes(t)), text, { timeout: 15000 }).then(() => true, () => false);
const heading = (p) => p.evaluate(() => { const v = document.querySelector('.court-map__view'); const m = v && /rotate\(([-\d.]+)deg\)/.exec(v.style.transform); return { deg: m ? +m[1] : null, hidden: !v || v.closest('.court-map').hidden, ariaHidden: v?.closest('.court-map')?.getAttribute('aria-hidden') }; });
const court = async (path = '/court') => { const p = await open(path); await p.waitForTimeout(6000); return p; };
const look = (p, dir) => p.evaluate((d) => [...document.querySelectorAll('button')].find((e) => new RegExp(`look ${d}`, 'i').test(e.ariaLabel || e.textContent))?.click(), dir);

// 1. axe on /court and /education, motion and simple.
for (const route of ['/court', '/education']) for (const mode of ['motion', 'simple']) {
  const p = await open(`${route}?mode=${mode}`); await p.waitForTimeout(5500);
  await p.evaluate(axeSrc);
  const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }));
  say(`AXE ${route} ${mode}: ${r.violations.length} violations`, r.violations.map((v) => `${v.id}(${v.impact},${v.nodes.length}) ${v.nodes[0].target.join(' ')}`).join('; '));
  await p.context().close();
}
// 2. simple mode on /court.
{
  const p = await open('/court?mode=simple'); await p.waitForTimeout(1500);
  say('SIMPLE /court: canvas', await p.evaluate(() => !!document.querySelector('canvas')), 'h1', await p.evaluate(() => document.querySelector('h1')?.textContent), 'room links', await p.evaluate(() => document.querySelectorAll('a[data-room]').length), 'map', JSON.stringify(await heading(p)));
  await p.context().close();
}
// 3. Rotation on the court: the faced stop is kept.
{
  const p = await court(); await look(p, 'right'); await waitFacing(p, 'Locker');
  const h0 = await heading(p);
  await p.setViewportSize({ width: vp.height, height: vp.width }); await p.waitForTimeout(1500);
  const a = await facing(p); const h1 = await heading(p);
  await p.setViewportSize(vp); await p.waitForTimeout(1500);
  say('ROTATE faced stop kept:', a.includes('Locker'), 'after back', (await facing(p)).includes('Locker'), 'map deg', h0.deg, h1.deg, 'state', await st(p));
  await p.context().close();
}
// 4. Reduced motion with ?mode=motion on the court: turns cut, walk-in holds the view.
{
  const p = await open('/court?mode=motion', { reducedMotion: 'reduce' }); await p.waitForTimeout(6000);
  await look(p, 'right'); await p.waitForTimeout(300);
  say('REDUCED turn cut:', await facing(p), 'map', JSON.stringify(await heading(p)));
  const t0 = Date.now();
  await p.evaluate(() => (document.querySelector('a[href="/work"]')).click());
  await p.waitForFunction(() => window.__hall.state().name === 'room', null, { timeout: 15000 }).catch(() => {});
  say('REDUCED walk-in to the Locker room:', await st(p), `${Date.now() - t0}ms`);
  await p.context().close();
}
// 5. Mini map at every stop, then a walk-in into each finished room from its own stop, and back.
{
  const p = await court();
  const h = { hoop: await heading(p) }; say('MAP hoop', JSON.stringify(h.hoop));
  const stops = [['work', 'right', 1, 'Locker'], ['research', 'right', 2, 'Film'], ['projects', 'left', 1, 'Hall of Fame']];
  for (const [room, dir, n, name] of stops) {
    const q2 = await court();
    for (let i = 0; i < n; i++) { await look(q2, dir); await q2.waitForTimeout(1700); }
    const okFace = await waitFacing(q2, name);
    const hh = await heading(q2);
    say(`STOP ${room}: facing ${okFace}, map deg ${hh.deg} hidden ${hh.hidden} aria-hidden ${hh.ariaHidden}`);
    await q2.evaluate(() => 0);
    const t0 = Date.now();
    if (phone) await q2.touchscreen.tap(vp.width / 2, vp.height / 2); else await q2.mouse.click(vp.width / 2, vp.height / 2);
    const walked = await q2.waitForFunction(() => window.__hall.state().name === 'walkIn', null, { timeout: 4000 }).then(() => true, () => false);
    const arrived = await q2.waitForFunction((r) => { const s = window.__hall.state(); return s.name === 'room' && s.room === r; }, room, { timeout: 25000 }).then(() => true, () => false);
    say(`  WALK-IN ${room} from its own stop: walkIn ${walked}, arrived ${arrived} in ${Date.now() - t0}ms, state ${await st(q2)}`);
    await q2.waitForTimeout(600);
    await q2.evaluate(() => [...document.querySelectorAll('a, button')].find((e) => /back to court/i.test(e.textContent))?.click());
    await q2.waitForTimeout(2200);
    say(`  BACK: ${await st(q2)} ${await facing(q2)} map ${(await heading(q2)).deg}`);
    await q2.context().close();
  }
  // The hoop stop: the education jersey, and the three links after the walk-in.
  const t0 = Date.now();
  if (phone) await p.touchscreen.tap(195, 205); else await p.mouse.click(642, 185);
  const arrived = await p.waitForFunction(() => { const s = window.__hall.state(); return s.name === 'room' && s.room === 'education'; }, null, { timeout: 25000 }).then(() => true, () => false);
  await p.waitForTimeout(1500);
  say(`WALK-IN education from the hoop (jersey tap): arrived ${arrived} in ${Date.now() - t0}ms; jersey links`, await p.evaluate(() => [...document.querySelectorAll('.room-labels a')].map((a) => `${(a.getAttribute('aria-label') ?? a.textContent).trim()}@${Math.round(a.getBoundingClientRect().width)}x${Math.round(a.getBoundingClientRect().height)}`).join(' | ')));
  await p.context().close();
}
// 6. Deep link to one exhibit of the Retirement.
{
  const p = await open('/education/simon-fraser-university'); await p.waitForTimeout(3500);
  say('DEEP LINK /education/simon-fraser-university: state', await p.evaluate(() => JSON.stringify(window.__hall.state())), 'url', new URL(p.url()).pathname, 'h1', await p.evaluate(() => document.querySelector('h1')?.textContent));
  await p.context().close();
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 6));
await b.close();
