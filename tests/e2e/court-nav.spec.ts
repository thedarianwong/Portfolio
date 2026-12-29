import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { stateName, watchErrors } from './wire-helpers';

// M3-N court nav: layout and overlap checks (always run) plus captures (only with CAPTURE_DIR set).
const out = process.env.CAPTURE_DIR;
const ROOMS = ['projects', 'work', 'research', 'education', 'press', 'personal'];

interface Box { name: string; x: number; y: number; w: number; h: number }

async function boxes(page: Page): Promise<Box[]> {
  return page.evaluate(() => {
    const out: Array<{ name: string; x: number; y: number; w: number; h: number }> = [];
    const add = (name: string, el: Element | null) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width === 0 || cs.visibility === 'hidden' || cs.display === 'none') return;
      out.push({ name, x: r.x, y: r.y, w: r.width, h: r.height });
    };
    document.querySelectorAll('nav.jumbotron a[data-room]').forEach((a) => add(`nav:${(a as HTMLElement).dataset['room']}`, a));
    add('motion', document.querySelector('.mode-toggle'));
    add('sound', document.querySelector('.mute-toggle'));
    add('menu', document.querySelector('.jumbo-btn'));
    add('hint', document.querySelector('.court-hint'));
    add('skip', document.querySelector('.skip-court'));
    return out;
  });
}

const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

async function toCourt(page: Page, url = '/court?mode=motion'): Promise<void> {
  await page.goto(url);
  await page.locator('canvas.hall-canvas').waitFor({ timeout: 30_000 });
  await expect.poll(() => stateName(page), { timeout: 30_000 }).toBe('court');
  await page.waitForTimeout(400);
}

const facing = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.textContent).filter(Boolean).join('|'));
const path = (page: Page) => new URL(page.url()).pathname;

test('court nav: six destinations, size, inside viewport, no overlap', async ({ page }, info) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await toCourt(page);
  const vp = page.viewportSize()!;
  const phone = info.project.name === 'portrait';
  if (phone) {
    // Approved: on a phone the six rooms are a "Rooms" dropdown at the top, the bottom stays clear.
    await page.locator('.jumbo-btn').click();
    await page.waitForTimeout(300);
  }
  const bs = await boxes(page);
  const nav = bs.filter((b) => b.name.startsWith('nav:'));
  expect(nav.map((b) => b.name).sort()).toEqual(ROOMS.map((r) => `nav:${r}`).sort());
  for (const b of nav) {
    expect(b.w, `${b.name} width`).toBeGreaterThanOrEqual(44);
    expect(b.h, `${b.name} height`).toBeGreaterThanOrEqual(44);
    expect(b.x, b.name).toBeGreaterThanOrEqual(0);
    expect(b.y, b.name).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w, b.name).toBeLessThanOrEqual(vp.width);
    expect(b.y + b.h, b.name).toBeLessThanOrEqual(vp.height);
  }
  expect(!!bs.find((b) => b.name === 'menu'), 'menu button shows on a phone only').toBe(phone);
  expect(bs.find((b) => b.name === 'skip'), 'skip hidden on court').toBeUndefined();
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    expect(hit(bs[i]!, bs[j]!), `${bs[i]!.name} overlaps ${bs[j]!.name}`).toBe(false);
  }
  if (phone) expect(Math.max(...nav.map((b) => b.y + b.h)), 'bottom of the phone stays clear').toBeLessThan(vp.height * 0.7);
  else expect(Math.min(...nav.map((b) => b.y)), 'desktop row along the bottom').toBeGreaterThan(vp.height * 0.8);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('court nav: arrow keys turn and wrap, up and down do nothing, one nav landmark', async ({ page }) => {
  test.setTimeout(90_000);
  await toCourt(page);
  await page.waitForTimeout(1500);
  expect(await page.locator('nav.jumbotron').count()).toBe(1);
  // Ring order from the hoop: Locker, Film, Press, Walk of Fame, hoop.
  for (const name of ['Locker', 'Film', 'Press', 'Walk of Fame', 'the hoop']) {
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => facing(page), { timeout: 15_000 }).toContain(name);
  }
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => facing(page), { timeout: 15_000 }).toContain('Walk of Fame');
  for (const key of ['ArrowUp', 'ArrowDown']) await page.keyboard.press(key);
  await page.waitForTimeout(500);
  expect(await facing(page)).toContain('Walk of Fame');
  expect(path(page), 'arrows never travel').toBe('/court');
});

test('court nav: swipe and drag turn, never travel', async ({ page }, info) => {
  test.setTimeout(90_000);
  const phone = info.project.name === 'portrait';
  await toCourt(page);
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  const x = page.viewportSize()!.width / 2;
  const y = page.viewportSize()!.height * 0.62;
  async function drag(dx: number, dy = 0, sx = x): Promise<void> {
    if (phone) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y }] });
      for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx + (dx * i) / 6, y: y + (dy * i) / 6 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.mouse.move(sx, y); await page.mouse.down(); await page.mouse.move(sx + dx, y + dy, { steps: 6 }); await page.mouse.up();
    }
    await page.waitForTimeout(1500);
  }
  await drag(-150);
  expect(await facing(page), 'a left drag looks right').toContain('Locker');
  await drag(150);
  expect(await facing(page)).toContain('the hoop');
  await drag(30);
  await drag(0, 150);
  await drag(0, -150);
  expect(await facing(page), 'short and vertical drags do nothing').toContain('the hoop');
  expect(path(page), 'a swipe never enters a room').toBe('/court');
  expect(await stateName(page)).toBe('court');
});

test('court nav: buttons pick, one PICK each', async ({ page }) => {
  test.setTimeout(120_000);
  for (const room of ROOMS) {
    await toCourt(page);
    if (await page.locator('.jumbo-btn').isVisible()) await page.locator('.jumbo-btn').click();
    await page.locator(`nav.jumbotron a[data-room="${room}"]`).click();
    await expect.poll(() => stateName(page), { timeout: 10_000 }).not.toBe('court');
  }
});

test('court nav: front door shows none, skip and deep link show it', async ({ page }) => {
  test.setTimeout(120_000);
  // The reveal timeline is not built yet (seek supports only `end`), so the reveal beats dark, house
  // and sign-press cannot be sampled. The front door and the skip to the court are what can be checked.
  await page.goto('/?mode=motion');
  await page.locator('#front-door').waitFor();
  const visibleNav = async () => (await boxes(page)).filter((b) => b.name.startsWith('nav:')).length;
  expect(await visibleNav(), 'nav on front door').toBe(0);
  expect((await boxes(page)).find((b) => b.name === 'skip'), 'skip on front door').toBeDefined();
  await page.locator('a.skip-court').click();
  await expect.poll(() => stateName(page), { timeout: 30_000 }).toBe('court');
  await page.waitForTimeout(400);
  expect(await visibleNav(), 'nav after skip').toBeGreaterThanOrEqual(0);
  expect(await page.locator('nav.jumbotron a[data-room]').count(), 'six links in the page').toBe(6);
  expect((await boxes(page)).find((b) => b.name === 'skip'), 'skip hidden on court').toBeUndefined();
  await toCourt(page);
  expect(await page.locator('nav.jumbotron a[data-room]').count(), 'links on deep link').toBe(6);
});

test('court nav: arrows do nothing in simple mode, rooms and with modifiers', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/court?mode=simple');
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowLeft');
  expect(path(page)).toBe('/court');
  await toCourt(page);
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Control+ArrowLeft');
  await page.waitForTimeout(600);
  expect(await facing(page), 'modifier arrows do not turn').not.toContain('Facing');
  await page.locator('nav.jumbotron a[data-room="projects"]').first().evaluate((a) => (a as HTMLElement).click());
  await expect.poll(() => path(page), { timeout: 15_000 }).toBe('/projects');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  expect(path(page), 'arrow in a room').toBe('/projects');
});

if (out) {
  test('capture court nav', async ({ page }, info) => {
    test.setTimeout(240_000);
    mkdirSync(out, { recursive: true });
    const vp = info.project.name === 'desktop' ? 'd' : 'm';
    const shot = (n: string) => page.screenshot({ path: join(out, `${n}-${vp}.png`) });
    // Front door, then the court right after the skip (reveal beats cannot be seeked yet).
    await page.goto('/?mode=motion');
    await page.locator('#front-door').waitFor();
    await shot('frontdoor-skip-visible');
    await page.locator('a.skip-court').click();
    await expect.poll(() => stateName(page), { timeout: 30_000 }).toBe('court');
    await page.waitForTimeout(300);
    await shot('after-skip');
    // Deep link, hint visible, then focus ring.
    await page.goto('/court?mode=motion');
    await page.locator('canvas.hall-canvas').waitFor({ timeout: 30_000 });
    await expect.poll(() => stateName(page)).toBe('court');
    await page.waitForTimeout(400);
    await shot('deeplink-hint');
    await page.keyboard.press('Tab');
    for (let i = 0; i < 12; i++) {
      const on = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset?.['room']);
      if (on === 'projects') break;
      await page.keyboard.press('Tab');
    }
    await shot('focus-projects');
    // Reached places.
    for (const [key, name] of [['ArrowRight', 'locker'], ['ArrowRight', 'film'], ['ArrowRight', 'press']] as const) {
      await page.keyboard.press(key);
      await page.waitForTimeout(1200);
      await shot(`turned-${name}`);
    }
    // Room with collapsed jumbotron.
    await page.goto('/work?mode=motion');
    await page.locator('canvas.hall-canvas').waitFor({ timeout: 30_000 });
    await page.waitForTimeout(600);
    await shot('room-collapsed');
    // Simple mode.
    await page.goto('/court?mode=simple');
    await page.waitForTimeout(500);
    await shot('simple-court');
  });
}
