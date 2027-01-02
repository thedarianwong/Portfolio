import { test, expect, type Page } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_ROUTES, watchErrors } from './wire-helpers';

// M3 wire step 2, round 2: skips under a slow paths or scene chunk, taps over the court nav during the
// reveal, the court lit the same after a skip as on the deep link, deep links and resize.

const MOTION = '/?mode=motion&quality=low';
const state = (page: Page): Promise<string> => page.evaluate(() => window.__hall!.state().name);
const tmp = join(process.cwd(), 'artifacts/playwright/round2');
mkdirSync(tmp, { recursive: true });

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

/** Fraction of pixels that differ by more than 3% between two PNG buffers (ImageMagick). */
async function diffFraction(a: Buffer, b: Buffer, name: string): Promise<number> {
  const tag = `${name}-${test.info().project.name}`;
  const fa = join(tmp, `${tag}-a.png`);
  const fb = join(tmp, `${tag}-b.png`);
  writeFileSync(fa, a);
  writeFileSync(fb, b);
  // Pixels whose grey difference exceeds 3%, as a fraction of all pixels.
  const r = spawnSync('magick', [fa, fb, '-compose', 'difference', '-composite', '-colorspace', 'Gray', '-threshold', '3%', '-format', '%[fx:mean]', 'info:'], { encoding: 'utf8' });
  const out = `${r.stdout}`.trim();
  if (!/^[\d.e+-]+$/.test(out)) throw new Error(`magick: ${r.stderr}`);
  return Number.parseFloat(out);
}

function meanLuma(png: Buffer, name: string): number {
  const tag = `${name}-${test.info().project.name}`;
  const f = join(tmp, `${tag}.png`);
  writeFileSync(f, png);
  return Number.parseFloat(execFileSync('magick', [f, '-colorspace', 'Gray', '-format', '%[fx:mean]', 'info:']).toString());
}

const HIDE_HINT = '.court-hint{visibility:hidden !important}';
async function shotCourt(page: Page): Promise<Buffer> {
  await page.addStyleTag({ content: HIDE_HINT });
  // The pointer still rests where the shot was swiped, over a door: its hover colour is not the court's light.
  await page.mouse.move(640, 130);
  await page.waitForTimeout(400);
  return page.screenshot();
}

async function press(page: Page, kind: 'key' | 'tap' | 'wheel', portrait: boolean): Promise<void> {
  if (kind === 'key') await page.keyboard.press('x');
  else if (kind === 'wheel') await page.mouse.wheel(0, 60);
  // A tap on a spot with no control: the middle of the stage, below the bar.
  else if (portrait) await page.touchscreen.tap(195, 420);
  else await page.mouse.click(640, 400);
}

test.describe('skip while the paths chunk is slow', () => {
  for (const kind of ['key', 'tap', 'wheel'] as const) {
    test(`${kind}: the court within 1 s, no stuck door, no jump when the chunk arrives`, async ({ page }, info) => {
      test.setTimeout(90_000);
      const errors = watchErrors(page);
      await page.route('**/assets/paths-*.js', async (route) => {
        await new Promise((r) => setTimeout(r, 7000));
        await route.continue();
      });
      await page.goto(MOTION);
      await sceneReady(page);
      await make(page);
      await page.waitForTimeout(800);
      expect(await state(page)).toBe('reveal');
      await press(page, kind, info.project.name === 'portrait');
      await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
      await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 3000 });
      await page.waitForTimeout(1200);
      const before = await shotCourt(page);
      await page.waitForTimeout(9000); // the paths chunk arrives in here
      const after = await shotCourt(page);
      const d = await diffFraction(before, after, `paths-${kind}`);
      console.log(`paths-delayed ${kind}: diff before/after chunk ${(d * 100).toFixed(3)}%`);
      expect(d, 'camera or lights jumped when the paths chunk arrived').toBeLessThan(0.01);
      expect(await state(page)).toBe('court');
      expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
    });
  }
});

test('scene chunk delayed: skip in the hold, go to the locker room, then the court loads: /work camera matches the deep link', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  await page.route('**/assets/scene-*.js', async (route) => {
    await new Promise((r) => setTimeout(r, 8000));
    await route.continue();
  });
  await page.goto(MOTION);
  await page.locator('.door-shoot').waitFor();
  await make(page);
  await page.waitForTimeout(1500);
  await page.keyboard.press('x');
  await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
  if (await page.locator('.jumbo-btn').isVisible()) await page.locator('.jumbo-btn').click(); // phone: Rooms menu
  await page.locator('nav.jumbotron a[data-room="work"]').first().click();
  await expect(page).toHaveURL(/\/work/);
  await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 30_000 });
  // The Locker room is a real walk-in now (8.8 s), not a short pan: wait for it to land.
  await expect.poll(() => state(page), { timeout: 30_000 }).toBe('room');
  await page.waitForTimeout(1500);
  const slow = await page.screenshot();
  const ctx = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
  const deep = await ctx.newPage();
  await deep.goto('/work?mode=motion&quality=low');
  await deep.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
  await deep.waitForTimeout(4000);
  const ref = await deep.screenshot();
  const d = await diffFraction(slow, ref, 'work');
  console.log(`locker room after slow scene vs deep link: diff ${(d * 100).toFixed(3)}%`);
  expect(d).toBeLessThan(0.02);
  await ctx.close();
});

test.describe('input over the court nav during the reveal', () => {
  const ROOMS = ['projects', 'work', 'education', 'research', 'press', 'personal'];
  test('a tap or click at each nav button spot and at Skip stays on /court, no room opened', async ({ page, browser }, info) => {
    test.setTimeout(240_000);
    const portrait = info.project.name === 'portrait';
    // Where the buttons are at `end`: read on the /court deep link, same viewport.
    const ref = await page.context().newPage();
    await ref.goto('/court?mode=motion&quality=low');
    await ref.locator('nav.jumbotron a[data-room]').first().waitFor({ state: 'attached' });
    await ref.waitForTimeout(1500);
    const spots: Array<[string, number, number]> = [];
    if (portrait) {
      // Approved: on a phone the six rooms are behind one Rooms button at the top.
      const box = await ref.locator('.jumbo-btn').boundingBox();
      if (box !== null) spots.push(['rooms-menu', box.x + box.width / 2, box.y + box.height / 2]);
    } else {
      for (const room of ROOMS) {
        const box = await ref.locator(`nav.jumbotron a[data-room="${room}"]`).first().boundingBox();
        if (box !== null && box.width > 0) spots.push([room, box.x + box.width / 2, box.y + box.height / 2]);
      }
    }
    await ref.close();
    expect(spots.length, 'nav buttons found on the court').toBeGreaterThanOrEqual(portrait ? 1 : 4);
    const door = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
    const d = await door.newPage();
    await d.goto(MOTION);
    const skipBox = await d.getByRole('link', { name: /Skip to the court/ }).boundingBox();
    await door.close();
    expect(skipBox).not.toBeNull();
    spots.push(['skip-link', skipBox!.x + skipBox!.width / 2, skipBox!.y + skipBox!.height / 2]);
    for (const [name, x, y] of spots) {
      const ctx = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
      const p = await ctx.newPage();
      await p.goto(MOTION);
      await sceneReady(p);
      await make(p);
      await p.waitForTimeout(1900); // mid-reveal
      expect(await state(p), name).toBe('reveal');
      if (portrait) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
      await p.waitForTimeout(1200);
      expect.soft(await state(p), `${name}: state after the tap`).toBe('court');
      expect.soft(new URL(p.url()).pathname, `${name}: URL after the tap`).toBe('/court');
      await ctx.close();
    }
  });
});

test.describe('the click swallowed after a skip is only the one', () => {
  async function workSpot(browser: import('@playwright/test').Browser, info: import('@playwright/test').TestInfo): Promise<[number, number]> {
    const ctx = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
    const ref = await ctx.newPage();
    await ref.goto('/court?mode=motion&quality=low');
    await ref.locator('nav.jumbotron a[data-room="work"]').first().waitFor({ state: 'attached' });
    await ref.waitForTimeout(1500);
    const phone = await ref.locator('.jumbo-btn').isVisible();
    const box = await (phone ? ref.locator('.jumbo-btn') : ref.locator('nav.jumbotron a[data-room="work"]').first()).boundingBox();
    await ctx.close();
    return [box!.x + box!.width / 2, box!.y + box!.height / 2];
  }
  async function toMidReveal(page: Page): Promise<void> {
    await page.goto(MOTION);
    await sceneReady(page);
    await make(page);
    await page.waitForTimeout(1900);
    expect(await state(page)).toBe('reveal');
  }
  async function tapAt(page: Page, portrait: boolean, x: number, y: number): Promise<void> {
    if (portrait) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  }

  test('a tap that skips, then a second deliberate tap on a nav button opens that room', async ({ page, browser }, info) => {
    test.setTimeout(90_000);
    const portrait = info.project.name === 'portrait';
    const [x, y] = await workSpot(browser, info);
    await toMidReveal(page);
    await tapAt(page, portrait, x, y); // skips; its click is swallowed
    await page.waitForTimeout(500);
    expect(await state(page)).toBe('court');
    expect(new URL(page.url()).pathname).toBe('/court');
    await tapAt(page, portrait, x, y); // a new gesture: must work
    if (portrait) await page.locator('nav.jumbotron a[data-room="work"]').first().click(); // the tap opened the Rooms menu
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 3000 }).toBe('/work');
    expect(['room', 'walkIn']).toContain(await state(page));
  });

  test('after a keyboard skip the first tap on a nav button works', async ({ page, browser }, info) => {
    test.setTimeout(90_000);
    const portrait = info.project.name === 'portrait';
    const [x, y] = await workSpot(browser, info);
    await toMidReveal(page);
    await page.keyboard.press('x');
    await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
    await page.waitForTimeout(400);
    await tapAt(page, portrait, x, y);
    if (portrait) await page.locator('nav.jumbotron a[data-room="work"]').first().click(); // the tap opened the Rooms menu
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 3000 }).toBe('/work');
  });
});

test.describe('the court is fully lit after a skip', () => {
  async function refCourt(browser: import('@playwright/test').Browser, info: import('@playwright/test').TestInfo): Promise<Buffer> {
    const ctx = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
    const p = await ctx.newPage();
    await p.goto('/court?mode=motion&quality=low');
    await p.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await p.waitForTimeout(4000);
    const shot = await shotCourt(p);
    await ctx.close();
    return shot;
  }

  test('skip mid-reveal matches the /court deep link', async ({ page, browser }, info) => {
    test.setTimeout(90_000);
    await page.goto(MOTION);
    await sceneReady(page);
    await make(page);
    await page.waitForTimeout(2200);
    await page.keyboard.press('x');
    await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
    await page.waitForTimeout(1500);
    const skipped = await shotCourt(page);
    const d = await diffFraction(skipped, await refCourt(browser, info), 'skip-lit');
    console.log(`skip mid-reveal vs deep link: diff ${(d * 100).toFixed(3)}%`);
    expect(d).toBeLessThan(0.01);
  });

  test('seek(end) after a held beat matches the /court deep link', async ({ page, browser }, info) => {
    test.setTimeout(90_000);
    await page.goto(MOTION);
    await sceneReady(page);
    await page.evaluate(() => window.__hall!.seek('house', 'reveal'));
    await page.evaluate(() => window.__hall!.seek('end'));
    await page.waitForTimeout(1500);
    const ended = await shotCourt(page);
    const d = await diffFraction(ended, await refCourt(browser, info), 'seek-lit');
    console.log(`seek(end) after a held beat vs deep link: diff ${(d * 100).toFixed(3)}%`);
    expect(d).toBeLessThan(0.01);
  });
});

test.describe('deep links render with the scene paused through init', () => {
  const HIDE_UI = 'body > *:not(#hall-stage){visibility:hidden !important}';
  const exhibit = ALL_ROUTES.find((r) => r.split('/').length === 3)!;
  for (const route of ['/work', '/projects', exhibit]) {
    test(`${route} renders the court canvas (not black)`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(`${route}?mode=motion&quality=low`);
      await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
      await page.waitForTimeout(3500);
      await page.addStyleTag({ content: HIDE_UI });
      const luma = meanLuma(await page.screenshot(), `deep-${route.replace(/\W/g, '_')}`);
      console.log(`${route}: stage mean luma ${luma.toFixed(3)}`);
      expect(luma, `${route} is black`).toBeGreaterThan(0.005);
      expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
    });
  }

  test('resizing with an exhibit open does not go black', async ({ page }, info) => {
    await page.goto(`${exhibit}?mode=motion&quality=low`);
    await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await page.waitForTimeout(3500);
    await page.addStyleTag({ content: HIDE_UI });
    const before = meanLuma(await page.screenshot(), 'exh-before');
    const vp = page.viewportSize()!;
    const portrait = info.project.name === 'portrait';
    await page.setViewportSize(portrait ? { width: 844, height: 390 } : { width: 900, height: 700 });
    await page.waitForTimeout(1500);
    const mid = meanLuma(await page.screenshot(), 'exh-mid');
    await page.setViewportSize(vp);
    await page.waitForTimeout(1500);
    const after = meanLuma(await page.screenshot(), 'exh-after');
    console.log(`exhibit stage luma before ${before.toFixed(3)}, resized ${mid.toFixed(3)}, restored ${after.toFixed(3)}`);
    expect(before).toBeGreaterThan(0.01);
    expect(mid, 'black after resizing').toBeGreaterThan(0.01);
    expect(after, 'black after restoring').toBeGreaterThan(before * 0.5);
  });
});
