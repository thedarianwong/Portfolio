import { test, expect, type Page, type Route } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { ALL_ROUTES } from './wire-helpers';
import { makePointer, planSwipe, recordPointer, playSwipe, seeded, settle, doorState } from './door-helpers';

// M3 wire step 1 (docs/specs/m3-a-shot.md): the front door on `/` in motion mode.

const dir = join(process.cwd(), process.env.HALL_OUT_DIR ?? 'dist-e2e');
const BUDGET = 200 * 1024;

/** The chunks needed before the door is playable: the entry, the front-door chunk, and static imports. */
function doorChunks(): string[] {
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  const files = new Set<string>();
  for (const m of html.matchAll(/<script[^>]*type="module"[^>]*src="\/?([^"]+)"/g)) files.add(m[1]!);
  for (const m of html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="\/?([^"]+)"/g)) files.add(m[1]!);
  const entry = [...files][0]!;
  const text = readFileSync(join(dir, entry), 'utf8');
  const shot = /import\(\s*[`"']\.\/(shot-[\w-]+\.js)[`"']\s*\)/.exec(text);
  expect(shot, 'entry dynamically imports the shot chunk').not.toBeNull();
  files.add(`assets/${shot![1]}`);
  // Follow static imports (import x from"./a.js", import"./a.js") so a shared chunk is counted too.
  const queue = [...files];
  while (queue.length > 0) {
    const f = queue.pop()!;
    const src = readFileSync(join(dir, f), 'utf8');
    for (const m of src.matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([\w.-]+\.js)["']/g)) {
      const rel = `assets/${m[1]}`;
      if (!files.has(rel)) {
        files.add(rel);
        queue.push(rel);
      }
    }
  }
  return [...files];
}

test('code split: entry + front-door chunk + preloads gz <= 200 KB, no WebGPURenderer, scene not eager', () => {
  const files = doorChunks();
  let gz = 0;
  const sizes: string[] = [];
  for (const f of files) {
    expect(existsSync(join(dir, f)), f).toBe(true);
    const buf = readFileSync(join(dir, f));
    const g = gzipSync(buf).length;
    gz += g;
    sizes.push(`${f}=${g}`);
    const text = buf.toString('utf8');
    expect(text, f).not.toContain('WebGPURenderer');
    expect(f, 'the 3D scene must not be needed for the door').not.toMatch(/scene-/);
  }
  console.log(`door-ready gz bytes: ${gz} (${sizes.join(', ')})`);
  expect(files.some((f) => /shot-/.test(f))).toBe(true);
  expect(gz).toBeLessThanOrEqual(BUDGET);
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  expect(html).not.toMatch(/modulepreload[^>]*scene-/);
});

async function makeShot(page: Page, touch: boolean, seed: number): Promise<number> {
  await recordPointer(page);
  const ptr = await makePointer(page, touch);
  const rng = seeded(seed);
  const vp = page.viewportSize()!;
  let tries = 0;
  for (let i = 0; i < 12; i++) {
    const before = (await page.locator('.door-live').textContent()) ?? '';
    const played = await playSwipe(page, ptr, planSwipe(rng, vp.width, vp.height));
    const r = await settle(page, before, played, tries);
    if (r.result !== 'none') tries++;
    if (r.made) return tries;
  }
  throw new Error('no make in 12 swipes');
}

// The door's scene chunk is held back: software GL would slow every pointer event in headless Chromium.
// Held requests are kept so a test can release them, and afterEach aborts what is left (pass or fail),
// so no request stays pending to hang the page's teardown.
const SCENE = '**/assets/scene-*.js';
const heldRoutes = new WeakMap<Page, Route[]>();
async function holdScene(page: Page): Promise<void> {
  const pending: Route[] = [];
  heldRoutes.set(page, pending);
  await page.route(SCENE, (route) => {
    pending.push(route);
  });
}
/** Lets the held scene chunk through, and every later request for it. */
async function releaseScene(page: Page): Promise<void> {
  const pending = heldRoutes.get(page) ?? [];
  await page.unroute(SCENE);
  for (const route of pending.splice(0)) await route.continue().catch(() => undefined);
}
test.afterEach(async ({ page }) => {
  const pending = heldRoutes.get(page) ?? [];
  for (const route of pending.splice(0)) await route.abort().catch(() => undefined);
  await page.unroute(SCENE).catch(() => undefined);
});

test.describe('front-door canvas lifetime', () => {
  test('motion mode on /: one #front-door canvas; after a make it is gone and the state is court', async ({ page }, info) => {
    test.setTimeout(90_000);
    await holdScene(page);
    await page.goto('/?mode=motion&quality=low');
    await expect(page.locator('#front-door')).toHaveCount(1);
    expect(await doorState(page)).toBe('frontDoor');
    expect(new URL(page.url()).pathname).toBe('/');
    await makeShot(page, info.project.name === 'portrait', 11);
    expect(await doorState(page)).not.toBe('frontDoor');
    // W2 spec item 2: with the court not loaded the door stays up, opaque, never an empty canvas.
    await page.waitForTimeout(2500);
    await expect(page.locator('#front-door')).toHaveCount(1);
    expect(await page.locator('#front-door').evaluate((c) => getComputedStyle(c).opacity)).toBe('1');
    await releaseScene(page);
    await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 30_000 });
    expect(await doorState(page)).toBe('court');
  });

  test('the Skip link removes the canvas too', async ({ page }) => {
    await holdScene(page);
    await page.goto('/?mode=motion&quality=low');
    await expect(page.locator('#front-door')).toHaveCount(1);
    await page.getByRole('link', { name: /Skip to the court/ }).click();
    expect(await doorState(page)).toBe('court');
    // W2 spec item 2: the door stays opaque until the court has drawn a frame.
    await page.waitForTimeout(1500);
    await expect(page.locator('#front-door')).toHaveCount(1);
    expect(await page.locator('#front-door').evaluate((c) => getComputedStyle(c).opacity)).toBe('1');
    await releaseScene(page);
    await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 30_000 });
    expect(await doorState(page)).toBe('court');
  });

  test('simple mode: no front-door canvas, no canvas at all', async ({ page }) => {
    await page.goto('/?mode=simple');
    expect(await page.locator('#front-door').count()).toBe(0);
    expect(await page.locator('canvas').count()).toBe(0);
    expect(await doorState(page)).toBe('court');
  });

  test('reduced motion: starts simple, no front-door canvas', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce', ignoreHTTPSErrors: true, baseURL: test.info().project.use.baseURL });
    const page = await context.newPage();
    await page.goto('/');
    expect(await page.evaluate(() => window.__hall!.mode())).toBe('simple');
    expect(await page.locator('#front-door').count()).toBe(0);
    await context.close();
  });

  test('deep links never mount the front-door canvas', async ({ page }) => {
    await holdScene(page);
    const exhibit = ALL_ROUTES.find((r) => r.split('/').length === 3)!;
    for (const route of ['/court', '/work', '/projects', exhibit]) {
      await page.goto(`${route}?mode=motion&quality=low`);
      expect(await page.locator('#front-door').count(), route).toBe(0);
      expect(await doorState(page)).not.toBe('frontDoor');
    }
  });

  test('switching to simple in-page removes the canvas and Space does nothing', async ({ page }) => {
    await holdScene(page);
    await page.goto('/?mode=motion&quality=low');
    await expect(page.locator('#front-door')).toHaveCount(1);
    await page.locator('.mode-toggle').first().click();
    await expect.poll(() => page.evaluate(() => window.__hall!.mode())).toBe('simple');
    await expect(page.locator('#front-door')).toHaveCount(0);
    const state = await doorState(page);
    const live = await page.locator('.door-live').count() === 0 ? '' : ((await page.locator('.door-live').textContent()) ?? '');
    await page.keyboard.down(' ');
    await page.waitForTimeout(300);
    await page.keyboard.up(' ');
    await page.waitForTimeout(1500);
    expect(await doorState(page)).toBe(state);
    const after = await page.locator('.door-live').count() === 0 ? '' : ((await page.locator('.door-live').textContent()) ?? '');
    expect(after, 'no shot announced').toBe(live);
    expect(await page.locator('#front-door').count()).toBe(0);
  });

  test('front-door chunk fails to load: / ends on the court, no canvas, no dead page', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await holdScene(page);
    await page.route('**/assets/shot-*.js', (r) => r.abort());
    await page.goto('/?mode=motion&quality=low');
    await expect.poll(() => doorState(page)).toBe('court');
    expect(await page.locator('#front-door').count()).toBe(0);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(errors, 'no uncaught page errors').toEqual([]);
  });
});

/** Goes back through history until the address bar is `/` (a popstate onto the door's URL). */
async function backToRoot(page: Page): Promise<void> {
  for (let i = 0; i < 6 && new URL(page.url()).pathname !== '/'; i++) {
    await page.goBack();
    await page.waitForTimeout(250);
  }
  expect(new URL(page.url()).pathname).toBe('/');
}

async function leaveAndReturn(page: Page): Promise<void> {
  // The visible control for this viewport: the court's own nav on desktop (M3-N), Hall menu on a phone.
  const menu = page.getByRole('button', { name: /Hall menu/ });
  if ((await menu.count()) > 0 && (await menu.isVisible())) await menu.click();
  await page.locator('nav.jumbotron a[data-room="work"]').first().click();
  await expect(page).toHaveURL(/\/work(\?.*)?$/);
  await backToRoot(page);
}

test.describe('back to / in motion mode', () => {
  test('after a make: popstate to / stays on the court (state court, URL /, no door)', async ({ page }, info) => {
    test.setTimeout(90_000);
    await holdScene(page);
    await page.goto('/?mode=motion&quality=low');
    await makeShot(page, info.project.name === 'portrait', 21);
    // With the court chunk held the intro waits in `reveal` (W2: the paths hold until the court is up);
    // let the chunk through, then the intro ends on the court.
    expect(await doorState(page)).toBe('reveal');
    await releaseScene(page);
    await expect.poll(() => doorState(page), { timeout: 30_000 }).toBe('court');
    await leaveAndReturn(page);
    expect(await doorState(page)).toBe('court');
    expect(new URL(page.url()).pathname).toBe('/');
    expect(await page.locator('.door-shoot').count()).toBe(0);
    // The held door goes once the court has drawn (W2 spec item 2); then no door at `/`.
    await releaseScene(page);
    await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 30_000 });
  });

  test('after the skip: popstate to / stays on the court (state court, URL /, no door)', async ({ page }) => {
    await holdScene(page);
    await page.goto('/?mode=motion&quality=low');
    await page.getByRole('link', { name: /Skip to the court/ }).click();
    await expect.poll(() => doorState(page)).toBe('court');
    await leaveAndReturn(page);
    expect(await doorState(page)).toBe('court');
    expect(new URL(page.url()).pathname).toBe('/');
    await releaseScene(page);
    await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 30_000 });
  });

  test('before any make: / is the front door', async ({ page }) => {
    await holdScene(page);
    await page.goto('/?mode=motion&quality=low');
    expect(await doorState(page)).toBe('frontDoor');
    // A reload of / is still the door; the visitor has not made a shot yet.
    await page.reload();
    expect(await doorState(page)).toBe('frontDoor');
    await expect(page.locator('#front-door')).toHaveCount(1);
  });

  test('before any make: popstate onto / (from a deep link) is the front door', async ({ page }) => {
    await holdScene(page);
    await page.goto('/?mode=motion&quality=low');
    await page.evaluate(() => {
      history.pushState({}, '', '/work');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(await doorState(page)).toBe('room');
    await page.evaluate(() => {
      history.pushState({}, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(await doorState(page)).toBe('frontDoor');
    await expect(page.locator('#front-door')).toHaveCount(1);
  });
});
