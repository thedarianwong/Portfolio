/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5-D section 6 browser checks. node tests/e2e/m5d-checks.mjs <base> <layout|close|axe|fps|modes> [low|high]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
const [base, part, tier = 'low'] = process.argv.slice(2);
const axeSrc = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const SIZES = [['desk', 1280, 800], ['phone', 390, 844], ['small', 320, 640]];
// One page of each kind in each room (ids from the built site).
const PAGES = [
  '/projects/unified-quant-system', '/projects/real-consumers', '/projects/data', '/projects/software',
  '/work/bci', '/research/confidence-scored-nutrition', '/education/simon-fraser-university', '/personal/basketball', '/press',
];
async function open(path, w, h, extra = {}) {
  const touch = w < 500;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true, hasTouch: touch, isMobile: touch, ...extra });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 140)}`));
  p.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  await p.goto(`${base}${path}${path.includes('?') ? '&' : '?'}mode=motion&quality=${tier}`);
  return p;
}
const dlg = (p) => p.evaluate(() => {
  const d = document.querySelector('[role=dialog]'); if (!d) return null;
  const r = d.getBoundingClientRect(); const h1 = d.querySelector('h1, [role=heading]');
  const sc = [d, ...d.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY));
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), modal: d.getAttribute('aria-modal'), name: d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby') || '')?.textContent?.trim() || null, titleTop: h1 ? Math.round(h1.getBoundingClientRect().top) : null, scrollable: !!sc, hscroll: document.documentElement.scrollWidth > window.innerWidth + 1 || [d, ...d.querySelectorAll('*')].some((e) => e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)) };
});
const say = (...a) => console.log(part, tier, ...a);

if (part === 'layout') {
  for (const [name, w, h] of SIZES) for (const route of PAGES) {
    const p = await open(route, w, h); await p.waitForTimeout(5500);
    const d = await dlg(p);
    if (d === null) { say(name, route, 'NO DIALOG', 'h1', await p.evaluate(() => document.querySelector('h1')?.textContent)); await p.context().close(); continue; }
    const cx = Math.abs(d.x + d.w / 2 - w / 2), cy = Math.abs(d.y + d.h / 2 - h / 2);
    // Scroll to the end: the title stays, the last element is reachable.
    const after = await p.evaluate(() => { const dd = document.querySelector('[role=dialog]'); const sc = [dd, ...dd.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)); const h1 = dd.querySelector('h1, [role=heading]'); if (sc) sc.scrollTop = sc.scrollHeight; const last = [...dd.querySelectorAll('a, p, li, dd, section')].pop(); const r = last?.getBoundingClientRect(); const dr = dd.getBoundingClientRect(); return { titleTop: h1 ? Math.round(h1.getBoundingClientRect().top) : null, lastInside: r ? r.bottom <= dr.bottom + 2 && r.top >= dr.top - 2 : null }; });
    const limitW = w < 500 ? w - 2 * 18 : 760, limitH = w < 500 ? h : 640;
    say(name, route, `dialog ${d.w}x${d.h}@${d.x},${d.y} centre off ${cx}/${cy}px, w<=${limitW}: ${d.w <= limitW + 1}, h<=${limitH}: ${d.h <= limitH + 1}, sideways scroll ${d.hscroll}, title ${d.titleTop}->${after.titleTop}, last reachable ${after.lastInside}, modal ${d.modal}, name "${d.name}"`);
    await p.context().close();
  }
}
if (part === 'close') {
  // Open from the room (a real click), then four ways to close, focus in, trapped, back to the opener.
  for (const [how, size] of [['X', SIZES[0]], ['Escape', SIZES[0]], ['tap on the room', SIZES[0]], ['browser back', SIZES[0]], ['X', SIZES[1]], ['tap on the room', SIZES[1]]]) {
    const [, ww, hh] = size;
    const p = await open('/projects', ww, hh); await p.waitForTimeout(6000);
    const link = p.locator('.frame-label a[href^="/projects/"]').first();
    const opener = await link.evaluate((a) => a.getAttribute('href')).catch(() => null);
    if (opener === null) { say(how, 'no room link to open'); await p.context().close(); continue; }
    await link.evaluate((a) => a.focus()); await link.click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(1200);
    const open1 = await dlg(p);
    const inside = await p.evaluate(() => document.querySelector('[role=dialog]')?.contains(document.activeElement));
    let trapped = true;
    for (let i = 0; i < 25; i++) { await p.keyboard.press('Tab'); if (!(await p.evaluate(() => document.querySelector('[role=dialog]')?.contains(document.activeElement)))) { trapped = false; break; } }
    if (how === 'X') await p.locator('[role=dialog] button', { hasText: /close/i }).first().click().catch(async () => p.evaluate(() => document.querySelector('[role=dialog] button')?.click()));
    else if (how === 'Escape') await p.keyboard.press('Escape');
    else if (how === 'browser back') await p.goBack();
    else await (ww < 500 ? p.touchscreen.tap(4, hh / 2) : p.mouse.click(4, hh / 2));
    await p.waitForTimeout(1200);
    const closed = (await dlg(p)) === null;
    const back = await p.evaluate(() => document.activeElement?.getAttribute('href') ?? document.activeElement?.tagName);
    say(`CLOSE by ${how} @${ww}: opened ${open1 !== null}, focus inside ${inside}, trapped over 25 Tabs ${trapped}, closed ${closed}, url ${new URL(p.url()).pathname}, focus back on ${back} (opener ${opener})`);
    await p.context().close();
  }
  const p = await open('/projects/unified-quant-system', 1280, 800); await p.waitForTimeout(5500);
  say('DEEP LINK exhibit opens the pop-up over the room:', (await dlg(p)) !== null, 'canvas', await p.evaluate(() => !!document.querySelector('canvas')));
  await p.context().close();
}
if (part === 'axe') {
  for (const mode of ['motion', 'simple']) for (const route of PAGES.concat(['/projects', '/work', '/research', '/education', '/personal'])) for (const [name, w, h] of [SIZES[0], SIZES[1]]) {
    const touch = w < 500;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true, hasTouch: touch, isMobile: touch }); const p = await ctx.newPage();
    p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${route}: ${m.text().slice(0, 140)}`));
    await p.goto(`${base}${route}?mode=${mode}&quality=low`); await p.waitForTimeout(mode === 'motion' ? 5000 : 1200);
    await p.evaluate(axeSrc);
    const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }));
    const wcag = r.violations.filter((v) => v.tags.some((t) => /^wcag2a/.test(t)));
    say(`AXE ${mode} ${name} ${route}: wcag A/AA ${wcag.length}${wcag.length ? ' ' + wcag.map((v) => `${v.id}(${v.nodes.length}) ${v.nodes[0].target.join(' ')}`).join('; ') : ''}; best-practice ${r.violations.length - wcag.length}${r.violations.length - wcag.length ? ' ' + r.violations.filter((v) => !wcag.includes(v)).map((v) => v.id).join(',') : ''}`);
    await ctx.close();
  }
}
if (part === 'fps') {
  // Frames over 4 s: the room alone, then the same room with the pop-up open (phone-shaped, low tier). Software GL: compare, do not read as device speed.
  const measure = async (route) => {
    const p = await open(route, 390, 844); await p.waitForTimeout(6500);
    const n = await p.evaluate(() => new Promise((res) => { let c = 0; const t0 = performance.now(); const f = () => { c++; if (performance.now() - t0 < 4000) requestAnimationFrame(f); else res(c / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); }));
    await p.context().close(); return n;
  };
  for (let i = 0; i < 2; i++) { const a = await measure('/projects'), c = await measure('/projects/unified-quant-system'); say(`FPS run ${i + 1}: room alone ${a.toFixed(1)}, pop-up open ${c.toFixed(1)}`); }
}
if (part === 'modes') {
  const p = await open('/projects/unified-quant-system', 1280, 800, { reducedMotion: 'reduce' }); await p.waitForTimeout(5000);
  say('REDUCED MOTION dialog open', (await dlg(p)) !== null, 'animations on dialog', await p.evaluate(() => { const d = document.querySelector('[role=dialog]'); const all = [d, d?.parentElement, ...(d?.querySelectorAll('*') ?? [])].filter(Boolean); return [...new Set(all.map((e) => getComputedStyle(e).animationName).filter((n) => n !== 'none'))].join(',') || 'none'; }));
  await p.context().close();
  const m = await open('/projects/unified-quant-system', 1280, 800); await m.waitForTimeout(4000);
  say('MOTION dialog animations', await m.evaluate(() => { const d = document.querySelector('[role=dialog]'); const all = [d, d?.parentElement, ...(d?.querySelectorAll('*') ?? [])].filter(Boolean); return [...new Set(all.map((e) => getComputedStyle(e).animationName).filter((n) => n !== 'none'))].join(',') || 'none'; }));
  await m.context().close();
  for (const [name, w, h] of [SIZES[0], SIZES[1]]) {
    const s = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true }); const sp = await s.newPage();
    await sp.goto(`${base}/projects/unified-quant-system?mode=simple`); await sp.waitForTimeout(1500);
    say(`SIMPLE ${name}: canvas`, await sp.evaluate(() => !!document.querySelector('canvas')), 'dialog', await sp.evaluate(() => !!document.querySelector('[role=dialog]')), 'blur', await sp.evaluate(() => [...document.querySelectorAll('*')].some((e) => /blur/.test(getComputedStyle(e).backdropFilter + getComputedStyle(e).filter))), 'facts', await sp.evaluate(() => document.querySelectorAll('dl.facts [data-fact]').length), 'url', new URL(sp.url()).pathname);
    await s.close();
  }
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 5));
await b.close();
