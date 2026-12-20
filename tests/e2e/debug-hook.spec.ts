import { test, expect } from '@playwright/test';

test('window.__hall debug hook is installed under the e2e server', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => typeof window.__hall)).toBe('object');
  expect(await page.evaluate(() => window.__hall!.state())).toEqual({ name: 'frontDoor' });
  expect(await page.evaluate(() => Array.isArray(window.__hall!.labels()))).toBe(true);
});
