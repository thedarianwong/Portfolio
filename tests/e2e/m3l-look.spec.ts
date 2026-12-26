import { test, expect, type Page } from '@playwright/test';
import { watchErrors } from './wire-helpers';

// M3-L (docs/specs/m3-l-court-look.md) checks that need a real browser:
//   check 4   no shader compile or program link after the warm-up, through the intro and at the court
//   check 3   the /court deep link matches the reveal end
//   checks 7, 16   two captures of the same label match (grain seed and haze held when seeking)
//   check 6   (and 16) stillness under prefers-reduced-motion
//   check 12  0 console errors and 0 deprecation warnings on the intro
// Software GL headless Chromium (the default project browser), so timings are loose and only structure is asserted.

const state = (p: Page): Promise<string> => p.evaluate(() => window.__hall!.state().name);

/** Counts shader pipeline creations (WebGPU) and program links (WebGL 2) in the page. */
async function countCompiles(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __compiles: number };
    w.__compiles = 0;
    const gpu = (globalThis as unknown as { GPUDevice?: { prototype: Record<string, unknown> } }).GPUDevice;
    if (gpu) {
      for (const name of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
        const orig = gpu.prototype[name] as (...a: unknown[]) => unknown;
        if (typeof orig === 'function') gpu.prototype[name] = function (this: unknown, ...a: unknown[]) { w.__compiles++; return orig.apply(this, a); };
      }
    }
    const gl = WebGL2RenderingContext.prototype;
    const link = gl.linkProgram;
    gl.linkProgram = function (this: WebGL2RenderingContext, p: WebGLProgram) { w.__compiles++; return link.call(this, p); };
  });
}
const compiles = (p: Page): Promise<number> => p.evaluate(() => (window as unknown as { __compiles: number }).__compiles);

async function makeShot(page: Page): Promise<void> {
  for (let i = 0; i < 14; i++) {
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('.door-shoot')?.click());
    for (let j = 0; j < 45; j++) {
      if ((await state(page)) !== 'frontDoor') return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error('no make in 14 shots');
}

/** Mean absolute channel difference (0..255) between two PNG buffers, decoded in a blank page. */
async function meanDiff(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(async ([x, y]) => {
    const load = (b64: string) => new Promise<ImageData>((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        res(g.getImageData(0, 0, c.width, c.height));
      };
      img.onerror = () => rej(new Error('decode'));
      img.src = `data:image/png;base64,${b64}`;
    });
    const [ia, ib] = await Promise.all([load(x!), load(y!)]);
    if (ia.width !== ib.width || ia.height !== ib.height) return 255;
    let sum = 0;
    for (let i = 0; i < ia.data.length; i += 4) sum += Math.abs(ia.data[i]! - ib.data[i]!) + Math.abs(ia.data[i + 1]! - ib.data[i + 1]!) + Math.abs(ia.data[i + 2]! - ib.data[i + 2]!);
    return sum / (ia.width * ia.height * 3);
  }, [a.toString('base64'), b.toString('base64')] as const);
}


/** In a blank page: mean |p(x) - p(x+1)| over each row (grain texture), and the share of near-black pixels in the lower half. */
async function pixelStats(page: Page, png: Buffer): Promise<{ rowDiff: number; darkLower: number }> {
  return page.evaluate(async (b64) => {
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('decode')); img.src = `data:image/png;base64,${b64}`; });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0, n = 0, dark = 0, lower = 0;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width - 1; x++) {
        const i = (y * c.width + x) * 4;
        const j = i + 4;
        sum += Math.abs(d[i]! - d[j]!) + Math.abs(d[i + 1]! - d[j + 1]!) + Math.abs(d[i + 2]! - d[j + 2]!);
        n += 3;
        if (y >= c.height / 2) { lower++; if (d[i]! + d[i + 1]! + d[i + 2]! < 24) dark++; }
      }
    }
    return { rowDiff: sum / n, darkLower: dark / lower };
  }, png.toString('base64'));
}

/** The page clock shifted by one hour: the render clock (lookTime) starts large, as on a tab left open. */
async function shiftClock(page: Page, ms: number): Promise<void> {
  await page.addInitScript((shift) => {
    const real = performance.now.bind(performance);
    performance.now = () => real() + shift;
  }, ms);
}

async function enterCourt(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.locator('.door-shoot').waitFor();
  await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 60_000 });
}

test.describe('M3-L court look', () => {
  test.beforeEach(async ({ page }, info) => {
    void page;
    test.skip(info.project.name !== 'desktop', 'structure checks run once, on the desktop project');
  });

  for (const backend of ['', '&forceWebGL=1'] as const) {
    for (const tier of ['high', 'low'] as const) {
      test(`check 4: no more shader compiles than feat/portfolio after the warm-up, through the intro and 3 s at the court (${tier}${backend ? ', WebGL' : ''})`, async ({ page }) => {
        test.setTimeout(150_000);
        const errors = watchErrors(page);
        await countCompiles(page);
        await enterCourt(page, `/?mode=motion&quality=${tier}${backend}`);
        // Wait for the warm-up to finish: the count has to hold still for 3 s.
        let last = -1;
        let still = 0;
        for (let i = 0; i < 120 && still < 6; i++) {
          await page.waitForTimeout(500);
          const n = await compiles(page);
          still = n === last ? still + 1 : 0;
          last = n;
        }
        expect(still, 'the warm-up never settled').toBeGreaterThanOrEqual(6);
        const warm = await compiles(page);
        expect(warm, 'the warm-up compiled something').toBeGreaterThan(0);
        // feat/portfolio (fa928e4) already creates 9 (high) or 1 (low) more pipelines after the warm-up, at the first
        // frame the court is unpaused, in both backends. Check 4 asks that the look adds none, so the cap is that baseline.
        const allowed = tier === 'high' ? 9 : 1;
        await makeShot(page);
        for (let j = 0; j < 150 && (await state(page)) !== 'court'; j++) await page.waitForTimeout(100);
        expect(await state(page)).toBe('court');
        await page.waitForTimeout(3000);
        expect(await compiles(page) - warm, `pipelines created after the warm-up (${warm} before); feat/portfolio creates ${allowed}`).toBeLessThanOrEqual(allowed);
        expect(errors.filter((e) => !/favicon|404/.test(e)), 'console errors').toEqual([]);
      });
    }
  }

  test('check 3: the /court deep link matches the reveal end frame', async ({ page, browser }) => {
    test.setTimeout(120_000);
    const a = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await enterCourt(a, '/?mode=motion&quality=high');
    await a.waitForTimeout(4000);
    await a.evaluate(() => window.__hall!.seek('dark', 'reveal'));
    await a.evaluate(() => window.__hall!.seek('end'));
    await a.waitForTimeout(1500);
    const reveal = await a.screenshot();
    await a.close();
    await page.goto('/court?mode=motion&quality=high');
    await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 60_000 });
    await page.waitForTimeout(5000);
    const deep = await page.screenshot();
    // Haze drifts at most 10% and the deep link keeps running, and the grain is white noise that changes per frame while it runs (mean diff about 4 of 255 at the high tier), so allow 6.
    expect(await meanDiff(page, reveal, deep), 'mean abs diff, deep link vs reveal end (0..255)').toBeLessThan(6);
  });

  // Spec checks 7 and 16: when seeking or paused the grain seed and haze are fixed, so two captures of a label match.
  for (const tier of ['low', 'medium', 'high'] as const) {
    for (const label of ['sign-press', 'end'] as const) {
      test(`checks 7 and 16: two captures of ${label} match (${tier})`, async ({ page }) => {
        test.setTimeout(120_000);
        await enterCourt(page, `/?mode=motion&quality=${tier}`);
        await page.waitForTimeout(4000);
        await page.evaluate((l) => window.__hall!.seek(l === 'end' ? 'dark' : l, 'reveal'), label);
        if (label === 'end') await page.evaluate(() => window.__hall!.seek('end'));
        await page.waitForTimeout(800);
        const one = await page.screenshot();
        await page.waitForTimeout(1700);
        const two = await page.screenshot();
        expect(await meanDiff(page, one, two), 'mean abs diff between two captures (0..255)').toBeLessThan(0.5);
      });
    }
  }


  for (const backend of ['', '&forceWebGL=1'] as const) {
    test(`grain keeps its texture on a page that has run for an hour (high${backend ? ', WebGL' : ''})`, async ({ page, browser }) => {
      test.setTimeout(150_000);
      const fresh = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await fresh.goto(`/court?mode=motion&quality=high${backend}`);
      await fresh.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 60_000 });
      await fresh.waitForTimeout(5000);
      const a = await pixelStats(fresh, await fresh.screenshot());
      await fresh.close();
      await shiftClock(page, 3_600_000);
      await page.goto(`/court?mode=motion&quality=high${backend}`);
      await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 60_000 });
      await page.waitForTimeout(5000);
      const b = await pixelStats(page, await page.screenshot());
      // An old-formula seed loses precision at a large clock: the noise freezes into stripes and the neighbour difference moves.
      expect(Math.abs(b.rowDiff - a.rowDiff) / a.rowDiff, `neighbour difference ${b.rowDiff.toFixed(3)} (clock +1 h) vs ${a.rowDiff.toFixed(3)} (fresh)`).toBeLessThan(0.15);
    });
  }

  for (const backend of ['', '&forceWebGL=1'] as const) {
    test(`the door never lifts on a partly drawn court: /court, back to /, shoot at once, same draws as a fresh page (high${backend ? ', WebGL' : ''})`, async ({ browser }) => {
      test.setTimeout(240_000);
      // Draws per rendered frame (WebGPU passes and WebGL 2 draws) for the first frames after the door starts to lift.
      // The same camera is on screen in both flows, so a court that is only partly drawn (the warm-up slices draw 6 objects
      // at a time) shows fewer draws than a fresh page whose warm-up has finished.
      const flow = async (viaCourt: boolean): Promise<number[]> => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
        await page.addInitScript(() => {
          const w = window as unknown as { __draws: number; __frames: Array<[number, number]>; __lift: number; __live: boolean };
          w.__draws = 0; w.__frames = []; w.__lift = -1; w.__live = false;
          const gpu = (globalThis as unknown as { GPURenderPassEncoder?: { prototype: Record<string, unknown> } }).GPURenderPassEncoder;
          if (gpu) for (const n of ['draw', 'drawIndexed']) { const o = gpu.prototype[n] as (...a: unknown[]) => unknown; gpu.prototype[n] = function (this: unknown, ...a: unknown[]) { w.__draws++; return o.apply(this, a); }; }
          const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
          for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = gl[n]!; gl[n] = function (this: unknown, ...a: unknown[]) { w.__draws++; return o.apply(this, a); }; }
          const tick = (now: number): void => {
            const d = document.querySelector('#front-door');
            if (w.__live && w.__lift < 0 && (!d || Number(getComputedStyle(d).opacity) < 1)) w.__lift = now;
            if (w.__live && w.__lift >= 0 && w.__draws > 0) w.__frames.push([now, w.__draws]);
            w.__draws = 0;
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
        if (viaCourt) {
          await page.goto(`/court?mode=motion&quality=high${backend}`);
          await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 60_000 });
          await page.waitForTimeout(3000);
          await page.evaluate(() => {
            window.history.pushState({}, '', '/');
            window.dispatchEvent(new PopStateEvent('popstate'));
          });
          await page.locator('.door-shoot').waitFor({ timeout: 30_000 });
        } else {
          await page.goto(`/?mode=motion&quality=high${backend}`);
          await page.locator('.door-shoot').waitFor({ timeout: 30_000 });
          await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 60_000 });
          await page.waitForTimeout(8000); // the warm-up has finished
        }
        await page.evaluate(() => { (window as unknown as { __live: boolean }).__live = true; });
        await makeShot(page);
        for (let j = 0; j < 150 && (await state(page)) !== 'court'; j++) await page.waitForTimeout(100);
        const frames = await page.evaluate(() => (window as unknown as { __frames: Array<[number, number]> }).__frames);
        await page.close();
        return frames.slice(0, 6).map((f) => f[1]);
      };
      const fresh = await flow(false);
      const back = await flow(true);
      expect(fresh.length, 'frames after the lift (fresh)').toBeGreaterThanOrEqual(3);
      expect(back.length, 'frames after the lift (back to /)').toBeGreaterThanOrEqual(3);
      const med = (v: number[]): number => [...v].sort((x, y) => x - y)[Math.floor(v.length / 2)]!;
      expect(med(back), `draws in the first frames after the lift: back-to-/ ${JSON.stringify(back)} vs fresh ${JSON.stringify(fresh)}`).toBeGreaterThanOrEqual(med(fresh) * 0.9);
    });
  }

  test('reduced motion: the court is still (grain static, haze and crowd sway stopped)', async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/court?mode=motion&quality=high');
    const mode = await page.evaluate(() => window.__hall!.mode());
    test.skip(mode !== 'motion', 'reduced motion starts in simple mode here: there is no canvas to hold still');
    await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 60_000 });
    await page.waitForTimeout(5000);
    const one = await page.screenshot();
    await page.waitForTimeout(2500);
    const two = await page.screenshot();
    expect(await meanDiff(page, one, two), 'mean abs diff 2.5 s apart (0..255)').toBeLessThan(0.5);
  });
});
