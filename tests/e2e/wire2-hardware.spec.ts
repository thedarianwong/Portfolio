import { test, expect, type Page, type Browser, type TestInfo } from '@playwright/test';

// M3 wire step 2, spec v2: the door lifts only when the court is on the canvas. Deterministic: on the
// hardware GPU (headless Chromium, channel `chromium`: ANGLE Metal, WebGPU) at quality=high, an init
// script holds every GPUDevice.createRenderPipelineAsync promise (what compileAsync waits on) until the
// test releases them, so the shader warm-up stays "in progress" for as long as the test needs.
// No app change: it wraps a browser API only.

test.use({ channel: 'chromium' });

const URL_HIGH = '/?mode=motion&quality=high';
const state = (page: Page): Promise<string> => page.evaluate(() => window.__hall!.state().name);
type Rgb = [number, number, number];
const dist = (a: Rgb, b: Rgb): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Holds async pipeline creation; window.__release() lets it through. Samples the canvas every frame. */
async function installHold(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => (release = r));
    w['__held'] = 0;
    w['__release'] = () => release();
    const proto = (globalThis as unknown as { GPUDevice?: { prototype: Record<string, (...a: unknown[]) => Promise<unknown>> } }).GPUDevice?.prototype;
    if (proto?.['createRenderPipelineAsync'] !== undefined) {
      const original = proto['createRenderPipelineAsync']!;
      proto['createRenderPipelineAsync'] = function (this: unknown, ...a: unknown[]) {
        (w['__held'] as number)++;
        const p = original.apply(this, a);
        return gate.then(() => p);
      };
    }
    // Every animation frame: is the door in the DOM, and what is on the court canvas (a 64x40 mean colour).
    const frames: Array<{ door: number; rgb: [number, number, number] | null; t: number; state: string }> = [];
    w['__frames'] = frames;
    const probe = document.createElement('canvas');
    probe.width = 64;
    probe.height = 40;
    const g = probe.getContext('2d', { willReadFrequently: true });
    const tick = (): void => {
      const src = document.querySelector<HTMLCanvasElement>('canvas.hall-canvas');
      let rgb: [number, number, number] | null = null;
      if (src !== null && g !== null) {
        try {
          g.drawImage(src, 0, 0, 64, 40);
          const d = g.getImageData(0, 0, 64, 40).data;
          let r = 0;
          let gr = 0;
          let b = 0;
          for (let i = 0; i < d.length; i += 4) {
            r += d[i]!;
            gr += d[i + 1]!;
            b += d[i + 2]!;
          }
          const n = d.length / 4;
          rgb = [r / n, gr / n, b / n];
        } catch {
          rgb = null;
        }
      }
      frames.push({ door: document.querySelectorAll('#front-door').length, rgb, t: performance.now(), state: window.__hall?.state().name ?? '' });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
const held = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { __held: number }).__held);
const release = (page: Page): Promise<void> => page.evaluate(() => (window as unknown as { __release: () => void }).__release());
interface Frame { door: number; rgb: Rgb | null; t: number; state: string }
const frames = (page: Page): Promise<Frame[]> => page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);

async function hasHardwareWebGpu(browser: Browser): Promise<boolean> {
  const c = await browser.newContext({ ignoreHTTPSErrors: true });
  const p = await c.newPage();
  await p.goto('/?mode=simple');
  const ok = await p.evaluate(async () => {
    const a = await navigator.gpu?.requestAdapter();
    return a !== null && a !== undefined && !/swiftshader|software/i.test(`${a.info.vendor} ${a.info.architecture} ${a.info.description}`);
  });
  await c.close();
  return ok;
}

/** Mean canvas colour of a reference page: the court deep link, the work deep link, the dark reveal beat. */
async function reference(browser: Browser, info: TestInfo, how: 'court' | 'work' | 'dark'): Promise<Rgb> {
  const ctx = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  await installHold(p);
  if (how === 'dark') {
    await p.goto(URL_HIGH);
    await p.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await p.waitForTimeout(1500);
    await release(p);
    await p.waitForTimeout(2500);
    await p.evaluate(() => window.__hall!.seek('dark', 'reveal'));
  } else {
    await p.goto(`${how === 'court' ? '/court' : '/work'}?mode=motion&quality=high`);
    await p.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await p.waitForTimeout(4000);
  }
  await p.waitForTimeout(500);
  const f = (await frames(p)).filter((x) => x.rgb !== null);
  await ctx.close();
  return f[f.length - 1]!.rgb!;
}

async function makeShot(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    await page.locator('.door-shoot').click();
    for (let j = 0; j < 45; j++) {
      if ((await state(page)) !== 'frontDoor') return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error('no make in 12 shots');
}

/** Waits until the shader warm-up has begun (the held promises exist), so the hold is really in effect. */
async function untilCompileHeld(page: Page): Promise<void> {
  await expect.poll(() => held(page), { timeout: 30_000, message: 'the warm-up never asked for an async pipeline: the hold did not engage' }).toBeGreaterThan(0);
}

/** For `ms`, exactly one opaque #front-door, never two, never a faded one. */
async function doorHeldFor(page: Page, ms: number): Promise<void> {
  const end = Date.now() + ms;
  let n = 0;
  while (Date.now() < end) {
    const r = await page.evaluate(() => {
      const doors = [...document.querySelectorAll<HTMLCanvasElement>('#front-door')];
      return { count: doors.length, opacity: doors[0] ? Number(getComputedStyle(doors[0]).opacity) : -1 };
    });
    expect(r.count, 'exactly one front door while the compile is held').toBe(1);
    expect(r.opacity, 'the held door is opaque').toBe(1);
    n++;
    await page.waitForTimeout(40);
  }
  expect(n).toBeGreaterThan(10);
}

test.describe('the door lifts only when the court is on the canvas (compile held)', () => {
  test.beforeEach(async ({ browser }) => {
    test.skip(!(await hasHardwareWebGpu(browser)), 'no hardware WebGPU adapter on this machine');
  });

  test('skip while the warm-up is held: the door stays one and opaque, then the first door-less frame is the court', async ({ page, browser }, info) => {
    test.skip(info.project.name !== 'desktop', 'hardware GPU run: desktop viewport only');
    test.setTimeout(180_000);
    const courtRef = await reference(browser, info, 'court');
    const workRef = await reference(browser, info, 'work');
    await installHold(page);
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(URL_HIGH);
    await page.locator('.door-shoot').waitFor();
    await untilCompileHeld(page);
    await page.getByRole('link', { name: /Skip to the court/ }).click();
    await expect.poll(() => state(page), { timeout: 1000 }).toBe('court');
    await doorHeldFor(page, 1200);
    const before = (await frames(page)).length;
    await release(page);
    await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 30_000 });
    await page.waitForTimeout(300);
    const after = (await frames(page)).slice(before - 1);
    const first = after.find((f) => f.door === 0);
    expect(first, 'a frame without the door').toBeDefined();
    expect(first!.rgb, 'canvas readable in the first door-less frame').not.toBeNull();
    const toCourt = dist(first!.rgb!, courtRef);
    const toWork = dist(first!.rgb!, workRef);
    console.log(`first door-less frame rgb ${first!.rgb!.map((x) => x.toFixed(1)).join(',')} court ${courtRef.map((x) => x.toFixed(1)).join(',')} dist ${toCourt.toFixed(1)}`);
    expect(first!.rgb![0] + first!.rgb![1] + first!.rgb![2], 'not an empty canvas').toBeGreaterThan(20);
    expect(toCourt, 'the first door-less frame is the court').toBeLessThan(toWork);
    expect(toCourt).toBeLessThan(25);
    expect(errors).toEqual([]);
  });

  for (const how of ['skip', 'make'] as const) {
    test(`locker room drawn, Back to /, then ${how} while the compile is held: the locker room never shows`, async ({ page, browser }, info) => {
      test.skip(info.project.name !== 'desktop', 'hardware GPU run: desktop viewport only');
      test.setTimeout(240_000);
      const courtRef = await reference(browser, info, 'court');
      const workRef = await reference(browser, info, 'work');
      const darkRef = await reference(browser, info, 'dark');
      await installHold(page);
      const errors: string[] = [];
      page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
      page.on('pageerror', (e) => errors.push(String(e)));
      // The locker room is the first place the scene shows (a /work deep link), so the scene is settled
      // with the locker room on the canvas. Then real history entries take the visitor to `/`, back to
      // /work, and Forward onto `/`: the door mounts and the court warm-up starts, held.
      await page.goto('/work?mode=motion&quality=high');
      await page.reload();
      await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
      await expect.poll(() => state(page), { timeout: 5000 }).toBe('room');
      await page.waitForTimeout(2500); // the locker room draws
      await page.evaluate(() => {
        history.pushState({}, '', '/');
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      await expect.poll(() => state(page), { timeout: 5000 }).toBe('frontDoor');
      await page.goBack(); // real history: /work
      await expect.poll(() => state(page), { timeout: 5000 }).toBe('room');
      await page.waitForTimeout(1500);
      await page.goForward(); // real history: onto `/`
      await expect.poll(() => state(page), { timeout: 5000 }).toBe('frontDoor');
      await page.locator('.door-shoot').waitFor();
      await untilCompileHeld(page);
      expect(new URL(page.url()).pathname).toBe('/');
      if (how === 'skip') await page.getByRole('link', { name: /Skip to the court/ }).click();
      else await makeShot(page);
      await doorHeldFor(page, 1200);
      const mark = (await frames(page)).length;
      await release(page);
      await expect(page.locator('#front-door')).toHaveCount(0, { timeout: 30_000 });
      if (how === 'make') await expect.poll(() => state(page), { timeout: 20_000 }).toBe('court');
      await page.waitForTimeout(800);
      const all = (await frames(page)).slice(mark - 1);
      const bare = all.filter((f) => f.door === 0 && f.rgb !== null);
      expect(bare.length).toBeGreaterThan(5);
      // The locker room must never be what is on screen without the door (under the court nav too).
      const refs: Array<[string, Rgb]> = [['court', courtRef], ['work', workRef], ['dark', darkRef]];
      const nearest = (rgb: Rgb): string => refs.reduce((best, r) => (dist(rgb, r[1]) < dist(rgb, best[1]) ? r : best))[0];
      const names = bare.map((f) => nearest(f.rgb!));
      console.log(`${how}: door-less frames ${bare.length}, nearest refs ${[...new Set(names)].join(',')}, first ${names[0]}`);
      expect(names.includes('work'), 'a door-less frame looked like the locker room').toBe(false);
      expect(names[0], 'the first door-less frame').not.toBe('work');
      const end = await state(page);
      expect(end, 'ends on the court').toBe('court');
      // After a make the intro plays over the court: door-less frames exist in the reveal state, then the court.
      if (how === 'make') {
        const courtAt = all.find((f) => f.state === 'court');
        expect(courtAt, 'the state reached court').toBeDefined();
        expect(all[0]!.state, 'still revealing at the release').toBe('reveal');
        expect(courtAt!.t - all[0]!.t, 'the intro played out (about 4.6 s), it was not skipped').toBeGreaterThan(2500);
      }
      expect(errors).toEqual([]);
    });
  }
});
