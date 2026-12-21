import { test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PLACES } from './wire-helpers';

// Beat captures: `end` for every place, both modes. Writes raw PNGs; only runs with CAPTURE_DIR set.
const out = process.env.CAPTURE_DIR;
test.skip(!out, 'set CAPTURE_DIR to capture');

for (const m of ['motion', 'simple'] as const) {
  test(`capture end frames, ${m}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    mkdirSync(out!, { recursive: true });
    const vp = info.project.name === 'desktop' ? 'd' : 'm';
    for (const p of PLACES) {
      await page.goto(`${p}?mode=${m}`);
      if (m === 'motion' && p !== '/') await page.locator('canvas.hall-canvas').waitFor({ timeout: 30_000 });
      await page.evaluate(() => window.__hall!.seek('end'));
      await page.waitForTimeout(600);
      const name = p === '/' ? 'front' : p.slice(1);
      await page.screenshot({ path: join(out!, `${m}-${name}-${vp}.png`) });
    }
  });
}
