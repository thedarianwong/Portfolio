/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6: close-up of one case in the scene harness (dev server). node tests/scene/m6-closeup.mjs <base> <tier> <side -1|1> <z> <out png>
import { chromium } from '@playwright/test';
const [base, tier, side, zs, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true })).newPage();
await p.goto(`${base}/scene-harness.html?place=projects&real=1&walk=1&quality=${tier}`);
await p.waitForSelector('html[data-ready="1"]', { timeout: 45000 });
await p.waitForTimeout(2000);
await p.evaluate(async ([s, z]) => {
  const sc = window.__harness.scene;
  const e = sc.endFrame('projects');
  const o = { x: e.position.x, z: e.position.z };
  sc.setCameraPose({ position: { x: o.x + s * 2.2, y: 1.5, z: z + 3.2 }, target: { x: o.x + s * 6.6, y: 1.5, z }, fov: 50 });
  await sc.renderNow();
}, [Number(side), Number(zs)]);
await p.waitForTimeout(800);
await p.screenshot({ path: out });
console.log(out);
await b.close();
