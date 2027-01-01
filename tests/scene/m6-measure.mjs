/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6: harness numbers and frame times for the projects room. One browser, one page.
//   node tests/scene/m6-measure.mjs <base> <tier> <query extras, e.g. "&forceWebGL=1&walk=0"> [out png]
import { chromium } from '@playwright/test';
const [base, tier, extra = '', out] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true })).newPage();
const errs = [];
p.on('console', (m) => (m.type() === 'error' || /deprecat/i.test(m.text())) && !m.text().includes('404') && errs.push(m.text().slice(0, 140)));
await p.goto(`${base}/scene-harness.html?place=projects&real=1${extra.includes("walk=") ? "" : "&walk=1"}&quality=${tier}${extra}`);
await p.waitForSelector('html[data-ready="1"]', { timeout: 45000 });
await p.waitForTimeout(2500);
const r = await p.evaluate(async () => {
  const s = window.__harness.scene.stats();
  const d = [];
  let last = performance.now();
  await new Promise((res) => { const t0 = last; const f = (n) => { d.push(n - last); last = n; if (n - t0 < 4000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  d.sort((x, y) => x - y);
  return { backend: s.backend, tier: s.tier, calls: s.drawCalls, tris: s.triangles, mean: +(d.reduce((a, c) => a + c, 0) / d.length).toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), worst: +d[d.length - 1].toFixed(1) };
});
if (out) await p.screenshot({ path: out });
console.log(tier, extra, JSON.stringify(r), errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors');
await b.close();
