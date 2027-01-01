/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6-B review fixes. node tests/e2e/m6b-fixes.mjs <base> <cold|popup|back|focus|pick> <desk|phone> <wgpu|gl> <outdir>
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, part, size, mode, out] = process.argv.slice(2);
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const tier = phone ? 'low' : 'high';
const q = `quality=${tier}${mode === 'gl' ? '&forceWebGL=1' : ''}`;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const errs = [];
const say = (...a) => console.log(part, size, mode, ...a);
const ctxOf = () => b.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone });
async function page(ctx) { const p = await ctx.newPage(); p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(m.text().slice(0, 140))); p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message)); return p; }
const st = (p) => p.evaluate(() => { const s = window.__hall?.state(); return s ? s.name + (s.room ? ':' + s.room : '') : 'none'; });
const path = (p) => new URL(p.url()).pathname;
function analyse(frames, dir) {
  mkdirSync(dir, { recursive: true }); const t0 = frames[0][0];
  frames.forEach(([t, d], i) => writeFileSync(`${dir}/${String(i).padStart(4, '0')}_${Math.round(t - t0)}.jpg`, Buffer.from(d, 'base64')));
  const run = (f) => execFileSync('sh', ['-c', `cd ${dir} && magick *.jpg -colorspace Gray -format "${f}\\n" info:`], { maxBuffer: 1e8 }).toString().trim().split('\n').map(Number);
  const mean = run('%[fx:mean]'); const max = run('%[fx:maxima]');
  const names = execFileSync('sh', ['-c', `cd ${dir} && ls *.jpg`]).toString().trim().split('\n');
  const rgb = execFileSync('sh', ['-c', `cd ${dir} && magick *.jpg -format "%[fx:mean.r] %[fx:mean.g] %[fx:mean.b]\\n" info:`], { maxBuffer: 1e8 }).toString().trim().split('\n').map((l) => l.split(' ').map(Number));
  return { names, mean, max, rgb, times: names.map((n) => +n.split('_')[1].replace('.jpg', '')) };
}
if (part === 'cold') {
  for (const place of ['court', 'personal']) {
    const ctx = await ctxOf(); const p = await page(ctx); // a new context is an empty cache
    const start = Date.now(); const cdp = await ctx.newCDPSession(p); const frames = [];
    cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 200, maxHeight: 260, everyNthFrame: 1 });
    await p.goto(`${base}/${place}?${q}`); await p.waitForTimeout(7000); await cdp.send('Page.stopScreencast');
    const a = analyse(frames, `${out}/cold-${size}-${mode}-${place}`);
    const lit = a.mean.findIndex((m, i) => m > 0.06 && i > 0);
    const blackMax = Math.max(0, ...a.max.slice(0, lit < 0 ? a.max.length : lit));
    const orange = a.rgb.slice(0, lit < 0 ? a.rgb.length : lit).filter(([r, g, bl]) => r > 0.05 && r > 1.6 * bl && g > 0.02).length;
    const after = a.mean.slice(lit < 0 ? 0 : lit); let relapse = 0; for (let i = 1; i < after.length; i++) if (after[i - 1] > 0.06 && after[i] < 0.02) relapse++;
    const gaps = a.times.slice(1).map((t, i) => t - a.times[i]); const worst = Math.max(...gaps);
    // Replay: after the picture is up, a big change between frames that is not the fade-in.
    const diffs = []; for (let i = Math.max(1, lit + 6); i < a.names.length; i++) diffs.push(Math.abs(a.mean[i] - a.mean[i - 1]));
    say(`/${place} COLD: ${frames.length} frames over ${Math.round(a.times.at(-1))} ms (largest gap ${Math.round(worst)} ms); first lit frame at ${lit < 0 ? 'NEVER' : a.times[lit] + ' ms'}; before it: max pixel ${blackMax.toFixed(3)}, orange-tinted frames ${orange}; black again after lit: ${relapse}; largest mean-luma jump after settling ${Math.max(0, ...diffs).toFixed(4)}; final state ${await st(p)} ${Date.now() - start} ms wall`);
    await p.screenshot({ path: `${out}/cold-${size}-${mode}-${place}-final.png` }); await ctx.close();
  }
}
if (part === 'popup') {
  // Direct exhibit link, close; and a pop-up opened in the first second. Never a lasting black picture.
  const lum = async (p, f) => { await p.screenshot({ path: f }); return +execFileSync('magick', [f, '-colorspace', 'Gray', '-format', '%[fx:mean]', 'info:']).toString(); };
  for (const [label, url, act] of [['direct /personal/basketball', '/personal/basketball', 'close'], ['direct /projects/data', '/projects/data', 'close'], ['open in 1st second', '/personal', 'early']]) {
    const ctx = await ctxOf(); const p = await page(ctx);
    await p.goto(`${base}${url}?${q}`);
    if (act === 'early') { await p.waitForFunction(() => document.querySelector('a[href^="/personal/"]'), null, { timeout: 10000 }).catch(() => undefined); await p.waitForTimeout(400); await p.evaluate(() => [...document.querySelectorAll('a[href^="/personal/"]')].find((a) => a.getBoundingClientRect().width > 4)?.click() ?? document.querySelector('a[href^="/personal/"]')?.click()); await p.waitForTimeout(1500); say(label, 'dialog', await p.evaluate(() => !!document.querySelector('[role=dialog]')), 'url', path(p)); }
    else { await p.waitForTimeout(6000); say(label, 'dialog open', await p.evaluate(() => !!document.querySelector('[role=dialog]')), 'url', path(p), 'state', await st(p)); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(500); if (await p.evaluate(() => !!document.querySelector('[role=dialog]'))) { await p.keyboard.press('Escape'); await p.waitForTimeout(500); }
    const l = []; for (const t of [500, 2000, 4000]) { await p.waitForTimeout(t === 500 ? 500 : 1500); l.push((await lum(p, `${out}/popup-${size}-${mode}-${label.replace(/\W+/g, '_')}-${t}.png`)).toFixed(3)); }
    say(label, 'after close: url', path(p), 'state', await st(p), 'picture mean luma at +0.5, +2, +4 s:', l.join(', '), +l[2] < 0.05 ? 'BLACK PICTURE' : 'ok');
    await ctx.close();
  }
}
if (part === 'back') {
  for (const room of ['projects', 'work', 'research', 'press', 'education', 'personal']) {
    const ctx = await ctxOf(); const p = await page(ctx); await p.goto(`${base}/${room}?${q}`);
    await p.waitForFunction(() => window.__hall?.state().name === 'room', null, { timeout: 25000 }).catch(() => undefined); await p.waitForTimeout(2500);
    await p.evaluate(() => { window.__rec = []; const t0 = Date.now(); const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; }; const tick = () => { const s = window.__hall.state(); const doors = [...document.querySelectorAll('nav.jumbotron a')].filter(vis).length; const btn = vis(document.querySelector('.jumbo-btn')); const title = [...document.querySelectorAll('[lang=ja]')].some(vis); window.__rec.push([Date.now() - t0, s.name, doors, btn, title]); if (Date.now() - t0 < 14000) setTimeout(tick, 50); }; window.__t0 = t0; tick(); });
    const cdp = await ctx.newCDPSession(p); const frames = [];
    cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 55, maxWidth: 160, maxHeight: 200 });
    const clickAt = Date.now(); const t0page = await p.evaluate(() => window.__t0);
    await p.evaluate(() => [...document.querySelectorAll('a')].find((a) => /back to court/i.test(a.textContent) && a.getBoundingClientRect().width > 2)?.click());
    await p.waitForTimeout(12000); await cdp.send('Page.stopScreencast');
    const rec = await p.evaluate(() => window.__rec); const a = analyse(frames, `${out}/back-${size}-${mode}-${room}`);
    const clickRel = clickAt - t0page; const fr = a.times.map((t, i) => [frames[i][0] - t0page, a.mean[i]]);
    // The court picture is "there" at the first frame after the click whose mean luma stays above 0.08 for 10 frames.
    let pic = null; for (let i = 0; i < fr.length - 10; i++) if (fr[i][0] > clickRel && fr.slice(i, i + 10).every((x) => x[1] > 0.08)) { pic = fr[i][0] - clickRel; break; }
    const doorsAt = rec.find((r) => r[0] > clickRel && r[2] >= 6); const titleAt = rec.find((r) => r[0] > clickRel && r[4]);
    const darkMin = Math.min(...fr.filter((x) => x[0] > clickRel).map((x) => x[1]));
    const last = rec.at(-1);
    say(`way back from ${room}: state court from ${(rec.find((r) => r[1] === 'court')?.[0] ?? -1) - clickRel} ms; picture lit (stable) at ${pic === null ? 'NEVER' : Math.round(pic) + ' ms'}; six doors visible at ${doorsAt ? doorsAt[0] - clickRel + ' ms' : 'NEVER'}; court title at ${titleAt ? titleAt[0] - clickRel + ' ms' : 'NEVER'}; darkest frame mean ${darkMin.toFixed(3)}; end doors ${last[2]} title ${last[4]}`);
    await ctx.close();
  }
}
if (part === 'focus') {
  for (const m of ['motion', 'simple']) for (const place of ['court', 'projects', 'press']) {
    const ctx = await ctxOf(); const p = await page(ctx); await p.goto(`${base}/${place}?mode=${m}&quality=low${mode === 'gl' ? '&forceWebGL=1' : ''}`); await p.waitForTimeout(m === 'motion' ? 7500 : 1000);
    if (phone && m === 'motion') await p.evaluate(() => document.querySelector('.jumbo-btn')?.click());
    const rows = new Map();
    for (let i = 0; i < 30; i++) {
      await p.keyboard.press('Tab');
      const r = await p.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const s = getComputedStyle(a); const rc = a.getBoundingClientRect(); const kind = a.className.toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.') || a.tagName.toLowerCase(); return { kind: a.tagName.toLowerCase() + '.' + kind, ring: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} off ${s.outlineOffset}`, shadow: s.boxShadow === 'none' ? 'none' : s.boxShadow.slice(0, 70), w: Math.round(rc.width), h: Math.round(rc.height) }; });
      if (r && !rows.has(r.kind)) rows.set(r.kind, r);
    }
    for (const r of rows.values()) say(`${m} /${place} focus ${r.kind}: outline ${r.ring}; shadow ${r.shadow}; ${r.w}x${r.h}`);
    await ctx.close();
  }
}
if (part === 'pick') {
  // Taps at several delays after the court state is reached (0 = the same moment).
  for (const [label, tapAt] of [['ball', [vp.width / 2, phone ? 639 : 606]], ['centre', [vp.width / 2, vp.height / 2]]]) {
    const res = [];
    for (const delay of [0, 1000, 3000, 6000]) {
      const ctx = await ctxOf(); const p = await page(ctx); await p.goto(`${base}/court?${q}`);
      await p.waitForFunction(() => window.__hall?.state().name === 'court', null, { timeout: 30000 }).catch(() => undefined);
      await p.waitForTimeout(delay); const t0 = Date.now(); if (phone) await p.touchscreen.tap(...tapAt); else await p.mouse.click(...tapAt);
      const seen = await p.waitForFunction(() => window.__hall.state().name === 'walkIn', null, { timeout: 4000 }).then(() => Date.now() - t0, () => null);
      res.push(`+${delay} ms: ${seen === null ? 'NO walk-in' : 'walk-in after ' + seen + ' ms'}`); await ctx.close();
    }
    say(`tap ${label} after the court state: ${res.join('; ')}`);
  }
  const ctx = await ctxOf(); const p = await page(ctx); await p.goto(`${base}/projects?${q}`);
  await p.waitForFunction(() => window.__hall?.state().name === 'room', null, { timeout: 30000 }).catch(() => undefined);
  const box = await p.evaluate(() => { const a = [...document.querySelectorAll('a[href^="/projects/"]')].find((x) => x.getBoundingClientRect().width > 4); const r = a?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
  if (box) { if (phone) await p.touchscreen.tap(...box); else await p.mouse.click(...box); await p.waitForTimeout(1200); say('frame click right after load ->', path(p), await p.evaluate(() => !!document.querySelector('[role=dialog]'))); }
  await ctx.close();
}
say('CONSOLE ERRORS', errs.length, errs.slice(0, 3));
await b.close();
