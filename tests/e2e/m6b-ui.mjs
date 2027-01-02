/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6-B: simple mode, reduced motion, axe on every route, widths and touch targets.
// node tests/e2e/m6b-ui.mjs <base> <axe|widths|simple|targets> [routes-file]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
const [base, part, dist = 'dist-vibes-test'] = process.argv.slice(2);
const axeSrc = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const say = (...a) => console.log(part, ...a);
const routes = [];
(function walk(d, rel) { for (const n of readdirSync(d)) { const f = `${d}/${n}`; if (n === 'assets' || n === 'fonts') continue; if (statSync(f).isDirectory()) walk(f, `${rel}/${n}`); else if (n === 'index.html' && rel) routes.push(rel); } })(dist, '');
routes.sort();
async function open(path, w, h, extra = {}) {
  const touch = w < 900 && h < 900 && w !== 1280;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true, hasTouch: touch, isMobile: touch, ...extra });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 140)}`));
  p.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  await p.goto(`${base}${path}${path.includes('?') ? '&' : '?'}quality=low`);
  return [p, ctx];
}
const axe = async (p) => { await p.evaluate(axeSrc); const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })); return r.violations; };
if (part === 'axe') {
  say('routes', routes.length);
  for (const [mode, w, h] of [['simple', 1280, 800], ['simple', 390, 844], ['motion', 390, 844]]) {
    let bad = 0, bp = 0; const detail = [];
    for (const r of routes) {
      const [p, c] = await open(`${r}?mode=${mode}`, w, h); await p.waitForTimeout(mode === 'motion' ? 4500 : 700);
      const v = await axe(p); const hard = v.filter((x) => x.tags.some((t) => /^wcag2|^wcag21/.test(t)));
      if (hard.length) { bad++; detail.push(`${r}: ${hard.map((x) => `${x.id}(${x.nodes.length}: ${x.nodes[0].target.join(' ')})`).join('; ')}`); }
      bp += v.length - hard.length; await c.close();
    }
    say(`${mode} ${w}x${h}: ${routes.length} routes, routes with A/AA violations ${bad}, best-practice notes ${bp}`, detail.slice(0, 6).join(' | '));
  }
}
if (part === 'simple') {
  // Simple mode and reduced motion: same content, no canvas, readable colours.
  const contrast = (p) => p.evaluate(() => {
    const lum = (c) => { const [r, g, b2] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b2; };
    const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const n = m[1].split(/[ ,/]+/).map(Number); return { c: n.slice(0, 3), a: n[3] ?? 1 }; };
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const x = parse(getComputedStyle(e).backgroundColor); if (x && x.a > 0.5) return x.c; } return [255, 255, 255]; };
    const bad = []; let n = 0;
    for (const el of document.querySelectorAll('main *, header *, nav *, footer *, body > a')) {
      if (!el.childNodes.length || ![...el.childNodes].some((k) => k.nodeType === 3 && k.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === 'hidden') continue;
      const cs = getComputedStyle(el); const fg = parse(cs.color); if (!fg) continue; const bg = bgOf(el);
      const a = lum(fg.c), bl = lum(bg); const ratio = (Math.max(a, bl) + 0.05) / (Math.min(a, bl) + 0.05); n++;
      const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
      if (ratio < (large ? 3 : 4.5)) bad.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 24)}" ${ratio.toFixed(2)}`);
    }
    return { n, bad: bad.slice(0, 6), nbad: bad.length };
  });
  for (const place of ['court', 'projects', 'work', 'research', 'press', 'education', 'personal']) {
    for (const [label, w, h, extra, qs] of [['simple', 1280, 800, {}, 'mode=simple'], ['simple', 390, 844, {}, 'mode=simple'], ['reduced-motion', 1280, 800, { reducedMotion: 'reduce' }, 'x=1']]) {
      const [p, c] = await open(`/${place}?${qs}`, w, h, extra); await p.waitForTimeout(1500);
      const d = await p.evaluate(() => ({ canvas: document.querySelectorAll('canvas').length, h1: document.querySelector('h1')?.textContent?.trim(), mode: document.documentElement.dataset.mode, links: document.querySelectorAll('main a').length, text: document.body.innerText.length, theme: getComputedStyle(document.body).backgroundColor }));
      const k = await contrast(p);
      say(`/${place} ${label} ${w}x${h}: canvas ${d.canvas}, mode ${d.mode}, h1 "${d.h1}", main links ${d.links}, text ${d.text} chars, page bg ${d.theme}; text below contrast: ${k.nbad} of ${k.n} ${k.bad.join(' | ')}`);
      await c.close();
    }
  }
}
if (part === 'widths') {
  for (const [w, h] of [[320, 640], [360, 740], [768, 1024], [1024, 768], [1440, 900], [844, 390]]) {
    for (const place of ['court', 'projects', 'work', 'research', 'press', 'education', 'personal']) {
      const [p, c] = await open(`/${place}?mode=motion`, w, h); await p.waitForTimeout(place === 'court' ? 9000 : 6500);
      const res = await p.evaluate(() => {
        const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0'; };
        const ctl = [...document.querySelectorAll('button, a, [role=button]')].filter((e) => vis(e) && !e.closest('.frame-labels, .room-labels, .sr-only, .skip-link') && !e.classList.contains('sr-only'));
        const out = { w: innerWidth, sideways: document.documentElement.scrollWidth > innerWidth + 1, cut: [], overlap: [], small: [], ja: [], wrap: [] };
        const rects = ctl.map((e) => [e, e.getBoundingClientRect()]);
        for (const [e, r] of rects) {
          const name = (e.getAttribute('aria-label') || e.textContent || e.className).trim().replace(/\s+/g, ' ').slice(0, 22);
          if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.cut.push(`${name} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`);
          if (Math.min(r.width, r.height) < 43.5 && !e.closest('.popup, .pop-box')) out.small.push(`${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
          if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') out.wrap.push(`${name} clipped`);
        }
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
          const [a, ra] = rects[i], [b2, rb] = rects[j]; if (a.contains(b2) || b2.contains(a)) continue;
          const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (ox > 3 && oy > 3) out.overlap.push(`${(a.getAttribute('aria-label') || a.textContent).trim().slice(0, 14)} x ${(b2.getAttribute('aria-label') || b2.textContent).trim().slice(0, 14)}`);
        }
        for (const ja of document.querySelectorAll('[lang=ja]')) {
          if (ja.closest('button, a')) continue; if (!vis(ja)) continue; const rj = ja.getBoundingClientRect();
          for (const [e, r] of rects) { const ox = Math.min(rj.right, r.right) - Math.max(rj.left, r.left), oy = Math.min(rj.bottom, r.bottom) - Math.max(rj.top, r.top); if (ox > 2 && oy > 2) out.ja.push(`${ja.textContent.trim().slice(0, 8)} over ${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 14)}`); }
        }
        return out;
      });
      const bad = res.sideways || res.cut.length || res.overlap.length || res.small.length || res.ja.length || res.wrap.length;
      say(`${w}x${h} /${place}: ${bad ? 'ISSUES' : 'ok'}${res.sideways ? ' sideways-scroll' : ''}${res.cut.length ? ' cut: ' + res.cut.slice(0, 4).join('; ') : ''}${res.overlap.length ? ' overlap: ' + res.overlap.slice(0, 4).join('; ') : ''}${res.small.length ? ' small: ' + res.small.slice(0, 6).join('; ') : ''}${res.ja.length ? ' JA over control: ' + res.ja.slice(0, 3).join('; ') : ''}${res.wrap.length ? ' ' + res.wrap.slice(0, 3).join('; ') : ''}`);
      await c.close();
    }
  }
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 4));
await b.close();
