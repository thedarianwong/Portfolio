import { test, expect, type Page } from '@playwright/test';
import { watchErrors, stateName } from './wire-helpers';

async function waitCanvas(page: Page): Promise<void> {
  await expect(page.locator('canvas.hall-canvas')).toHaveCount(1, { timeout: 30_000 });
  await page.evaluate(() => window.__hall!.seek('end'));
}

async function pointerCells(page: Page): Promise<{ x: number; y: number }[]> {
  const box = (await page.locator('canvas.hall-canvas').boundingBox())!;
  const cells: { x: number; y: number }[] = [];
  for (let y = box.y + 10; y < box.y + box.height; y += 16) {
    for (let x = box.x + 10; x < box.x + box.width; x += 16) {
      await page.mouse.move(x, y);
      const cur = await page.locator('canvas.hall-canvas').evaluate((c) => (c as HTMLCanvasElement).style.cursor);
      if (cur === 'pointer') cells.push({ x, y });
    }
  }
  return cells;
}

test('scene: clicking a pickable in the court canvas goes to a room', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await page.goto('/court?mode=motion');
  await waitCanvas(page);
  const cells = await pointerCells(page);
  expect(cells.length, 'pickable cells found in court view').toBeGreaterThan(0);
  const rooms = new Set<string>();
  const sample = cells.filter((_, i) => i % Math.max(1, Math.floor(cells.length / 8)) === 0).slice(0, 8);
  for (const c of sample) {
    await page.goto('/court?mode=motion');
    await waitCanvas(page);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(500);
    rooms.add(new URL(page.url()).pathname);
  }
  console.log('paths reached by clicking:', [...rooms].join(', '));
  expect([...rooms].some((p) => p !== '/court')).toBe(true);
  expect(await stateName(page)).not.toBe('walkIn');
  expect(errors).toEqual([]);
});
