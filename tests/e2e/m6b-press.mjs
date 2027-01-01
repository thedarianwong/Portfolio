/* eslint-disable no-undef -- mixes Node code and code that runs in the page */
// M6-B: Press Conference on a phone, zoomed (device scale 3), at every beat label and the end frame.
// node tests/e2e/m6b-press.mjs <base> <outdir> [gl]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [base, out, gl] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ignoreHTTPSErrors: true, hasTouch: true, isMobile: true });
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errs.push(m.text().slice(0, 120)));
await p.goto(`${base}/court?quality=low${gl ? '&forceWebGL=1' : ''}`); await p.waitForTimeout(7000);
const labels = await p.evaluate(() => window.__hall.labels('press'));
console.log('labels', labels.join(','));
for (const l of labels) { await p.evaluate(([la]) => window.__hall.seek(la, 'press'), [l]); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/press-phone-${l}.png` }); }
await p.goto(`${base}/press?quality=low${gl ? '&forceWebGL=1' : ''}`); await p.waitForTimeout(8000); await p.screenshot({ path: `${out}/press-phone-direct.png` });
console.log('errors', errs.length, errs.slice(0, 3));
await b.close();
