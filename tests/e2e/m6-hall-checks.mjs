/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6 Hall of Fame room checks. node tests/e2e/m6-hall-checks.mjs <base> <cases|nopop|n404|axe> [low|medium|high] [gl]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
const [base, part, tier = 'low', glArg] = process.argv.slice(2);
const gl = glArg === 'gl';
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const say = (...a) => console.log(part, ...a);
const q = `mode=motion&quality=${tier}${gl ? '&forceWebGL=1' : ''}`;
async function open(path, w, h, extra = {}) {
  const touch = w < 500;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true, hasTouch: touch, isMobile: touch, ...extra });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`${path}: ${m.text().slice(0, 140)}`));
  p.on('pageerror', (e) => errs.push(`${path}: PAGEERROR ${e.message}`));
  return [p, ctx];
}
const st = (p) => p.evaluate(() => { const s = window.__hall.state(); return s.name + (s.room ? ':' + s.room : ''); });

if (part === 'cases') {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const [p, ctx] = await open('/projects', w, h);
    await p.goto(`${base}/projects?${q}`); await p.waitForTimeout(9000);
    // 1. Where does the pointer turn into a hand? Scan the canvas on a 16 px grid.
    const scan = await p.evaluate(() => {
      const c = document.querySelector('canvas.hall-canvas'); const box = c.getBoundingClientRect(); const hand = []; const all = [];
      for (let y = box.y + 8; y < box.y + box.height; y += 16) for (let x = box.x + 8; x < box.x + box.width; x += 16) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }));
        all.push([x, y]); if (c.style.cursor === 'pointer') hand.push([x, y]);
      }
      return { hand, total: all.length };
    });
    const frames = await p.evaluate(() => [...document.querySelectorAll('.frame-label a')].map((a) => { const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), x: r.x, y: r.y, w: r.width, h: r.height }; }));
    const insideFrame = (x, y) => frames.some((f) => x >= f.x - 24 && x <= f.x + f.w + 24 && y >= f.y - 24 && y <= f.y + f.h + 24);
    const stray = scan.hand.filter(([x, y]) => !insideFrame(x, y));
    say(`${w}x${h} pointer-hand cells ${scan.hand.length} of ${scan.total}; not on a frame ${stray.length}; frames ${frames.map((f) => f.href).join(', ')}`);
    // 2. Click and tap every cell that is not a frame: nothing happens (still the room, no dialog, focus unchanged).
    const before = await p.evaluate(() => document.activeElement?.tagName + '.' + (document.activeElement?.className ?? ''));
    let moved = 0, dialogs = 0, focusChanged = 0; const urlBefore = new URL(p.url()).pathname;
    const cells = []; for (let y = 90; y < h - 90; y += Math.round((h - 180) / 7)) for (let x = 30; x < w - 30; x += Math.round((w - 60) / 9)) if (!insideFrame(x, y) && !scan.hand.some(([hx, hy]) => Math.abs(hx - x) < 16 && Math.abs(hy - y) < 16)) cells.push([x, y]);
    for (const [x, y] of cells) {
      if (w < 500) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
      await p.waitForTimeout(120);
      if ((await st(p)) !== 'room:projects' || new URL(p.url()).pathname !== urlBefore) { moved++; await p.goto(`${base}/projects?${q}`); await p.waitForTimeout(8000); }
      if (await p.evaluate(() => !!document.querySelector('[role=dialog]'))) { dialogs++; await p.keyboard.press('Escape'); }
      const nowF = await p.evaluate(() => { const a = document.activeElement; return (a?.tagName ?? '') + '.' + (a?.className ?? '') + ':' + (a?.getAttribute('aria-label') ?? a?.textContent ?? '').trim().slice(0, 20); });
      if (!nowF.startsWith(before)) { focusChanged++; say('focus moved at', x, y, 'to', nowF); }
    }
    say(`${w}x${h} clicked or tapped ${cells.length} non-frame points: left the room ${moved}, opened a dialog ${dialogs}, moved focus ${focusChanged}`);
    // 3. The three frames still open.
    const opened = [];
    for (const f of frames.slice(0, 3)) {
      const fresh = await p.evaluate((href) => { const a = [...document.querySelectorAll(`.frame-label a[href="${href}"]`)][0]; a?.click(); return !!a; }, f.href); await p.waitForTimeout(1200);
      opened.push(`${f.href}:${fresh && (await p.evaluate(() => !!document.querySelector('[role=dialog]')))}:${new URL(p.url()).pathname}`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(800);
    }
    say(`${w}x${h} frames open their pop-up:`, opened.join(' '));
    // 4. Tab order: what takes focus, in order (no case, trophy or canvas).
    await p.goto(`${base}/projects?${q}`); await p.waitForTimeout(8000);
    const seq = []; for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); seq.push(await p.evaluate(() => { const a = document.activeElement; return (a?.tagName ?? '') + ':' + ((a?.getAttribute('aria-label') ?? a?.textContent ?? a?.getAttribute('href') ?? '').trim().replace(/\s+/g, ' ').slice(0, 22)); })); }
    say(`${w}x${h} tab order:`, seq.join(' | '));
    await ctx.close();
  }
}
if (part === 'nopop') {
  // Frames over the arrival (walk-in) and over a direct link, with trophies.glb normal, 3 s late and blocked.
  const mode = process.argv[6] ?? 'normal'; const how = process.argv[7] ?? 'walk';
  const out = `/tmp/m6-nopop-${mode}-${how}`; rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  const [p, ctx] = await open('/court', 390, 844); const cdp = await ctx.newCDPSession(p);
  if (mode === 'slow') await p.route('**/assets/hall/trophies.glb', async (r) => { await new Promise((res) => setTimeout(res, 3000)); await r.continue().catch(() => undefined); });
  if (mode === 'blocked') await p.route('**/assets/hall/trophies.glb', (r) => r.abort());
  const frames = []; cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined); });
  let t0 = 0, arrive = 0; // eslint-disable-line no-useless-assignment
  if (how === 'walk') {
    await p.goto(`${base}/court?${q}`); await p.waitForTimeout(6500);
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 130, maxHeight: 281 });
    await p.locator('.jumbo-btn').click(); await p.evaluate(() => document.querySelector('nav.jumbotron a[data-room="projects"]').click());
    t0 = Date.now(); await p.waitForTimeout(9800); arrive = t0 + 9800; // the walk-in takes about 8.5 s
    say('state after the walk-in:', await st(p)); await p.waitForTimeout(6000);
  } else {
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 130, maxHeight: 281 });
    t0 = Date.now(); await p.goto(`${base}/projects?${q}`);
    await p.waitForTimeout(2500); arrive = t0 + 2500; say('state:', await st(p)); await p.waitForTimeout(9000);
  }
  await cdp.send('Page.stopScreencast'); await b.close();
  const start = frames[0][0];
  frames.forEach(([t, d], i) => writeFileSync(`${out}/${String(i).padStart(4, '0')}_${Math.round(t - start)}.jpg`, Buffer.from(d, 'base64')));
  const names = execFileSync('sh', ['-c', `cd ${out} && ls *.jpg`]).toString().trim().split('\n');
  const lum = execFileSync('sh', ['-c', `cd ${out} && magick *.jpg -colorspace Gray -format "%[fx:mean]\\n" info:`], { maxBuffer: 1e8 }).toString().trim().split('\n').map(Number);
  const diffs = [];
  for (let i = 1; i < names.length; i++) {
    const r = execFileSync('sh', ['-c', `cd ${out} && magick compare -metric MAE ${names[i - 1]} ${names[i]} null: 2>&1 || true`]).toString();
    diffs.push([+(/\(([\d.e-]+)\)/.exec(r)?.[1] ?? 0), +names[i].split('_')[1].replace('.jpg', ''), lum[i]]);
  }
  // Lit and still: after arrival plus 1.5 s, the camera is still. Any one big change there is a pop.
  const arriveRel = arrive - t0 + 0;
  const still = diffs.filter(([, t, l]) => t > arriveRel + 200 && l > 0.05);
  const med = [...still.map((d) => d[0])].sort((x, y) => x - y)[Math.floor(still.length / 2)] ?? 0;
  const top = [...still].sort((x, y) => y[0] - x[0]).slice(0, 3);
  console.log(`nopop ${mode} ${how}: ${frames.length} frames, arrived about ${arriveRel} ms after the start, still lit frames ${still.length}, median change ${med.toFixed(5)}, largest ${top.map(([d, t]) => `${d.toFixed(5)}@${t}ms`).join(' ')}, largest/median ${(top[0]?.[0] / (med || 1e-9)).toFixed(1)}; console errors ${errs.length}`);
  process.exit(0);
}
if (part === 'n404') {
  const axeSrc = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  for (const [w, h] of [[390, 844], [320, 640], [1280, 800]]) {
    // Scripts off: the page must read by itself.
    const off = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true, javaScriptEnabled: false }); const po = await off.newPage();
    const resp = await po.goto(`${base}/404.html`); await po.waitForTimeout(500);
    const txt = await po.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim());
    const sideways = await po.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    const links = await po.evaluate(() => [...document.querySelectorAll('main a')].map((a) => ({ t: a.textContent.trim(), h: a.getAttribute('href'), vis: a.getBoundingClientRect().width > 0 })));
    say(`${w}x${h} scripts off: status ${resp.status()}, text "${txt.slice(0, 90)}...", sideways scroll ${sideways}, visible links ${links.filter((l) => l.vis).length} of ${links.length}`);
    if (w === 390) await po.screenshot({ path: '/tmp/m6-404-390.png' });
    await off.close();
    // Scripts on: not blanked, axe clean.
    const on = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true }); const pn = await on.newPage();
    pn.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(`404.html: ${m.text().slice(0, 120)}`));
    await pn.goto(`${base}/404.html`); await pn.waitForTimeout(500); const len0 = (await pn.evaluate(() => document.body.innerText.length)); await pn.waitForTimeout(6000);
    const len1 = await pn.evaluate(() => document.body.innerText.length); const h1 = await pn.evaluate(() => document.querySelector('h1')?.textContent); const canvas = await pn.evaluate(() => document.querySelectorAll('canvas').length);
    await pn.evaluate(axeSrc);
    const r = await pn.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }));
    say(`${w}x${h} scripts on: text length ${len0} then ${len1}, h1 "${h1}", canvases ${canvas}, axe violations ${r.violations.length} ${r.violations.map((v) => v.id).join(',')}`);
    if (w === 1280) {
      const hrefs = await pn.evaluate(() => [...new Set([...document.querySelectorAll('main a')].map((a) => a.getAttribute('href')))]);
      const res = []; for (const hr of hrefs) { const x = await pn.request.get(`${base}${hr}`, { ignoreHTTPSErrors: true }); res.push(`${hr}=${x.status()}`); }
      say('link targets:', res.join(' '));
      const x = await pn.request.get(`${base}/no-such-page`, { ignoreHTTPSErrors: true }); say('unknown path status', x.status(), 'serves the 404 page', (await x.text()).includes('Page not found'));
      const c = await pn.getByRole('link', { name: /Hall of Fame/ }).first(); await c.click(); await pn.waitForTimeout(1500); say('click Hall of Fame ->', new URL(pn.url()).pathname);
    }
    await on.close();
  }
}
if (part === 'axe') {
  const axeSrc = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  for (const mode of ['motion', 'simple']) for (const [w, h] of [[1280, 800], [390, 844]]) {
    const [p, ctx] = await open('/projects', w, h); await p.goto(`${base}/projects?mode=${mode}&quality=low`); await p.waitForTimeout(mode === 'motion' ? 6000 : 1500);
    await p.evaluate(axeSrc);
    const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }));
    const wcag = r.violations.filter((v) => v.tags.some((t) => /^wcag2a/.test(t)));
    say(`${mode} ${w}x${h} /projects: A/AA ${wcag.length}${wcag.length ? ' ' + wcag.map((v) => v.id).join(',') : ''}; best-practice ${r.violations.length - wcag.length} ${r.violations.filter((v) => !wcag.includes(v)).map((v) => v.id).join(',')}`);
    await ctx.close();
  }
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 4));
await b.close();
