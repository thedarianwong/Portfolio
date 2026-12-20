import { test, expect } from '@playwright/test';

test('shell loads with title, h1 and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page).toHaveTitle('Hall of Fame');
  await expect(page.getByRole('heading', { level: 1, name: 'Hall of Fame' })).toBeVisible();
  expect(errors).toEqual([]);
});
