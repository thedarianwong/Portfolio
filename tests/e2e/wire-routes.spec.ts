import { test, expect } from '@playwright/test';
import { ALL_ROUTES, mode, stateName, watchErrors } from './wire-helpers';

test('route list has the 37 prerendered routes (26 exhibits, 11 place routes; 7 interests since M5-B2)', () => {
  expect(ALL_ROUTES).toHaveLength(37);
});

for (const m of ['simple', 'motion'] as const) {
  test(`FR-6/7: deep links to all 37 routes in ${m} mode skip the shot and walk-ins`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    const bad: string[] = [];
    for (const route of ALL_ROUTES) {
      const res = await page.goto(`${route}?mode=${m}`);
      if (res?.status() !== 200) bad.push(`${route}: status ${res?.status()}`);
      const h1 = await page.locator('h1').count();
      if (h1 < 1) bad.push(`${route}: no h1`);
      if (!(await page.evaluate(() => document.title.length > 0))) bad.push(`${route}: no title`);
      if ((await mode(page)) !== m) bad.push(`${route}: mode ${await mode(page)}`);
      const s = await stateName(page);
      if (['walkIn', 'reveal'].includes(s)) bad.push(`${route}: state ${s}`);
      if (route !== '/' && s === 'frontDoor') bad.push(`${route}: frontDoor`);
      if (route === '/') {
        if (m === 'simple' && s !== 'court') bad.push(`/ simple: ${s}`);
        if (m === 'motion' && s !== 'frontDoor') bad.push(`/ motion: ${s}`);
      }
      if (m === 'simple') {
        expect(await page.locator('canvas').count(), route).toBe(0);
      }
    }
    expect(bad).toEqual([]);
    expect(errors.filter((e) => !/WebGL|GPU|swiftshader/i.test(e))).toEqual([]);
  });
}

test('FR-8: back and forward never land on a walk-in', async ({ page }) => {
  await page.goto('/court?mode=simple');
  await page.getByRole('link', { name: /Hall of Fame/ }).first().click();
  await expect(page).toHaveURL(new RegExp('/projects(\\?.*)?$'));
  await page.getByRole('link', { name: /Shoot Around/ }).first().click();
  await expect(page).toHaveURL(new RegExp('/personal(\\?.*)?$'));
  for (const [dir, url] of [['back', '/projects'], ['back', '/court'], ['forward', '/projects'], ['forward', '/personal']] as const) {
    if (dir === 'back') await page.goBack(); else await page.goForward();
    await expect.poll(() => new URL(page.url()).pathname).toBe(url);
    expect(['walkIn', 'reveal', 'frontDoor']).not.toContain(await stateName(page));
    await expect(page.locator('h1').first()).toBeVisible();
  }
});

test('FR-8: back and forward in motion mode never land on a walk-in', async ({ page }) => {
  await page.goto('/court?mode=motion');
  // M3-N: the court nav (desktop row, phone menu) is the way out.
  // On a phone the six rooms sit behind the Rooms button at the top.
  if (await page.locator('.jumbo-btn').isVisible()) await page.locator('.jumbo-btn').click();
  await page.locator('nav.jumbotron a[data-room="work"]').first().click();
  await expect(page).toHaveURL(new RegExp('/work(\\?.*)?$'));
  await page.goBack();
  await expect(page).toHaveURL(new RegExp('/court(\\?.*)?$'));
  expect(await stateName(page)).toBe('court');
  await page.goForward();
  await expect(page).toHaveURL(new RegExp('/work(\\?.*)?$'));
  expect(await stateName(page)).toBe('room');
});

test('FR-9: keyboard reaches back to court, jumbotron and toggle in every place', async ({ page }) => {
  for (const route of ['/court', '/projects', '/work/', '/projects/data']) {
    await page.goto(`${route}?mode=simple`);
    await expect(page.locator('.mode-toggle')).toBeVisible();
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      seen.push(await page.evaluate(() => {
        const a = document.activeElement;
        return `${a?.tagName}|${a?.className}|${(a as HTMLElement)?.textContent?.trim().slice(0, 30)}`;
      }));
    }
    const joined = seen.join('\n');
    expect(joined, route).toMatch(/Skip to content/);
    expect(joined, route).toMatch(/Motion/);
    expect(joined, route).toMatch(/Hall of Fame|Locker Room/);
  }
});
