import { test, expect, type Page } from '@playwright/test';

// M3 wire step 2, spec v2: Motion and Sound pressed during the reveal, a skip during the shader
// warm-up on the hardware GPU, a wheel skip followed by a tap on the court nav.

const MOTION = '/?mode=motion&quality=low';
const state = (page: Page): Promise<string> => page.evaluate(() => window.__hall!.state().name);

async function sceneReady(page: Page): Promise<void> {
  await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
  await page.waitForTimeout(2500);
}
async function make(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    await page.locator('.door-shoot').click();
    for (let j = 0; j < 45; j++) {
      if ((await state(page)) !== 'frontDoor') return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error('no make in 12 shots');
}
async function midReveal(page: Page, url = MOTION): Promise<void> {
  await page.goto(url);
  await sceneReady(page);
  await make(page);
  await page.waitForTimeout(1900);
  expect(await state(page)).toBe('reveal');
}
/** A real press on an element's centre: touch on portrait, mouse on desktop. */
async function pressOn(page: Page, selector: string, portrait: boolean): Promise<void> {
  const box = await page.locator(selector).first().boundingBox();
  expect(box, selector).not.toBeNull();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  if (portrait) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}
test.describe('Motion, Sound and Skip pressed during the reveal', () => {
  test('Motion: skips to the court within 1 s and switches to simple mode', async ({ page }, info) => {
    test.setTimeout(90_000);
    await midReveal(page);
    await pressOn(page, '.mode-toggle', info.project.name === 'portrait');
    await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
    expect(await page.evaluate(() => window.__hall!.mode())).toBe('simple');
    expect(await page.locator('.mode-toggle').first().getAttribute('aria-pressed')).toBe('false');
    await expect(page.locator('#front-door')).toHaveCount(0);
  });

  test('Sound: skips to the court within 1 s and flips the sound state', async ({ page }, info) => {
    test.setTimeout(90_000);
    await midReveal(page);
    const before = await page.locator('.mute-toggle').first().getAttribute('aria-pressed');
    await pressOn(page, '.mute-toggle', info.project.name === 'portrait');
    await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
    const after = await page.locator('.mute-toggle').first().getAttribute('aria-pressed');
    expect(after, 'the press changed the sound state').not.toBe(before);
    expect(await page.evaluate(() => window.__hall!.mode())).toBe('motion');
  });

  test('Skip link: skips to the court within 1 s', async ({ page }, info) => {
    test.setTimeout(90_000);
    await midReveal(page);
    await pressOn(page, '.skip-court', info.project.name === 'portrait');
    await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
    expect(new URL(page.url()).pathname).toBe('/court');
  });
});

test('a wheel skip followed by a tap on a nav button: the tap works', async ({ page, browser }, info) => {
  test.setTimeout(90_000);
  const portrait = info.project.name === 'portrait';
  const ctx = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
  const ref = await ctx.newPage();
  await ref.goto('/court?mode=motion&quality=low');
  await ref.locator('nav.jumbotron a[data-room="work"]').first().waitFor({ state: 'attached' });
  await ref.waitForTimeout(1500);
  // On a phone the six rooms are behind the Rooms button: that button is the spot to tap, then the link.
  const box = (await (portrait ? ref.locator('.jumbo-btn') : ref.locator('nav.jumbotron a[data-room="work"]').first()).boundingBox())!;
  await ctx.close();
  await midReveal(page);
  await page.mouse.wheel(0, 60);
  await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
  await page.waitForTimeout(400);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (portrait) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  if (portrait) await page.locator('nav.jumbotron a[data-room="work"]').first().click(); // the tap opened the Rooms menu
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 3000 }).toBe('/work');
});

