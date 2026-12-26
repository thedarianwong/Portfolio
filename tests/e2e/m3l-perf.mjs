/* eslint-disable no-undef -- this script mixes Node code and code that runs in the page */
// M3-L frame-time check on the real app (not the harness): hardware GPU (channel chromium), fresh browser per run.
// Phases per run: `aim` (page load to the shot, the court loads and warms behind the door), `intro` (make to court),
// `end` (10 s on the court). Reports p95, worst and the count of frames over 50 ms per phase.
//
//   node tests/e2e/m3l-perf.mjs --base https://localhost:4462 --label branch --runs 6 \
//        --config high-webgpu,high-webgl,medium-throttled,low-throttled --out artifacts/m3-l-court-look/perf-branch.json
// Configs: <tier>-<webgpu|webgl>[-throttled] (throttled = 390x844 touch viewport and CPU 4x slower via CDP;
// otherwise 1280x800). The server must already run (vite preview of a dist-e2e build with VITE_HALL_DEBUG=1).
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import os from 'node:os';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const base = opt('base');
const runs = +opt('runs', 6);
const label = opt('label', 'run');
const configs = opt('config', 'high-webgpu').split(',');
const out = opt('out');
const throttle = +opt('throttle', 4);
const p95 = (v) => { const s = [...v].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)] : null; };
const stat = (v) => ({ n: v.length, p95: +p95(v)?.toFixed(1), worst: +Math.max(0, ...v).toFixed(1), over50: v.filter((x) => x > 50).length });

const browser = await chromium.launch({ channel: 'chromium' });
const result = { label, base, load: os.loadavg(), cores: os.cpus().length, configs: {} };
for (const cfg of configs) {
  const [tier, backend, thr] = cfg.split('-');
  const mobile = thr === 'throttled';
  const rows = [];
  for (let run = 0; run < runs; run++) {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text()); if (/deprecat/i.test(m.text())) errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(String(e)));
    if (thr) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
    await page.addInitScript(() => {
      const w = window; w.__g = []; w.__ph = 'aim'; let last = performance.now(); const t0 = last;
      const tick = (n) => {
        const s = w.__hall && w.__hall.state().name;
        if (w.__ph === 'shot' && s === 'reveal') w.__ph = 'intro';
        if (w.__ph === 'intro' && s === 'court') { w.__ph = 'end'; w.__e0 = n; }
        if (n - t0 > 400) w.__g.push([w.__ph, n - last, n]); // the first paint settles before anything counts
        last = n; requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      const mo = new MutationObserver(() => { if (document.querySelector('canvas.hall-canvas') && w.__canvasAt === undefined) w.__canvasAt = Math.round(performance.now()); });
      document.addEventListener('DOMContentLoaded', () => mo.observe(document.documentElement, { childList: true, subtree: true }));
    });
    const q = `quality=${tier}${backend === 'webgl' ? '&forceWebGL=1' : ''}`;
    await page.goto(`${base}/?mode=motion&${q}`);
    await page.locator('.door-shoot').waitFor({ timeout: 60_000 });
    // Aim: the visitor looks at the door while the court loads and warms. Throttled runs get longer.
    await page.waitForTimeout(thr ? 20_000 : 9000);
    await page.evaluate(() => { window.__ph = 'shot'; });
    for (let i = 0; i < 16; i++) {
      await page.evaluate(() => document.querySelector('.door-shoot')?.click());
      let moved = false;
      for (let j = 0; j < 60; j++) { if ((await page.evaluate(() => window.__hall.state().name)) !== 'frontDoor') { moved = true; break; } await page.waitForTimeout(100); }
      if (moved) break;
    }
    for (let j = 0; j < 300; j++) { if ((await page.evaluate(() => window.__ph)) === 'end') break; await page.waitForTimeout(100); }
    await page.waitForTimeout(10_200);
    const g = await page.evaluate(() => ({ g: window.__g, e0: window.__e0 }));
    const ph = (p) => g.g.filter((x) => x[0] === p).map((x) => x[1]);
    const end10 = g.g.filter((x) => x[0] === 'end' && x[2] - g.e0 <= 10_000).map((x) => x[1]);
    const spikes = g.g.filter((x) => x[0] === 'aim' && x[1] > 50).map((x) => [Math.round(x[2]), Math.round(x[1])]);
    const res = await page.evaluate(() => { const e = performance.getEntriesByType('resource').find((r) => /scene-/.test(r.name)); return { sceneStart: e ? Math.round(e.startTime) : null, sceneEnd: e ? Math.round(e.responseEnd) : null, canvasAt: window.__canvasAt ?? null }; });
    rows.push({ aimSpikes: spikes, ...res, aim: stat(ph('aim')), shot: stat(ph('shot')), intro: stat(ph('intro')), end10s: stat(end10), errs });
    await ctx.close();
  }
  const agg = (ph) => ({ p95_of_runs: Math.max(...rows.map((r) => r[ph].p95)), worst: Math.max(...rows.map((r) => r[ph].worst)), runsWithOver50: rows.filter((r) => r[ph].over50 > 0).length });
  result.configs[cfg] = { runs: rows.length, aim: agg('aim'), intro: agg('intro'), end10s: agg('end10s'), errors: rows.flatMap((r) => r.errs), perRun: rows };
  console.log(label, cfg, 'aimSpikes', JSON.stringify(rows.map((r) => r.aimSpikes.length ? { spikes: r.aimSpikes, sceneEnd: r.sceneEnd, canvasAt: r.canvasAt } : null).filter(Boolean)), JSON.stringify({ aim: result.configs[cfg].aim, intro: result.configs[cfg].intro, end10s: result.configs[cfg].end10s, errors: result.configs[cfg].errors.slice(0, 3) }));
}
result.loadAfter = os.loadavg();
if (out) writeFileSync(out, JSON.stringify(result, null, 2));
await browser.close();
