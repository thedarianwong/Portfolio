import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

// Seeks the registered timeline directly rather than scrolling: exact, and the
// same mechanism the HyperFrames video export uses.
const BASE = process.env.HERO_URL ?? 'http://localhost:3000/hero';
const OUT = '.hero-shots';
const SHOT_SECONDS = 4;
const LAND_B = 2.4;
const SHOTS = ['noise', 'line', 'guild', 'training', 'pipeline', 'present'];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
let failures = 0;

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 2,
    reducedMotion: 'no-preference',
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error(`[${vp.name}] console error: ${msg.text()}`);
      failures++;
    }
  });
  page.on('pageerror', (err) => {
    console.error(`[${vp.name}] page error: ${err.message}`);
    failures++;
  });

  // Not networkidle: Next's dev HMR websocket keeps the connection busy, so
  // networkidle never settles. The real readiness signal is the timeline
  // registering itself, which is waited on explicitly below.
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });

  // Story mode may not be the stored default; force it.
  await page.evaluate(() => localStorage.setItem('dw-hero-mode', 'story'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__timelines?.hero), null, {
    timeout: 15_000,
  });
  await page.evaluate(() => document.fonts.ready);

  for (let i = 0; i < SHOTS.length; i++) {
    const t = i * SHOT_SECONDS + LAND_B;

    await page.evaluate((seconds) => {
      const tl = window.__timelines.hero;
      tl.seek(seconds);
      window.__heroRender?.();
    }, t);

    // No settle needed: the renderer keeps no frame history, so a cold seek
    // is already the final frame. (This used to wait 450ms for the trail
    // buffer to accumulate.)
    await page.waitForTimeout(40);

    const file = `${OUT}/shot-${i}-${vp.name}.png`;
    await page.screenshot({ path: file });
    console.log(`wrote ${file}  (${SHOTS[i]} @ t=${t.toFixed(1)}s)`);
  }

  await page.close();
}

await browser.close();

if (failures > 0) {
  console.error(`\n${failures} console/page error(s) during capture`);
  process.exit(1);
}
console.log(`\n${SHOTS.length * VIEWPORTS.length} screenshots in ${OUT}/`);
