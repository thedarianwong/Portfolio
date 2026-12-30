import { test, expect } from '@playwright/test';
import { EXHIBITS } from '../../src/data/exhibits';
import { STATUSES, STATUS_BY_ROOM, ROOM_IDS, CATEGORIES } from '../../src/data/schema';

test.use({ javaScriptEnabled: false });

const PLACE_ROUTES = [
  '/',
  '/court',
  ...ROOM_IDS.map((r) => `/${r}`),
  ...CATEGORIES.map((c) => `/projects/${c}`),
];
const EXHIBIT_ROUTES = EXHIBITS.map((e) => `/${e.room}/${e.id}`);

test('route count is 37 (26 exhibits since M5-B2)', () => {
  expect(PLACE_ROUTES.length + EXHIBIT_ROUTES.length).toBe(37);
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

// m2-c FR-18 / FR-14 / FR-15: the markup contract on every route, JS off.
for (const route of [...PLACE_ROUTES, ...EXHIBIT_ROUTES]) {
  test(`markup contract ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('h1')).toHaveCount(1);
    const bar = page.locator('#hall-bar');
    const isCourt = route === '/' || route === '/court';
    await expect(bar.locator('a.back-to-court')).toHaveCount(isCourt ? 0 : 1);
    if (!isCourt) await expect(bar.locator('a.back-to-court')).toHaveAttribute('href', '/court');
    const links = bar.locator('nav.jumbotron[aria-label="Hall"] a');
    await expect(links).toHaveCount(6);
    expect(await links.evaluateAll((els) => els.map((e) => e.getAttribute('data-room')))).toEqual([...ROOM_IDS]);
    // Lead decision: no room is current on / and /court; exactly one carries aria-current elsewhere.
    await expect(bar.locator('[aria-current]')).toHaveCount(isCourt ? 0 : 1);
    await expect(bar.locator('.hall-controls')).toHaveCount(1);

    const room = (await page.locator('body').getAttribute('data-room'))!;
    const chips = page.locator('.chip');
    for (let i = 0; i < (await chips.count()); i++) {
      const chip = chips.nth(i);
      const status = (await chip.innerText()).trim();
      expect(await chip.getAttribute('data-status')).toBe(status);
      expect(STATUSES as readonly string[]).toContain(status);
      expect((STATUS_BY_ROOM as Record<string, readonly string[]>)[room] ?? []).toContain(status);
    }

    const ex = EXHIBITS.find((e) => `/${e.room}/${e.id}` === route);
    if (!ex) return;
    const kids = await page.locator('article.exhibit').evaluate((a) =>
      [...a.children].map((c) => c.tagName.toLowerCase() + (c.className ? '.' + c.className : '')),
    );
    // ul.links and section.see-also are emitted only when non-empty (pages.ts); order is still fixed.
    // M5-D section 4: the facts list replaces p.year, p.role and p.org; every exhibit has a year and a status.
    const want = [
      'h1',
      // The words painted on a rafters jersey, e.g. "SFU 26" (docs/specs/m5-b1-the-retirement.md, section 5).
      ...(ex.lettering && ex.number ? ['p.painted'] : []),
      'p.one-line',
      // A fact with no value is left out, and with no facts the list is left out (placeholder interests have none).
      ...(ex.year || ex.status || ex.role || ex.category ? ['dl.facts'] : []),
      ...(Object.values(ex.links).some((v) => v !== undefined) ? ['ul.links'] : []),
      'section.story',
      ...(ex.seeAlso.length > 0 ? ['section.see-also'] : []),
    ];
    expect(kids.slice(0, want.length)).toEqual(want);
    expect(kids.slice(want.length).length).toBeGreaterThan(0);
    for (const href of await page.locator('ul.links a').evaluateAll((els) => els.map((e) => e.getAttribute('href')!))) {
      expect(href).toMatch(/^(https:\/\/|mailto:)/);
    }
  });
}
