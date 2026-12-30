/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M5-D final recheck. node tests/e2e/m5d-final.mjs <base> <links|tris|interests|backs|bar|sticky|axe>
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
const [base, part] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const say = (...a) => console.log(part, ...a);
async function open(path, w, h, tier = 'low') {
  const touch = w < 900 && h < 900 && w !== 1280;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 140)}`));
  p.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  await p.goto(`${base}${path}${path.includes('?') ? '&' : '?'}mode=motion&quality=${tier}`);
  return p;
}
const st = (p) => p.evaluate(() => { const s = window.__hall.state(); return s.name + (s.room ? ':' + s.room : '') + (s.id ? ':' + s.id : ''); });
const dlgTitle = (p) => p.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d ? (d.querySelector('h1,[role=heading]')?.textContent ?? '?').trim() : null; });

if (part === 'links') {
  // Finding 1: tap areas on a direct link /personal, every size.
  for (const [name, w, h, tier] of [['390x844', 390, 844, 'low'], ['320x640', 320, 640, 'low'], ['844x390 landscape', 844, 390, 'low'], ['1280x800', 1280, 800, 'high']]) {
    console.log('opening', name); const p = await open('/personal', w, h, tier); await p.waitForTimeout(10000); console.log('opened', name);
    const rects = await p.evaluate(() => [...document.querySelectorAll('a[href^="/personal/"]')].map((a) => { const r = a.getBoundingClientRect(); return { id: a.getAttribute('href').split('/').pop(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vis: getComputedStyle(a).visibility !== 'hidden' }; }).filter((r) => r.w > 4 && r.h > 4 && r.vis));
    const uniq = new Map(rects.map((r) => [r.id, r]));
    const small = [...uniq.values()].filter((r) => r.w < 44 || r.h < 44);
    const outside = [...uniq.values()].filter((r) => r.x < -1 || r.y < -1 || r.x + r.w > w + 1 || r.y + r.h > h + 1);
    say(name, `${uniq.size} of 7 sign links, under 44 px: ${small.length}, outside the window: ${outside.length}`, JSON.stringify([...uniq.values()].map((r) => `${r.id} ${r.x},${r.y} ${r.w}x${r.h}`)).slice(0, 420));
    // A tap in the middle of the third link opens that interest.
    const t = [...uniq.values()][2];
    if (t) { if (w < 900) await p.touchscreen.tap(t.x + t.w / 2, t.y + t.h / 2); else await p.mouse.click(t.x + t.w / 2, t.y + t.h / 2); await p.waitForTimeout(1500); say(name, 'tap on', t.id, '->', await st(p), 'dialog', await dlgTitle(p)); }
    await p.context().close();
  }
}
if (part === 'tris') {
  // /personal direct, then Back to court: with the models in, the triangle count equals the plain /court deep link.
  const COUNTER = () => {
    const w = window; w.__d = { calls: 0, tris: 0, frames: [] };
    const add = (n, t) => { w.__d.calls += n; w.__d.tris += t; };
    const P = window.GPURenderPassEncoder && GPURenderPassEncoder.prototype;
    if (P) { const di = P.drawIndexed; P.drawIndexed = function (ic, inst = 1, ...r) { add(1, (ic / 3) * inst); return di.call(this, ic, inst, ...r); }; const d = P.draw; P.draw = function (vc, inst = 1, ...r) { add(1, (vc / 3) * inst); return d.call(this, vc, inst, ...r); }; }
    const G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
    if (G) { const tri = (mode, n, inst = 1) => (mode === 4 ? (n / 3) * inst : 0); for (const [name, f] of [['drawElements', (a) => tri(a[0], a[1])], ['drawArrays', (a) => tri(a[0], a[2])], ['drawElementsInstanced', (a) => tri(a[0], a[1], a[4])], ['drawArraysInstanced', (a) => tri(a[0], a[2], a[3])]]) { const o = G[name]; G[name] = function (...a) { add(1, f(a)); return o.apply(this, a); }; } }
    const tick = () => { const d = w.__d; if (d.calls) { d.frames.push([d.calls, Math.round(d.tris)]); if (d.frames.length > 30) d.frames.shift(); } d.calls = 0; d.tris = 0; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  const measure = async (p) => { await p.waitForTimeout(1500); return p.evaluate(() => { const f = window.__d.frames.slice(-20); const m = (i) => f.map((x) => x[i]).sort((a, c) => a - c)[Math.floor(f.length / 2)]; return { calls: m(0), tris: m(1) }; }); };
  for (const [tier, w, h] of [['low', 390, 844], ['high', 1280, 800]]) {
    const mk = async () => { const ctx = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true, hasTouch: w < 500, isMobile: w < 500 }); const p = await ctx.newPage(); await p.addInitScript(COUNTER); p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(m.text().slice(0, 140))); return p; };
    const plain = await mk(); await plain.goto(`${base}/court?mode=motion&quality=${tier}`); await plain.waitForTimeout(14000); const a = await measure(plain);
    const via = await mk(); await via.goto(`${base}/personal?mode=motion&quality=${tier}`); await via.waitForTimeout(12000);
    await via.evaluate(() => [...document.querySelectorAll('a, button')].find((e) => /back to court/i.test(e.textContent))?.click()); await via.waitForTimeout(14000);
    const c = await measure(via);
    say(`${tier} ${w}x${h}: plain /court ${a.calls} calls ${a.tris} triangles; /personal then Back ${c.calls} calls ${c.tris} triangles; state ${await st(via)}`);
    await plain.context().close(); await via.context().close();
  }
}
if (part === 'interests') {
  for (const [w, h, tier] of [[1280, 800, 'high'], [390, 844, 'low']]) {
    const p = await open('/personal', w, h, tier); await p.waitForTimeout(9000);
    const ids = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/personal/"]')].filter((a) => a.getBoundingClientRect().width > 4).map((a) => a.getAttribute('href')))]);
    for (const href of ids.slice(0, 3)) {
      await p.evaluate((h2) => [...document.querySelectorAll(`a[href="${h2}"]`)].find((a) => a.getBoundingClientRect().width > 4)?.click(), href);
      await p.waitForTimeout(1200);
      const opened = await dlgTitle(p); const u1 = new URL(p.url()).pathname;
      await p.keyboard.press('Escape'); await p.waitForTimeout(1000);
      say(`${w}x${h} ${href}: opened "${opened}" at ${u1}, after Escape dialog ${await dlgTitle(p)}, url ${new URL(p.url()).pathname}, state ${await st(p)}`);
    }
    await p.context().close();
  }
}
if (part === 'backs') {
  // The Back button cases in the Locker Room, after "In this room".
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const p = await open('/work', w, h); await p.waitForTimeout(9000);
    const step = async (what) => say(`${w}x${h} ${what}: url ${new URL(p.url()).pathname}, state ${await st(p)}, dialog "${await dlgTitle(p)}"`);
    await step('start');
    await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => /in this room/i.test(e.textContent))?.click()); await p.waitForTimeout(1200); await step('In this room opened');
    const link = await p.evaluate(() => { const a = [...document.querySelectorAll('[role=dialog] a')].find((x) => /^\/work\//.test(x.getAttribute('href') ?? '')); a?.click(); return a?.getAttribute('href'); }); await p.waitForTimeout(1200); await step(`picked ${link}`);
    await p.evaluate(() => [...document.querySelectorAll('[role=dialog] a')].find((a) => /^back to locker room/i.test(a.textContent.trim()))?.click()); await p.waitForTimeout(1200); await step('Back to Locker Room button');
    await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => /in this room/i.test(e.textContent))?.click()); await p.waitForTimeout(1000);
    await p.evaluate(() => [...document.querySelectorAll('[role=dialog] a')].find((x) => /^\/work\//.test(x.getAttribute('href') ?? ''))?.click()); await p.waitForTimeout(1000);
    await p.goBack(); await p.waitForTimeout(1200); await step('browser Back from the exhibit');
    await p.goBack(); await p.waitForTimeout(1200); await step('browser Back again');
    await p.evaluate(() => [...document.querySelectorAll('[role=dialog] a, a')].find((a) => /^back to court/i.test(a.textContent.trim()))?.click()); await p.waitForTimeout(2500); await step('Back to court');
    await p.context().close();
  }
}
if (part === 'bar') {
  for (const [w, h] of [[320, 640], [360, 640], [390, 844]]) for (const route of ['/court', '/work', '/press', '/projects']) {
    const p = await open(route, w, h); await p.waitForTimeout(route === '/court' ? 6500 : 8000);
    const r = await p.evaluate(() => [...document.querySelectorAll('header button, header a, .hall-controls button, #hall-bar a, #hall-bar button, .jumbo-btn')].map((e) => { const x = e.getBoundingClientRect(); return { n: (e.textContent ?? '').trim().slice(0, 14), x: Math.round(x.x), y: Math.round(x.y), w: Math.round(x.width), h: Math.round(x.height), vis: getComputedStyle(e).visibility !== 'hidden' && x.width > 0 }; }).filter((e) => e.vis));
    const outside = r.filter((e) => e.x < 0 || e.x + e.w > w); const hit = (a, c) => a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
    const overlaps = []; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (hit(r[i], r[j])) overlaps.push(`${r[i].n}/${r[j].n}`);
    say(`${w}x${h} ${route}: ${r.length} controls, outside the width ${outside.map((e) => e.n).join(',') || 'none'}, overlaps ${overlaps.join(',') || 'none'}, under 44 px ${r.filter((e) => e.h < 44).map((e) => e.n).join(',') || 'none'}`);
    await p.context().close();
  }
}
if (part === 'sticky') {
  for (const [w, h] of [[1280, 800], [390, 844], [320, 640]]) {
    const p = await open('/work', w, h); await p.waitForTimeout(9000);
    await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => /in this room/i.test(e.textContent))?.click()); await p.waitForTimeout(1500);
    const r = await p.evaluate(async () => {
      const d = document.querySelector('[role=dialog]'); if (!d) return null;
      const sc = [d, ...d.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      const h1 = d.querySelector('h1,[role=heading]');
      const top0 = h1.getBoundingClientRect().top;
      if (!sc) return { scrolls: false, top0 };
      const mids = []; for (const f of [0.33, 0.66, 1]) { sc.scrollTop = (sc.scrollHeight - sc.clientHeight) * f; await new Promise((r2) => setTimeout(r2, 120)); mids.push(Math.round(h1.getBoundingClientRect().top)); }
      const last = [...d.querySelectorAll('a')].pop(); const lr = last.getBoundingClientRect(); const dr = d.getBoundingClientRect();
      return { scrolls: true, scrollRange: sc.scrollHeight - sc.clientHeight, top0: Math.round(top0), tops: mids, lastLinkInside: lr.bottom <= dr.bottom + 2 && lr.top >= dr.top };
    });
    say(`${w}x${h} In this room (Locker Room): ${JSON.stringify(r)}`);
    await p.context().close();
  }
}
if (part === 'axe') {
  const axeSrc = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  const routes = ['/projects/unified-quant-system', '/projects/real-consumers', '/projects/data', '/work/bci', '/research/confidence-scored-nutrition', '/education/simon-fraser-university', '/personal/basketball', '/projects', '/work', '/press'];
  for (const mode of ['motion', 'simple']) for (const route of routes) for (const [w, h] of [[1280, 800], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true, hasTouch: w < 500, isMobile: w < 500 }); const p = await ctx.newPage();
    await p.goto(`${base}${route}?mode=${mode}&quality=low`); await p.waitForTimeout(mode === 'motion' ? 5000 : 1200);
    await p.evaluate(axeSrc);
    const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }));
    const wcag = r.violations.filter((v) => v.tags.some((t) => /^wcag2a/.test(t)));
    say(`${mode} ${w} ${route}: A/AA ${wcag.length}${wcag.length ? ' ' + wcag.map((v) => `${v.id}(${v.nodes.length}) ${v.nodes[0].target.join(' ')}`).join('; ') : ''}; best-practice ${r.violations.length - wcag.length}`);
    await ctx.close();
  }
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 4));
await b.close();
