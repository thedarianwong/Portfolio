/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6 hall look test: pictures of the projects room and its draw numbers, headless, one browser at a time.
//   node tests/scene/m6-capture.mjs <base> <tier> <desk|phone> <out dir> <prefix> [labels,comma,separated]
// Writes <out>/<prefix>-<tier>-<size>-<label>.png and prints draw calls and triangles from the scene harness.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, tier, size, out, prefix, labelList = 'end'] = process.argv.slice(2);
const phone = size === 'phone';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const ctx = await b.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: phone, isMobile: phone });
const p = await ctx.newPage();
p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log('ERR', m.text().slice(0, 160)));
if (labelList !== 'stats') {
  // 'room' = the deep link (no shot, no walk-in): the room's resting view. Other labels seek the walk-in from the court.
  const labels = labelList.split(',');
  await p.goto(`${base}${labels[0] === 'room' ? '/projects' : '/court'}?mode=motion&quality=${tier}`);
  await p.waitForTimeout(9000);
  for (const l of labels) {
    if (l !== 'room') await p.evaluate((x) => window.__hall.seek(x, 'projects'), l);
    await p.waitForTimeout(2500);
    const f = `${out}/${prefix}-${tier}-${size}-${l}.png`;
    await p.screenshot({ path: f });
    console.log(f);
  }
} else {
  await p.goto(`${base}/scene-harness.html?place=projects&real=1&walk=1&quality=${tier}`);
  await p.waitForSelector('html[data-ready="1"]', { timeout: 40000 });
  await p.waitForTimeout(2500);
  console.log(prefix, tier, JSON.stringify(await p.evaluate(() => { const s = window.__harness.scene.stats(); return { backend: s.backend, tier: s.tier, calls: s.drawCalls, tris: s.triangles, shadows: s.shadows }; })));
}
await b.close();
