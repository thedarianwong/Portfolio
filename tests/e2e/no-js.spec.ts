import { test, expect } from '@playwright/test';
import { EXHIBITS } from '../../src/data/exhibits';
import { STATUSES, ROOM_IDS, CATEGORIES } from '../../src/data/schema';

test.use({ javaScriptEnabled: false });

const PLACE_ROUTES = [
  '/',
  '/court',
  ...ROOM_IDS.map((r) => `/${r}`),
  ...CATEGORIES.map((c) => `/projects/${c}`),
];
const EXHIBIT_ROUTES = EXHIBITS.map((e) => `/${e.room}/${e.id}`);

test('route count is 27', () => {
  expect(PLACE_ROUTES.length + EXHIBIT_ROUTES.length).toBe(27);
});

for (const route of [...PLACE_ROUTES, ...EXHIBIT_ROUTES]) {
  test(`no-js ${route}`, async ({ page }) => {
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    const main = page.locator('main');
    await expect(main).toHaveCount(1);
    expect((await main.innerText()).trim().length).toBeGreaterThan(0);

    const chips = await page.locator('.chip').allInnerTexts();
    for (const c of chips) expect(STATUSES as readonly string[]).toContain(c.trim());

    const ex = EXHIBITS.find((e) => `/${e.room}/${e.id}` === route);
    if (!ex) return;
    await expect(page.locator('h1')).toHaveText(ex.title);
    const text = await main.innerText();
    expect(text).toContain(ex.year);
    if (ex.status) {
      await expect(page.locator('.chip')).toHaveCount(1);
      await expect(page.locator('.chip')).toHaveText(ex.status);
    } else {
      await expect(page.locator('.chip')).toHaveCount(0);
    }
    if (ex.role) expect(text).toContain(ex.role);
    if (ex.org) expect(text).toContain(ex.org);
    expect(text).toContain(ex.oneLine);
    await expect(page.getByRole('heading', { level: 2, name: 'Story' })).toHaveCount(1);
    for (const id of ex.seeAlso) {
      const other = EXHIBITS.find((e) => e.id === id)!;
      await expect(main.locator(`a[href="/${other.room}/${other.id}"]`)).toHaveText(other.title);
    }
  });
}
