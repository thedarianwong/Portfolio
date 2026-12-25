import { test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// Front-door stills through window.__hall.door(beat). Only runs with CAPTURE_DIR set.
const out = process.env.CAPTURE_DIR;
test.skip(!out, 'set CAPTURE_DIR to capture');

const BEATS = ['idle', 'aim', 'flight', 'rim', 'swish', 'miss', 'hint'] as const;

test('capture front-door beats', async ({ page }, info) => {
  test.setTimeout(120_000);
  mkdirSync(out!, { recursive: true });
  const vp = info.project.name === 'desktop' ? '1280x800' : '390x844';
  await page.route('**/assets/scene-*.js', () => {});
  await page.goto('/?mode=motion&quality=low');
  await page.locator('#front-door').waitFor();
  for (const beat of BEATS) {
    await page.evaluate((b) => window.__hall!.door(b), beat);
    await page.screenshot({ path: join(out!, `door-${beat}-${vp}.png`) });
  }
});
