/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6-B: draw calls, triangles and frame time per tier, per place (direct link). node tests/e2e/m6b-perf.mjs <base> <label> [tiers] [places]
import { chromium } from '@playwright/test';
const [base, label, tierArg = 'low,medium,high', placeArg = 'court,projects,work,research,press,education,personal'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const COUNTER = () => {
  const w = window; w.__d = { calls: 0, tris: 0, frames: [], dt: [] }; let last = performance.now();
  const add = (n, t) => { w.__d.calls += n; w.__d.tris += t; };
  const P = window.GPURenderPassEncoder && GPURenderPassEncoder.prototype;
  if (P) { const di = P.drawIndexed; P.drawIndexed = function (ic, inst = 1, ...r) { add(1, (ic / 3) * inst); return di.call(this, ic, inst, ...r); }; const d = P.draw; P.draw = function (vc, inst = 1, ...r) { add(1, (vc / 3) * inst); return d.call(this, vc, inst, ...r); }; }
  const G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
  if (G) { const tri = (mode, n, inst = 1) => (mode === 4 ? (n / 3) * inst : 0); for (const [name, f] of [['drawElements', (a) => tri(a[0], a[1])], ['drawArrays', (a) => tri(a[0], a[2])], ['drawElementsInstanced', (a) => tri(a[0], a[1], a[4])], ['drawArraysInstanced', (a) => tri(a[0], a[2], a[3])]]) { const o = G[name]; G[name] = function (...a) { add(1, f(a)); return o.apply(this, a); }; } }
  const tick = () => { const n = performance.now(); const d = w.__d; if (d.calls) { d.frames.push([d.calls, Math.round(d.tris)]); d.dt.push(n - last); if (d.frames.length > 60) { d.frames.shift(); d.dt.shift(); } } last = n; d.calls = 0; d.tris = 0; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
for (const tier of tierArg.split(',')) {
  const phone = tier === 'low'; const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  for (const place of placeArg.split(',')) {
    const ctx = await b.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    await p.addInitScript(COUNTER);
    await p.goto(`${base}/${place}?mode=motion&quality=${tier}`); await p.waitForTimeout(place === 'court' ? 14000 : 13000);
    const r = await p.evaluate(() => { const d = window.__d; const f = d.frames.slice(-40); const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]; const dt = d.dt.slice(-40); return { calls: med(f.map((x) => x[0])), tris: med(f.map((x) => x[1])), dtMed: +med(dt).toFixed(1), dtMax: +Math.max(...dt).toFixed(1), n: f.length, state: window.__hall.state().name + ':' + (window.__hall.state().room ?? '') }; });
    console.log(`${label} ${tier} ${vp.width}x${vp.height} /${place}: calls ${r.calls} tris ${r.tris} frame ms median ${r.dtMed} max ${r.dtMax} (n ${r.n}) state ${r.state}${errs.length ? ' ERR ' + errs[0] : ''}`);
    await ctx.close();
  }
}
await b.close();
