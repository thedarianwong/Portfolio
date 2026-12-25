import { test, expect } from '@playwright/test';
import { mode, stateName, watchErrors } from './wire-helpers';

test('FR-16: toggle exists in simple and motion, switches mode and stores choice', async ({ page }) => {
  await page.goto('/court?mode=motion');
  const toggle = page.getByRole('button', { name: /Motion/ });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(await mode(page)).toBe('simple');
  expect(await page.evaluate(() => sessionStorage.getItem('hall:mode'))).toBe('simple');
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe('simple');
  await toggle.click();
  expect(await mode(page)).toBe('motion');
  expect(await page.evaluate(() => sessionStorage.getItem('hall:mode'))).toBe('motion');
  // stored choice survives reload without ?mode
  await toggle.click();
  await page.goto('/court');
  expect(await mode(page)).toBe('simple');
});

test('FR-16: toggle off from the front door leaves it', async ({ page }) => {
  await page.goto('/?mode=motion');
  expect(await stateName(page)).toBe('frontDoor');
  await expect(page.getByRole('button', { name: 'Skip to the court' })).toBeVisible();
  await page.getByRole('button', { name: /Motion/ }).click();
  expect(await stateName(page)).toBe('court');
});

test('FR-16: toggle present in room and exhibit states', async ({ page }) => {
  for (const r of ['/projects', '/projects/unified-quant-system', '/education']) {
    await page.goto(`${r}?mode=motion`);
    await expect(page.getByRole('button', { name: /Motion/ })).toBeVisible();
    await page.goto(`${r}?mode=simple`);
    await expect(page.getByRole('button', { name: /Motion/ })).toBeVisible();
  }
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('FR-17: starts simple, no canvas; ?mode=motion and stored choice override', async ({ page }) => {
    const js: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('.js')) js.push(r.url()); });
    await page.goto('/');
    expect(await mode(page)).toBe('simple');
    // Longer than the idle scene load (up to ~3 s) so a late start would show.
    await page.waitForTimeout(3500);
    expect(await page.locator('canvas').count()).toBe(0);
    const entry = await page.evaluate(() => document.querySelector<HTMLScriptElement>('script[type=module]')!.src);
    for (const u of js.filter((x) => x !== entry)) {
      const body = await (await page.request.get(u)).text();
      expect(body, u).not.toMatch(/WebGPURenderer/);
    }
    await page.goto('/?mode=motion');
    expect(await mode(page)).toBe('motion');
  });
  test('FR-17: stored motion beats reduced motion', async ({ page }) => {
    await page.goto('/court');
    await page.evaluate(() => sessionStorage.setItem('hall:mode', 'motion'));
    await page.goto('/court');
    expect(await mode(page)).toBe('motion');
  });
});

test('?mode=simple loads no scene chunk and creates no canvas', async ({ page }) => {
  const js: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.js')) js.push(r.url()); });
  await page.goto('/court?mode=simple');
  await page.waitForTimeout(1500);
  expect(await page.locator('canvas').count()).toBe(0);
  const entry = await page.evaluate(() => document.querySelector<HTMLScriptElement>('script[type=module]')!.src);
  const extra = js.filter((u) => u !== entry);
  for (const u of extra) {
    const body = await (await page.request.get(u)).text();
    expect(body, u).not.toMatch(/WebGPURenderer/);
  }
});

test('FR-19: no WebGPU and no WebGL2 shows the note, switches to simple, no pageerror', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true });
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === 'webgl2' || type === 'webgl' || type === 'webgpu' || type === 'experimental-webgl') return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest) as never;
    } as typeof orig;
  });
  await page.goto('/court?mode=motion');
  await expect(page.getByRole('status')).toContainText(/simple version/, { timeout: 20_000 });
  expect(await mode(page)).toBe('simple');
  expect(await page.locator('canvas').count()).toBe(0);
  expect(pageErrors).toEqual([]);
});

test('skip link moves focus to main#simple in simple mode', async ({ page }) => {
  await page.goto('/projects?mode=simple');
  await expect(page.locator('main#simple')).toHaveAttribute('tabindex', '-1');
  await page.keyboard.press('Tab');
  await expect(page.locator('a.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('simple');
});

test('FR-13..15: panel text is selectable and chips use status classes', async ({ page }) => {
  await page.goto('/projects/data?mode=motion');
  await page.getByRole('link', { name: 'Unified Quant System' }).first().click();
  await expect(page).toHaveURL(/unified-quant-system/);
  // FR-14: after a client navigation focus goes to the h1.
  await expect(page.locator('main#simple h1')).toBeFocused();
  const main = page.locator('main#simple');
  await expect(main).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('main#simple')!).userSelect)).not.toBe('none');
  await main.locator('p', { hasText: 'The story' }).first().selectText();
  expect(await page.evaluate(() => window.getSelection()!.toString().length)).toBeGreaterThan(10);
  expect(await page.locator('[data-status]').count()).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  expect(await stateName(page)).toBe('room');
});

test('motion-mode page loads cleanly with swiftshader WebGL', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/court?mode=motion');
  await expect(page.locator('canvas.hall-canvas')).toHaveCount(1, { timeout: 30_000 });
  expect(errors).toEqual([]);
});
