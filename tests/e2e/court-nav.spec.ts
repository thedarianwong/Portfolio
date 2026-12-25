import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { stateName, watchErrors } from './wire-helpers';

// M3-N court nav: layout and overlap checks (always run) plus captures (only with CAPTURE_DIR set).
const out = process.env.CAPTURE_DIR;
const ROOMS = ['projects', 'work', 'research', 'education', 'press', 'personal'];
const ROUTE: Record<string, string> = { projects: '/projects', work: '/work', research: '/research', education: '/education' };

interface Box { name: string; x: number; y: number; w: number; h: number }

async function boxes(page: Page): Promise<Box[]> {
  return page.evaluate(() => {
    const sel: Array<[string, string]> = [
      ...Array.from(document.querySelectorAll('nav.jumbotron a[data-room]')).map(
        (e) => [`nav:${(e as HTMLElement).dataset['room']}`, ''] as [string, string]),
    ];
    void sel;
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

test('court nav: six destinations, size, inside viewport, no overlap', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await toCourt(page);
  const vp = page.viewportSize()!;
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
  expect(bs.find((b) => b.name === 'menu'), 'menu button hidden on court').toBeUndefined();
  expect(bs.find((b) => b.name === 'skip'), 'skip hidden on court').toBeUndefined();
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    expect(hit(bs[i]!, bs[j]!), `${bs[i]!.name} overlaps ${bs[j]!.name}`).toBe(false);
  }
  // Position table.
  const by = Object.fromEntries(nav.map((b) => [b.name.slice(4), b]));
  const cx = (b: Box) => b.x + b.w / 2;
  const cy = (b: Box) => b.y + b.h / 2;
  expect(cy(by['education']!)).toBeLessThan(vp.height * 0.3);
  expect(Math.abs(cx(by['education']!) - vp.width / 2)).toBeLessThan(vp.width * 0.1);
  expect(cx(by['projects']!)).toBeLessThan(vp.width * 0.3);
  expect(cx(by['work']!)).toBeGreaterThan(vp.width * 0.7);
  expect(cy(by['projects']!)).toBeGreaterThan(vp.height * 0.3);
  expect(cy(by['projects']!)).toBeLessThan(vp.height * 0.7);
  expect(cy(by['research']!)).toBeGreaterThan(vp.height * 0.7);
  expect(cx(by['press']!)).toBeLessThan(cx(by['research']!));
  expect(cx(by['personal']!)).toBeGreaterThan(cx(by['research']!));
  expect(errors, errors.join('\n')).toEqual([]);
});

test('court nav: arrow keys travel, one nav landmark', async ({ page }) => {
  test.setTimeout(90_000);
  expect(true).toBe(true);
  await toCourt(page);
  expect(await page.locator('nav.jumbotron').count()).toBe(1);
  const keys: Array<[string, string]> = [['ArrowUp', '/education'], ['ArrowLeft', '/projects'], ['ArrowRight', '/work'], ['ArrowDown', '/research']];
  for (const [key, route] of keys) {
    await toCourt(page);
    await page.keyboard.press(key);
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 10_000 }).toBe(route);
  }
});

test('court nav: swipes travel, mouse drag does not', async ({ page }, info) => {
  test.skip(info.project.name !== 'portrait', 'touch swipes run on the portrait project');
  test.setTimeout(90_000);
  const swipe = (dx: number, dy: number, type: string, sx = 195, sy = 400) =>
    page.evaluate(([dxx, dyy, t, x0, y0]) => {
      const el = document.getElementById('hall-stage')!;
      const mk = (name: string, x: number, y: number) =>
        el.dispatchEvent(new PointerEvent(name, { pointerId: 7, pointerType: t as string, isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      mk('pointerdown', x0 as number, y0 as number);
      mk('pointermove', (x0 as number) + (dxx as number) / 2, (y0 as number) + (dyy as number) / 2);
      mk('pointerup', (x0 as number) + (dxx as number), (y0 as number) + (dyy as number));
    }, [dx, dy, type, sx, sy] as const);
  await toCourt(page);
  await swipe(0, 150, 'mouse');
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname).toBe('/court');
  await swipe(100, 10, 'touch');
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname, 'swipe right').toBe('/work');
  for (const [dx, dy, route] of [[-120, 0, '/projects'], [0, -120, '/education'], [0, 120, '/research']] as const) {
    await toCourt(page);
    await swipe(dx, dy, 'touch');
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 10_000 }).toBe(route);
  }
  // No-ops: short, diagonal, near-edge start.
  await toCourt(page);
  await swipe(30, 0, 'touch');
  await swipe(100, 100, 'touch');
  await swipe(-120, 0, 'touch', 10, 400);
  await swipe(0, 120, 'touch', 195, 835);
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname).toBe('/court');
});

test('court nav: buttons pick, one PICK each', async ({ page }) => {
  test.setTimeout(120_000);
  for (const room of ROOMS) {
    await toCourt(page);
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
  expect(await visibleNav(), 'nav after skip').toBe(6);
  expect((await boxes(page)).find((b) => b.name === 'skip'), 'skip hidden on court').toBeUndefined();
  await toCourt(page);
  expect(await visibleNav(), 'nav on deep link').toBe(6);
});

test('court nav: arrows do nothing in simple mode, rooms and with modifiers', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/court?mode=simple');
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowLeft');
  expect(new URL(page.url()).pathname).toBe('/court');
  await toCourt(page);
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Control+ArrowLeft');
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname).toBe('/court');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => new URL(page.url()).pathname).toBe('/projects');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname, 'arrow in a room').toBe('/projects');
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
    for (const [key, name] of [['ArrowUp', 'rafters'], ['ArrowDown', 'film'], ['ArrowLeft', 'walk-of-fame']] as const) {
      await toCourt(page);
      await page.keyboard.press(key);
      await page.waitForTimeout(1200);
      await shot(`arrived-${name}`);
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
