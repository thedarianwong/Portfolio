/* eslint-disable no-undef -- this script mixes Node code and code that runs in the page (window, document) */
// M5-A look check: every beat of the Locker and Film walk-ins through window.__hall.seek, headless.
// node tests/e2e/m5a-capture.mjs <base url> <out dir> [gl]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, out, gl] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const q = gl ? '?quality=medium&forceWebGL=1' : '?quality=medium';
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
for (const [size, viewport] of [['desk', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  for (const room of ['work', 'research']) {
    const ctx = await browser.newContext({ viewport, ignoreHTTPSErrors: true, hasTouch: size === 'phone', isMobile: size === 'phone' });
    const page = await ctx.newPage();
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(size, room, m.type(), m.text().slice(0, 200)));
    page.on('pageerror', (e) => console.log(size, room, 'PAGEERROR', e.message));
    await page.goto(`${base}/court${q}`);
    await page.evaluate(() => window.__hall.seek('end'));
    const labels = await page.evaluate((r) => window.__hall.labels(r), room);
    console.log(size, room, labels.join(' '));
    for (const label of labels) {
      await page.evaluate(([l, r]) => window.__hall.seek(l, r), [label, room]);
      await page.waitForTimeout(label === 'end' ? 900 : 100);
      await page.screenshot({ path: `${out}/${room}-${size}-${labels.indexOf(label)}-${label}.png` });
    }
    await ctx.close();
  }
}
await browser.close();
