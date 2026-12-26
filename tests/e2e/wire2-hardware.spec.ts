import { test, expect, type Page, type Browser, type TestInfo } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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
    const frames: Array<{ door: number; opacity: number; rgb: [number, number, number] | null; t: number; state: string }> = [];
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
      const doorEl = document.querySelector<HTMLElement>('#front-door');
      frames.push({ door: document.querySelectorAll('#front-door').length, opacity: doorEl === null ? -1 : Number(getComputedStyle(doorEl).opacity), rgb, t: performance.now(), state: window.__hall?.state().name ?? '' });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
const held = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { __held: number }).__held);
const release = (page: Page): Promise<void> => page.evaluate(() => (window as unknown as { __release: () => void }).__release());
interface Frame { door: number; opacity: number; rgb: Rgb | null; t: number; state: string }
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

/**
 * Mean colour of what is on screen, by screenshot with the HTML hidden (the door stays, the court nav
 * does not). A paused room cannot be read by drawImage once its frame has expired, so rooms are compared
 * by screenshot; the court renders every frame and can be read per frame.
 */
const shotDir = join(process.cwd(), 'artifacts/playwright/round5');
mkdirSync(shotDir, { recursive: true });
async function stageMean(page: Page, tag: string): Promise<Rgb> {
  await page.addStyleTag({ content: 'body > *:not(#hall-stage):not(#front-door){visibility:hidden !important}' });
  const f = join(shotDir, `${tag}.png`);
  writeFileSync(f, await page.screenshot());
  const r = spawnSync('magick', [f, '-resize', '1x1!', '-format', '%[fx:255*r],%[fx:255*g],%[fx:255*b]', 'info:'], { encoding: 'utf8' });
  const v = `${r.stdout}`.split(',').map(Number);
  if (v.length !== 3 || v.some(Number.isNaN)) throw new Error(`magick: ${r.stderr}`);
  return [v[0]!, v[1]!, v[2]!];
}

/** Reference colours: 'court' and 'dark' by frame (drawImage), 'courtShot' and 'work' by screenshot. */
async function reference(browser: Browser, info: TestInfo, how: 'court' | 'courtShot' | 'work' | 'dark'): Promise<Rgb> {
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
    await p.goto(`${how === 'work' ? '/work' : '/court'}?mode=motion&quality=high`);
    await p.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await p.waitForTimeout(4000);
  }
  await p.waitForTimeout(500);
  let rgb: Rgb;
  if (how === 'work' || how === 'courtShot') rgb = await stageMean(p, `ref-${how}`);
  else rgb = (await frames(p)).filter((x) => x.rgb !== null).at(-1)!.rgb!;
  await ctx.close();
  console.log(`reference ${how}: ${rgb.map((x) => x.toFixed(1)).join(',')}`);
  // A black reference would make every comparison meaningless: fail here, clearly.
  expect(rgb[0] + rgb[1] + rgb[2], `the ${how} reference is black: the reference page did not draw`).toBeGreaterThan(how === 'dark' ? 1 : 10);
  return rgb;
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
    const courtShot = await reference(browser, info, 'courtShot');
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
    console.log(`first door-less frame rgb ${first!.rgb!.map((x) => x.toFixed(1)).join(',')} court ${courtRef.map((x) => x.toFixed(1)).join(',')} dist ${toCourt.toFixed(1)}`);
    expect(first!.rgb![0] + first!.rgb![1] + first!.rgb![2], 'not an empty canvas').toBeGreaterThan(20);
    expect(toCourt, 'the first door-less frame is the court').toBeLessThan(25);
    // By screenshot too (the per-frame read cannot tell a lit court from a stale frame): the door-less page is the court.
    expect(dist(await stageMean(page, 'skip-after'), courtShot), 'the door-less screenshot is the /court deep link').toBeLessThan(8);
    expect(errors).toEqual([]);
  });

  for (const how of ['skip', 'make'] as const) {
    test(`locker room drawn, Back to /, then ${how} while the compile is held: the locker room never shows`, async ({ page, browser }, info) => {
      test.skip(info.project.name !== 'desktop', 'hardware GPU run: desktop viewport only');
      test.setTimeout(240_000);
      const courtShot = await reference(browser, info, 'courtShot');
      const workShot = await reference(browser, info, 'work');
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
      // Steady state without the door: what is on screen is the court, never the locker room (under the
      // court nav too). Screenshots, because a paused room cannot be read per frame.
      for (let i = 0; i < 4; i++) {
        const m = await stageMean(page, `${how}-after-${i}`);
        expect(dist(m, courtShot), `door-less screenshot ${i} is the court`).toBeLessThan(dist(m, workShot));
        await page.waitForTimeout(150);
      }
      // The first door-less frame (per-frame read: the court renders every frame) is not an empty canvas.
      const sum = (c: Rgb): number => c[0] + c[1] + c[2];
      expect(sum(bare[0]!.rgb!), 'the first door-less frame is not black').toBeGreaterThan(1);
      // The crossfade: frames where the door is still in the page but faded (opacity below 1) show the
      // canvas through it. After a make they must show the dark court, not an empty or black canvas.
      if (how === 'make') {
        const fading = all.filter((f) => f.door === 1 && f.opacity >= 0 && f.opacity < 1 && f.rgb !== null);
        expect(fading.length, 'the crossfade was sampled (door opacity below 1)').toBeGreaterThan(5);
        const dimmest = Math.min(...fading.map((f) => sum(f.rgb!)));
        console.log(`make: crossfade frames ${fading.length}, opacity ${Math.max(...fading.map((f) => f.opacity)).toFixed(2)} to ${Math.min(...fading.map((f) => f.opacity)).toFixed(2)}, dimmest canvas sum ${dimmest.toFixed(1)}, dark ref sum ${sum(darkRef).toFixed(1)}`);
        expect(dimmest, 'a crossfade frame showed an empty canvas under the fading door').toBeGreaterThan(1);
        for (const f of fading) expect(dist(f.rgb!, darkRef), 'a crossfade frame is not the court').toBeLessThan(60);
      }
      const end = await state(page);
      expect(end, 'ends on the court').toBe('court');
      // After a make the door stays in the page through the reveal and leaves at the court state: the intro
      // played out when the court state comes long after the release.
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
