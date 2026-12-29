import { test, expect, type Page } from '@playwright/test';
import { ALL_ROUTES, watchErrors } from './wire-helpers';
import { FRONTDOOR_BEATS } from '../../src/paths/frontdoor';
import { REVEAL_BEATS } from '../../src/paths/reveal';

// M3 wire step 2 (docs/PROGRESS.md "M3-W2 spec"): the intro plays after the make, any input skips it,
// the door stays opaque until a court frame is up. The shot is taken with the shoot control (the
// keyboard/click a11y path, power 0.65, retried on a miss); the swipe itself is covered by wire1-door.
// Software-GL headless Chromium: timings are approximate, so skips are placed from the page clock.

const URL_MOTION = '/?mode=motion&quality=low';
const doorState = (page: Page): Promise<string> => page.evaluate(() => window.__hall!.state().name);

/** Waits for the court to be loaded and warmed behind the door (the hold would otherwise stretch). */
async function sceneReady(page: Page): Promise<void> {
  await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
  await page.waitForTimeout(2500);
}

async function makeByClick(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    await page.locator('.door-shoot').click();
    for (let j = 0; j < 45; j++) {
      if ((await doorState(page)) !== 'frontDoor') return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error('no make in 12 shots');
}

type Kind = 'pointer' | 'key' | 'wheel';

/** In the page: shoot until the reveal starts, then fire one input `offsetMs` after that. */
async function makeThenSkip(page: Page, offsetMs: number, kind: Kind): Promise<number> {
  return page.evaluate(
    async ({ offsetMs, kind }) => {
      const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
      const btn = document.querySelector<HTMLButtonElement>('.door-shoot')!;
      let t0 = 0;
      for (let i = 0; i < 12 && t0 === 0; i++) {
        btn.click();
        const until = performance.now() + 4500;
        while (performance.now() < until) {
          if (window.__hall!.state().name !== 'frontDoor') {
            t0 = performance.now();
            break;
          }
          await sleep(8);
        }
      }
      if (t0 === 0) throw new Error('no make');
      await sleep(Math.max(0, offsetMs - (performance.now() - t0)));
      const at = performance.now() - t0;
      if (kind === 'pointer') window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
      else if (kind === 'key') window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }));
      else window.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 40 }));
      return at;
    },
    { offsetMs, kind },
  );
}

/** `courtWithinMs`: how soon the state must be court (a skip: about 1 s; the natural end comes at about 4.6 s). */
async function expectCourtEnd(page: Page, courtWithinMs = 8000): Promise<void> {
  await expect.poll(() => doorState(page), { timeout: courtWithinMs }).toBe('court');
  await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 8000 });
  expect(new URL(page.url()).pathname).toBe('/court');
  await expect(page.locator('canvas.hall-canvas')).toHaveCount(1);
}

test.describe('the intro after the make', () => {
  test('a real make plays the whole intro and ends on the court (URL /court)', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await page.goto(URL_MOTION);
    await sceneReady(page);
    await makeByClick(page);
    const t0 = Date.now();
    const seen = new Set<string>();
    // The door stays up through the reveal, then the court takes over.
    let doorGoneAt = 0;
    while (Date.now() - t0 < 9000) {
      seen.add(await doorState(page));
      if ((await page.locator('#front-door').count()) === 0 && doorGoneAt === 0) doorGoneAt = Date.now() - t0;
      if ((await doorState(page)) === 'court') break;
      await page.waitForTimeout(60);
    }
    const total = Date.now() - t0;
    console.log(`intro wall time ${total} ms, door gone at ${doorGoneAt} ms, states ${[...seen].join(',')}`);
    expect(seen.has('reveal')).toBe(true);
    // Not a skip: the timelines run about 4.6 s in full.
    expect(total).toBeGreaterThan(3500);
    expect(total).toBeLessThan(9000);
    await expectCourtEnd(page);
    expect(errors).toEqual([]);
  });

  // Beat times in the intro: front-door beats from the make, then the reveal after the 1.58 s follow-through.
  const BEATS: Array<[string, number]> = [
    ...Object.entries(FRONTDOOR_BEATS).filter(([n]) => n !== 'end').map(([n, t]) => [`frontdoor:${n}`, t * 1000 + 40] as [string, number]),
    ...Object.entries(REVEAL_BEATS).filter(([n]) => n !== 'end').map(([n, t]) => [`reveal:${n}`, (FRONTDOOR_BEATS.end + t) * 1000 + 40] as [string, number]),
  ];
  for (const [beat, ms] of BEATS) {
    for (const kind of ['pointer', 'key', 'wheel'] as Kind[]) {
      test(`skip by ${kind} at ${beat} (${Math.round(ms)} ms${4580 - ms < 1200 ? ', weak: the intro ends by itself within 1.2 s' : ''}) lands on the court end frame`, async ({ page }) => {
        test.setTimeout(60_000);
        const errors = watchErrors(page);
        await page.goto(URL_MOTION);
        await sceneReady(page);
        const at = await makeThenSkip(page, ms, kind);
        // The intro ends by itself about 4.6 s after the make. Where that is under 1.2 s away, a pass
        // does not prove the skip works: the title says so (weak) and the report counts these.
        const weak = 4580 - at < 1200;
        console.log(`${beat} ${kind}: input at ${Math.round(at)} ms after the make, natural end in ${Math.round(4580 - at)} ms${weak ? ' WEAK' : ''}`);
        await expectCourtEnd(page, 1000);
        expect(errors).toEqual([]);
      });
    }
  }

  test('real pointer, key and wheel (Playwright input) mid-intro all land on the court', async ({ browser }, info) => {
    test.setTimeout(120_000);
    for (const kind of ['mouse', 'key', 'wheel'] as const) {
      const ctx = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
      const p = await ctx.newPage();
      await p.goto(URL_MOTION);
      await sceneReady(p);
      await makeByClick(p);
      await p.waitForTimeout(1900);
      if (kind === 'mouse') await p.mouse.click(200, 300);
      else if (kind === 'key') await p.keyboard.press('x');
      else await p.mouse.wheel(0, 50);
      await expectCourtEnd(p, 1000);
      await ctx.close();
    }
  });

  test('the skip link at the door lands on the court with no door canvas', async ({ page }) => {
    await page.goto(URL_MOTION);
    await sceneReady(page);
    await page.getByRole('link', { name: /Skip to the court/ }).click();
    await expectCourtEnd(page);
  });

  test('skip during the hold with the court chunk delayed: door stays opaque, never empty, then removed', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    // A slow network: the 3D chunk arrives 9 s late.
    await page.route('**/assets/scene-*.js', async (route) => {
      await new Promise((r) => setTimeout(r, 9000));
      await route.continue();
    });
    await page.goto(URL_MOTION);
    await page.locator('#front-door').waitFor();
    await page.locator('.door-shoot').waitFor();
    await page.waitForTimeout(500);
    await makeByClick(page);
    await page.waitForTimeout(2200); // inside the hold: the scene is still downloading
    expect(await page.locator('canvas.hall-canvas').count()).toBe(0); // the court chunk has not arrived
    const r = await page.evaluate(() => window.__hall!.state().name);
    expect(r).toBe('reveal');
    await page.keyboard.press('x'); // skip
    const samples = await page.evaluate(async () => {
      const out: Array<{ t: number; has: boolean; opacity: string; lit: number; state: string}> = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 16000) {
        const c = document.querySelector<HTMLCanvasElement>('#front-door');
        let lit = -1;
        if (c !== null) {
          const ctx = c.getContext('2d');
          if (ctx !== null) {
            const d = ctx.getImageData(0, 0, c.width, c.height, { colorSpace: 'srgb' }).data;
            let n = 0;
            for (let i = 0; i < d.length; i += 4 * 97) if ((d[i]! + d[i + 1]! + d[i + 2]!) > 12 && d[i + 3]! > 200) n++;
            lit = n;
          }
        }
        out.push({
          t: Math.round(performance.now() - t0),
          has: c !== null,
          opacity: c === null ? '' : getComputedStyle(c).opacity,
          lit,
          state: window.__hall!.state().name,
        });
        if (c === null && window.__hall!.state().name === 'court') break;
        await new Promise((res) => setTimeout(res, 100));
      }
      return out;
    });
    const withDoor = samples.filter((s) => s.has);
    console.log(`hold-skip: ${samples.length} samples, door present in ${withDoor.length}, last door sample t=${withDoor.at(-1)?.t}, min opacity ${Math.min(...withDoor.map((s) => Number(s.opacity)))}, min lit ${Math.min(...withDoor.map((s) => s.lit))}`);
    expect(withDoor.length).toBeGreaterThan(10); // the door was held, not dropped at the skip
    for (const s of withDoor) {
      expect(Number(s.opacity), `opacity at ${s.t} ms`).toBe(1);
      expect(s.lit, `door pixels at ${s.t} ms`).toBeGreaterThan(0);
    }
    expect(samples.at(-1)!.has).toBe(false);
    await expectCourtEnd(page);
    expect(errors).toEqual([]);
  });

  test('scene chunk blocked: simple mode with the note, no stuck door', async ({ page }) => {
    await page.route('**/assets/scene-*.js', (r) => r.abort());
    await page.goto(URL_MOTION);
    await expect.poll(() => page.evaluate(() => window.__hall!.mode()), { timeout: 15_000 }).toBe('simple');
    await expect(page.locator('#front-door')).toHaveCount(0);
    await expect(page.getByText(/can't show the 3D hall/)).toBeVisible();
    expect(await page.locator('canvas').count()).toBe(0);
  });

  test('scene chunk blocked after the make started: still simple mode, no stuck door', async ({ page }) => {
    test.setTimeout(60_000);
    await page.route('**/assets/scene-*.js', async (route) => {
      await new Promise((r) => setTimeout(r, 3500));
      await route.abort();
    });
    await page.goto(URL_MOTION);
    await page.locator('.door-shoot').waitFor();
    await makeByClick(page).catch(() => undefined);
    await expect.poll(() => page.evaluate(() => window.__hall!.mode()), { timeout: 20_000 }).toBe('simple');
    await expect(page.locator('#front-door')).toHaveCount(0);
    await expect(page.getByText(/can't show the 3D hall/)).toBeVisible();
    expect(await doorState(page)).not.toBe('reveal');
  });

  test('paths chunk fails: the make still lands on the court', async ({ page }) => {
    test.setTimeout(60_000);
    await page.route('**/assets/paths-*.js', (r) => r.abort());
    await page.goto(URL_MOTION);
    await sceneReady(page);
    await makeByClick(page);
    await expectCourtEnd(page);
  });

  test('deep links and simple mode never play the intro', async ({ page }) => {
    const exhibit = ALL_ROUTES.find((r) => r.split('/').length === 3)!;
    for (const url of [`/court?mode=motion&quality=low`, `/work?mode=motion&quality=low`, `${exhibit}?mode=motion&quality=low`, '/?mode=simple', '/court?mode=simple']) {
      await page.goto(url);
      const states: string[] = [];
      for (let i = 0; i < 15; i++) {
        states.push(await doorState(page));
        await page.waitForTimeout(100);
      }
      expect(states, url).not.toContain('reveal');
      expect(states, url).not.toContain('frontDoor');
      expect(await page.locator('#front-door').count(), url).toBe(0);
    }
  });

  test('switching to simple mid-intro is clean', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await page.goto(URL_MOTION);
    await sceneReady(page);
    await makeByClick(page);
    await page.waitForTimeout(700);
    await page.locator('.mode-toggle').first().click();
    await expect.poll(() => page.evaluate(() => window.__hall!.mode())).toBe('simple');
    await expect(page.locator('#front-door')).toHaveCount(0);
    await page.waitForTimeout(5500); // past the point where the intro would have ended
    expect(await page.evaluate(() => window.__hall!.mode())).toBe('simple');
    expect(await doorState(page)).toBe('court');
    await expect(page.locator('#front-door')).toHaveCount(0);
    await expect(page.locator('main#simple')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('back to / after the played intro stays on the court', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(URL_MOTION);
    await sceneReady(page);
    await makeByClick(page);
    await expectCourtEnd(page);
    if (await page.locator('.jumbo-btn').isVisible()) await page.locator('.jumbo-btn').click();
    await page.getByRole('link', { name: /Locker Room/ }).first().click();
    await expect(page).toHaveURL(/\/work(\?.*)?$/);
    for (let i = 0; i < 6 && new URL(page.url()).pathname !== '/'; i++) {
      await page.goBack();
      await page.waitForTimeout(250);
    }
    expect(new URL(page.url()).pathname).toBe('/');
    expect(await doorState(page)).toBe('court');
    expect(await page.locator('#front-door').count()).toBe(0);
  });

  test('court nav is hidden at dark, house and sign-press, visible at end; never with the skip link (M3-N check 7)', async ({ page }, info) => {
    test.setTimeout(60_000);
    const phone = info.project.name === 'portrait';
    await page.goto(URL_MOTION);
    await sceneReady(page);
    // Desktop: a row of six links. Phone: one Rooms button (.jumbo-btn) that opens the six links.
    const visible = (): Promise<{ links: number; button: boolean; skip: boolean }> =>
      page.evaluate(() => {
        const vis = (el: Element | null): boolean => {
          if (el === null) return false;
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 && r.width > 0 && r.height > 0;
        };
        return {
          links: [...document.querySelectorAll('nav.jumbotron a[data-room]')].filter(vis).length,
          button: vis(document.querySelector('.jumbo-btn')),
          skip: vis(document.querySelector('.skip-court')),
        };
      });
    const before = await visible();
    expect(before.links, 'links at the door').toBe(0);
    expect(before.button, 'Rooms button at the door').toBe(false);
    const seen: string[] = [];
    for (const label of ['dark', 'house', 'sign-press']) {
      await page.evaluate((l) => window.__hall!.seek(l, 'reveal'), label);
      await page.waitForTimeout(400);
      const v = await visible();
      seen.push(`${label}: links=${v.links} button=${v.button} skip=${v.skip}`);
      expect(v.links, `links at ${label}`).toBe(0);
      expect(v.button, `Rooms button at ${label}`).toBe(false);
      expect((v.links > 0 || v.button) && v.skip, 'nav and skip link together').toBe(false);
    }
    console.log(seen.join(' | '));
    await page.evaluate(() => window.__hall!.seek('end'));
    await page.waitForTimeout(600);
    const end = await visible();
    expect(end.skip, 'skip link at end').toBe(false);
    if (phone) {
      expect(end.button, 'Rooms button at end').toBe(true);
      expect(end.links, 'links stay behind the button until it is tapped').toBe(0);
      await page.locator('.jumbo-btn').tap();
      await page.waitForTimeout(500);
      expect((await visible()).links, 'all six links after tapping Rooms').toBe(6);
    } else {
      expect(end.links, 'links at end').toBe(6);
    }
  });

  test('CLS stays <= 0.1 through the make, the intro and the court', async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as Array<{ value: number; hadRecentInput: boolean }>) {
          if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(URL_MOTION);
    await sceneReady(page);
    await makeByClick(page);
    await expectCourtEnd(page);
    await page.waitForTimeout(500);
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    console.log(`CLS ${cls}`);
    expect(cls).toBeLessThanOrEqual(0.1);
  });
});
