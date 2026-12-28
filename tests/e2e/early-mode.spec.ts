import { expect, test } from '@playwright/test';

// index.html sets data-mode before the first paint. If the app never starts, the static page must come back.
const APP = /\/assets\/index-[^/]*\.js$/;
const mode = () => document.documentElement.dataset['mode'];

test('an app script that does not load leaves the simple page', async ({ page }) => {
  await page.route(APP, (route) => route.abort());
  await page.goto('/work');
  await expect.poll(() => page.evaluate(mode)).toBeUndefined();
  await expect(page.locator('#simple').getByRole('link').first()).toBeVisible();
});

for (const [name, body] of [['throws', 'throw new Error("boom")'], ['does not parse', 'const = ;']] as const) {
  test(`an app script that ${name} leaves the simple page`, async ({ page }) => {
    await page.route(APP, (route) => route.fulfill({ contentType: 'text/javascript', body }));
    await page.goto('/court');
    await expect.poll(() => page.evaluate(mode)).toBeUndefined();
    await expect(page.getByRole('link', { name: /locker room/i }).first()).toBeVisible();
  });
}

test('a foreign script that fails later changes nothing', async ({ page }) => {
  await page.goto('/work?mode=motion');
  await expect(page.locator('html')).toHaveAttribute('data-started', 'true');
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const script = document.createElement('script');
        script.src = '/not-there.js';
        script.onerror = () => resolve();
        document.head.append(script);
      }),
  );
  expect(await page.evaluate(mode)).toBe('motion');
});
