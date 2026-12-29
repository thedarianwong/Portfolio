import { test, expect, type Page } from '@playwright/test';
import { watchErrors } from './wire-helpers';

// M3-L (docs/specs/m3-l-court-look.md) checks that need a real browser:
//   check 4   no pipeline created for an on-screen draw while the court is lit and the camera moves
//   check 3   the /court deep link matches the reveal end
//   checks 7, 16   two captures of the same label match (grain seed and haze held when seeking)
//   check 6   (and 16) stillness under prefers-reduced-motion
//   check 12  0 console errors and 0 deprecation warnings on the intro
// Software GL headless Chromium (the default project browser), so timings are loose and only structure is asserted.

const state = (p: Page): Promise<string> => p.evaluate(() => window.__hall!.state().name);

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

  // Check 4 (rewritten for the real guarantee, 2026-12-28): the court no longer promises "no pipeline after the warm-up"
  // (the other rooms are pre-warmed in the background, offscreen and with a still camera, and compileAsync links the
  // rest). What matters is that nothing is created for an ON-SCREEN draw while the court is lit and the camera moves.
  // WebGL: a link made while the default framebuffer is bound, from inside a draw (renderObject), is on-screen.
  // WebGPU: a creation from inside a draw while the open render pass writes to the canvas's own texture.
  for (const backend of ['', '&forceWebGL=1'] as const) {
    for (const tier of ['high', 'low'] as const) {
      test(`check 4: no pipeline is created for an on-screen draw while the court is lit and the camera moves (${tier}${backend ? ', WebGL' : ''})`, async ({ page }) => {
        test.setTimeout(240_000);
        const errors = watchErrors(page);
        await page.addInitScript(() => {
          const w = window as unknown as { __ev: Array<{ phase: string; onscreen: boolean | null; draw: boolean }>; __phase: string; __pass: boolean | null };
          w.__ev = [];
          w.__phase = 'warm';
          w.__pass = null;
          const draw = (): boolean => /renderObject/.test(new Error().stack ?? '');
          const gpu = (globalThis as unknown as { GPUDevice?: { prototype: Record<string, unknown> } }).GPUDevice;
          if (gpu) {
            // Which texture does the open render pass write to? The canvas's own one is on-screen.
            const canvasTex = new WeakSet<object>();
            const viewOf = new WeakMap<object, object>();
            const ctxProto = (globalThis as unknown as { GPUCanvasContext?: { prototype: Record<string, unknown> } }).GPUCanvasContext?.prototype;
            const cur = ctxProto?.['getCurrentTexture'] as (() => object) | undefined;
            if (ctxProto && cur) ctxProto['getCurrentTexture'] = function (this: unknown) { const t = cur.call(this); canvasTex.add(t); return t; };
            const texProto = (globalThis as unknown as { GPUTexture?: { prototype: Record<string, unknown> } }).GPUTexture?.prototype;
            const mk = texProto?.['createView'] as ((...a: unknown[]) => object) | undefined;
            if (texProto && mk) texProto['createView'] = function (this: object, ...a: unknown[]) { const v = mk.apply(this, a); viewOf.set(v, this); return v; };
            const encProto = (globalThis as unknown as { GPUCommandEncoder?: { prototype: Record<string, unknown> } }).GPUCommandEncoder?.prototype;
            const begin = encProto?.['beginRenderPass'] as ((d: { colorAttachments?: Iterable<{ view?: object } | null> }) => unknown) | undefined;
            if (encProto && begin) encProto['beginRenderPass'] = function (this: unknown, d: { colorAttachments?: Iterable<{ view?: object } | null> }) {
              const first = d.colorAttachments ? [...d.colorAttachments][0] : null;
              const view = first?.view;
              w.__pass = view ? canvasTex.has(viewOf.get(view) ?? view) : null;
              return begin.call(this, d);
            };
            for (const name of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
              const orig = gpu.prototype[name] as (...a: unknown[]) => unknown;
              if (typeof orig === 'function') gpu.prototype[name] = function (this: unknown, ...a: unknown[]) { w.__ev.push({ phase: w.__phase, onscreen: w.__pass, draw: draw() }); return orig.apply(this, a); };
            }
          }
          const gl = WebGL2RenderingContext.prototype;
          const link = gl.linkProgram;
          gl.linkProgram = function (this: WebGL2RenderingContext, p: WebGLProgram) {
            w.__ev.push({ phase: w.__phase, onscreen: this.getParameter(this.DRAW_FRAMEBUFFER_BINDING) === null, draw: draw() });
            return link.call(this, p);
          };
        });
        const phase = (name: string): Promise<void> => page.evaluate((n) => { (window as unknown as { __phase: string }).__phase = n; }, name);
        const events = (): Promise<Array<{ phase: string; onscreen: boolean | null; draw: boolean }>> => page.evaluate(() => (window as unknown as { __ev: Array<{ phase: string; onscreen: boolean | null; draw: boolean }> }).__ev);
        await enterCourt(page, `/?mode=motion&quality=${tier}${backend}`);
        // Wait for the warm-up: the event count holds still for 3 s.
        let last = -1;
        let still = 0;
        for (let i = 0; i < 120 && still < 6; i++) {
          await page.waitForTimeout(500);
          const n = (await events()).length;
          still = n === last ? still + 1 : 0;
          last = n;
        }
        expect(still, 'the warm-up never settled').toBeGreaterThanOrEqual(6);
        expect(last, 'the warm-up compiled something').toBeGreaterThan(0);
        await phase('door');
        await page.waitForTimeout(500);
        // The reveal: the lights come up about 1.9 s after the make; from there on the court is lit.
        await phase('reveal-dark');
        await makeShot(page);
        await page.waitForTimeout(1900);
        await phase('reveal-lit');
        for (let j = 0; j < 150 && (await state(page)) !== 'court'; j++) await page.waitForTimeout(100);
        expect(await state(page)).toBe('court');
        await phase('court-still');
        await page.waitForTimeout(3000);
        // A turn, then a walk-in into the Locker room (desktop: the nav link; the camera moves the whole way).
        await phase('turn');
        await page.getByRole('button', { name: /look right/i }).click();
        await page.waitForTimeout(2200);
        await phase('walk-in');
        await page.evaluate(() => document.querySelector<HTMLAnchorElement>('nav.jumbotron a[data-room="work"]')?.click());
        for (let j = 0; j < 300 && (await state(page)) !== 'room'; j++) await page.waitForTimeout(100);
        expect(await state(page), 'the walk-in reached the room').toBe('room');
        const ev = await events();
        const after = ev.slice(last);
        const tally: Record<string, { all: number; draw: number; onscreen: number }> = {};
        for (const e of after) {
          const t = (tally[e.phase] ??= { all: 0, draw: 0, onscreen: 0 });
          t.all++;
          if (e.draw) t.draw++;
          if (e.draw && e.onscreen === true) t.onscreen++;
        }
        console.log(`check 4 ${tier}${backend}: warm-up ${last}; after the warm-up by phase`, JSON.stringify(tally));
        const moving = ['reveal-lit', 'turn', 'walk-in'];
        for (const p of moving) {
          const t = tally[p] ?? { all: 0, draw: 0, onscreen: 0 };
          expect(t.onscreen, `${p}: pipelines created for an on-screen draw while the court is lit and the camera moves`).toBe(0);
        }
        const onscreen = Object.values(tally).reduce((n, t) => n + t.onscreen, 0);
        expect(onscreen, 'on-screen creations after the warm-up, overall').toBeLessThanOrEqual(1);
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
