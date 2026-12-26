/* eslint-disable no-undef -- this script mixes Node code and code that runs in the page (window, document, GPU types) */
// M3-L look-round capture (spec docs/specs/m3-l-court-look.md, acceptance check 2 and the look-round protocol).
// Reusable against any worktree's build; one output folder per round:
//
//   node tests/e2e/m3l-capture.mjs --round 0                       # builds + serves THIS checkout, writes
//                                                                  # artifacts/m3-l-court-look/round-0/
//   node tests/e2e/m3l-capture.mjs --round 1 --root ../Portfolio-wt-m3-l-scene --out .   # another worktree's build,
//                                                                  # sheets written into this checkout's artifacts/
//   flags: --root <worktree, default cwd>  --out <checkout whose artifacts/ gets the round, default cwd>
//          --port 4451  --url <running server>  --no-build  --skip-frames  --runs 3 (frame-time runs)
//
// Builds into dist-e2e (never dist/), serves on its own port, headless Chromium (channel chromium = hardware GPU),
// stops the server when done. Captures: frontdoor crossfade/drop/end, reveal dark..end, the /court deep link and
// `end` with ?forceWebGL=1, at 1280x800 and 390x844, on ?quality=high and low. Also records the tier proof, sizes,
// draw calls and triangles per tier, and frame times (p95/worst) through the reveal and over 10 s at `end`.
import { chromium } from 'playwright-core';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1] ?? true; };
const flag = (k) => args.includes('--' + k);
const round = opt('round', '0');
const root = resolve(opt('root', process.cwd()));
const outRoot = resolve(opt('out', process.cwd()));
const port = +opt('port', 4451);
const runs = +opt('runs', 3);
const OUT = join(outRoot, 'artifacts', 'm3-l-court-look', `round-${round}`);
const RAW = join(OUT, 'raw');
mkdirSync(RAW, { recursive: true });

const REVEAL = ['dark', 'house', 'jumbotron', 'rafters', 'sign-projects', 'sign-work', 'sign-research', 'sign-press', 'end'];
// frontdoor:end cannot be seeked: __hall.seek('end') always goes to the court, whatever the path. The frame it would
// show is the reveal `dark` still, which is captured.
const DOOR = ['crossfade', 'drop'];
const VPS = [['1280x800', { width: 1280, height: 800 }, false], ['390x844', { width: 390, height: 844 }, true]];
const TIERS = ['high', 'low'];
const log = [];
const say = (s) => { console.log(s); log.push(s); };

if (!flag('no-build')) {
  execSync('npm run build', { cwd: root, stdio: 'ignore', env: { ...process.env, VITE_HALL_DEBUG: '1', HALL_OUT_DIR: 'dist-e2e' } });
}
const existing = opt('url', null); // --url https://localhost:4462 uses a server that already runs (vite allows one preview per checkout)
const server = existing ? { kill() {} } : spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort', '--bypass-lock'], { cwd: root, stdio: 'ignore', env: { ...process.env, HALL_OUT_DIR: 'dist-e2e' } });
const stop = () => { try { server.kill(); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((r) => setTimeout(r, existing ? 0 : 3500));
const base = existing ?? `https://localhost:${port}`;
const browser = await chromium.launch({ channel: 'chromium' });
const errors = [];

// Counts API draw calls and triangles per frame (WebGPU passes and WebGL 2 draws), without touching src/.
const COUNTER = () => {
  const w = window;
  w.__d = { calls: 0, tris: 0, frames: [] };
  const add = (n, t) => { w.__d.calls += n; w.__d.tris += t; };
  const P = window.GPURenderPassEncoder && GPURenderPassEncoder.prototype;
  if (P) {
    const di = P.drawIndexed; P.drawIndexed = function (ic, inst = 1, ...r) { add(1, (ic / 3) * inst); return di.call(this, ic, inst, ...r); };
    const d = P.draw; P.draw = function (vc, inst = 1, ...r) { add(1, (vc / 3) * inst); return d.call(this, vc, inst, ...r); };
  }
  const G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
  if (G) {
    const tri = (mode, n, inst = 1) => (mode === 4 ? (n / 3) * inst : mode === 5 || mode === 6 ? Math.max(0, n - 2) * inst : 0);
    for (const [name, f] of [['drawElements', (a) => tri(a[0], a[1])], ['drawArrays', (a) => tri(a[0], a[2])], ['drawElementsInstanced', (a) => tri(a[0], a[1], a[4])], ['drawArraysInstanced', (a) => tri(a[0], a[2], a[3])]]) {
      const o = G[name]; G[name] = function (...a) { add(1, f(a)); return o.apply(this, a); };
    }
  }
  const tick = () => { const d = w.__d; if (d.calls) { d.frames.push([d.calls, Math.round(d.tris)]); if (d.frames.length > 60) d.frames.shift(); } d.calls = 0; d.tris = 0; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

async function newPage(vp, mobile, dpr = 1) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: vp, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || /deprecat/i.test(m.text())) errors.push(`${m.type()}: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()} ${r.url()}`); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
  return { ctx, page };
}
async function ready(page, url) {
  await page.goto(`${base}${url}`);
  if (!url.startsWith('/court')) await page.locator('.door-shoot').waitFor({ timeout: 60_000 });
  await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 90_000 });
  await page.waitForTimeout(url.startsWith('/court') ? 5000 : 6500); // init, attach, warm-up behind the door
}
const shots = {};
async function snap(page, key, name) {
  const f = join(RAW, `${name}.png`);
  await page.screenshot({ path: f });
  (shots[key] ??= []).push([f, name]);
}

// 1) Captures
for (const [vpName, vp, mobile] of VPS) for (const tier of TIERS) {
  const key = `${vpName}-${tier}`;
  const { ctx, page } = await newPage(vp, mobile);
  await ready(page, `/?mode=motion&quality=${tier}`);
  for (const l of DOOR) { await page.evaluate((l) => window.__hall.seek(l, 'frontdoor'), l); await page.waitForTimeout(300); await snap(page, key, `frontdoor-${l}-${key}`); }
  for (const l of REVEAL.filter((x) => x !== 'end')) { await page.evaluate((l) => window.__hall.seek(l, 'reveal'), l); await page.waitForTimeout(300); await snap(page, key, `reveal-${l}-${key}`); }
  await page.evaluate(() => window.__hall.seek('end')); await page.waitForTimeout(1200); await snap(page, key, `reveal-end-${key}`);
  await ctx.close();
  { const { ctx: c3, page: p3 } = await newPage(vp, mobile);
    await ready(p3, `/court?mode=motion&quality=${tier}`); await snap(p3, key, `deeplink-court-${key}`); await c3.close(); }
  { const { ctx: c4, page: p4 } = await newPage(vp, mobile);
    await ready(p4, `/?mode=motion&quality=${tier}&forceWebGL=1`);
    await p4.evaluate(() => window.__hall.seek('dark', 'reveal')); // from the door, `end` alone would show the door
    await p4.evaluate(() => window.__hall.seek('end')); await p4.waitForTimeout(1500); await snap(p4, key, `webgl-end-${key}`); await c4.close(); }
}

// 2) Contact sheets, one per viewport/tier
const sheets = [];
for (const [key, list] of Object.entries(shots)) {
  const mobile = key.startsWith('390');
  const f = join(OUT, `contact-${key}.png`);
  const labelled = list.map(([file, name]) => `-label '${name.replace(`-${key}`, '')}' '${file}'`).join(' ');
  execSync(`montage ${labelled} -tile ${mobile ? 6 : 4}x -geometry ${mobile ? '260x563' : '640x400'}+6+6 -background '#111' -fill white -pointsize 16 '${f}'`);
  sheets.push(f);
}
say('sheets: ' + sheets.map((f) => f.split('/').pop()).join(', '));

// 3) Tier proof: pixel ratio of the canvas at DPR 2 (caps: high 2, medium 1.75, low 1.5) and the API draw counts on /court.
const tierInfo = {};
for (const tier of TIERS) {
  const { ctx, page } = await newPage({ width: 1280, height: 800 }, false, 2);
  await page.addInitScript(COUNTER);
  await ready(page, `/court?mode=motion&quality=${tier}`);
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const c = document.querySelector('canvas.hall-canvas');
    const f = window.__d.frames.slice(-30);
    const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    return { ratio: c.width / c.clientWidth, canvasPx: `${c.width}x${c.height}`, calls: med(f.map((x) => x[0])), tris: med(f.map((x) => x[1])), backend: 'gpu' in navigator ? 'webgpu-capable' : 'no-webgpu' };
  });
  tierInfo[tier] = r; say(`tier ${tier}: canvas ${r.canvasPx} (pixel ratio ${r.ratio}), draw calls/frame ${r.calls}, triangles/frame ${r.tris}`);
  await ctx.close();
}

// 4) Sizes (gzipped)
const assets = join(root, 'dist-e2e', 'assets');
const gz = (f) => gzipSync(readFileSync(join(assets, f)), { level: 9 }).length;
const files = readdirSync(assets).filter((f) => f.endsWith('.js'));
const sizes = {};
for (const [k, re] of [['entry', /^index-/], ['3d (scene)', /^scene-/], ['paths', /^paths-/]]) sizes[k] = files.filter((f) => re.test(f)).map((f) => `${f} ${gz(f)} B`);
say('sizes gz: ' + JSON.stringify(sizes));

// 5) Frame times, hardware GPU, high tier, 1280x800: through the reveal and 10 s at `end`.
const p95 = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)] : null; };
const frames = [];
if (!flag('skip-frames')) {
  const load0 = os.loadavg();
  for (let run = 0; run < runs; run++) {
    const { ctx, page } = await newPage({ width: 1280, height: 800 }, false);
    await page.addInitScript(() => {
      const w = window; w.__g = []; w.__ph = 'door'; let last = performance.now();
      const tick = (n) => { const s = w.__hall && w.__hall.state().name; if (w.__ph === 'door' && s === 'reveal') w.__ph = 'reveal'; if (w.__ph === 'reveal' && s === 'court') { w.__ph = 'end'; w.__t0 = n; } w.__g.push([w.__ph, n - last, n]); last = n; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    await ready(page, '/?mode=motion&quality=high');
    for (let i = 0; i < 14; i++) {
      await page.evaluate(() => document.querySelector('.door-shoot')?.click());
      let moved = false;
      for (let j = 0; j < 45; j++) { if ((await page.evaluate(() => window.__hall.state().name)) !== 'frontDoor') { moved = true; break; } await page.waitForTimeout(100); }
      if (moved) break;
    }
    for (let j = 0; j < 120; j++) { if ((await page.evaluate(() => window.__hall.state().name)) === 'court') break; await page.waitForTimeout(100); }
    await page.waitForTimeout(10_500);
    const g = await page.evaluate(() => window.__g);
    const rev = g.filter((x) => x[0] === 'reveal').map((x) => x[1]);
    const endF = g.filter((x) => x[0] === 'end' && x[2] - g.find((y) => y[0] === 'end')[2] <= 10_000).map((x) => x[1]);
    const r = { reveal: { n: rev.length, p95: +p95(rev)?.toFixed(1), worst: +Math.max(...rev).toFixed(1) }, end10s: { n: endF.length, p95: +p95(endF)?.toFixed(1), worst: +Math.max(...endF).toFixed(1) } };
    frames.push(r); say(`frame run ${run + 1}: ${JSON.stringify(r)}`);
    await ctx.close();
  }
  say(`machine load (1/5/15 min) before the frame runs: ${load0.map((x) => x.toFixed(1)).join(' ')}; after: ${os.loadavg().map((x) => x.toFixed(1)).join(' ')}; cores ${os.cpus().length}`);
}
say(`console errors or deprecation warnings: ${errors.length}${errors.length ? ' ' + JSON.stringify(errors.slice(0, 5)) : ''}`);
writeFileSync(join(OUT, 'numbers.json'), JSON.stringify({ round, root, tierInfo, sizes, frames, errors, log }, null, 2));
await browser.close();
stop();
process.exit(0);
