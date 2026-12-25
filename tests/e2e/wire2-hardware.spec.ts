import { test, expect, type Page, type Browser, type TestInfo } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { watchErrors } from './wire-helpers';

// M3 wire step 2, spec v2: a skip during the shader warm-up on the hardware GPU (headless Chromium,
// channel `chromium`: ANGLE Metal, WebGPU), quality=high with a real bloom pass.

const state = (page: Page): Promise<string> => page.evaluate(() => window.__hall!.state().name);
const tmp = join(process.cwd(), 'artifacts/playwright/round3');
mkdirSync(tmp, { recursive: true });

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
function diffFraction(a: Buffer, b: Buffer, name: string): number {
  const tag = `${name}-${test.info().project.name}`;
  const fa = join(tmp, `${tag}-a.png`);
  const fb = join(tmp, `${tag}-b.png`);
  writeFileSync(fa, a);
  writeFileSync(fb, b);
  const r = spawnSync('magick', [fa, fb, '-compose', 'difference', '-composite', '-colorspace', 'Gray', '-threshold', '3%', '-format', '%[fx:mean]', 'info:'], { encoding: 'utf8' });
  const out = `${r.stdout}`.trim();
  if (!/^[\d.e+-]+$/.test(out)) throw new Error(`magick: ${r.stderr}`);
  return Number.parseFloat(out);
}

test.use({ channel: 'chromium' });

// Hardware GPU (ANGLE Metal, WebGPU), quality=high: a real bloom pass compiles during warm-up.
test.describe('skip during warm-up on the hardware GPU', () => {
  async function oneRun(browser: Browser, info: TestInfo, offsetMs: number): Promise<{ hit: boolean; errors: string[]; shot: Buffer; samples: number; minOpacity: number; minLit: number }> {
    const ctx = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    // The court chunk arrives late, so the shot is made first and the scene attaches during the hold.
    await page.route('**/assets/scene-*.js', async (route) => {
      await new Promise((r) => setTimeout(r, 3500));
      await route.continue();
    });
    await page.goto('/?mode=motion&quality=high');
    await page.locator('.door-shoot').waitFor();
    await make(page);
    // The canvas attaches when the chunk is in and createScene runs; init and warm-up follow.
    await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await page.waitForTimeout(offsetMs);
    await page.keyboard.press('x');
    const samples = await page.evaluate(async () => {
      const out: Array<{ t: number; has: boolean; opacity: number; lit: number; state: string }> = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 20_000) {
        const c = document.querySelector<HTMLCanvasElement>('#front-door');
        let lit = -1;
        if (c !== null) {
          const g = c.getContext('2d');
          if (g !== null) {
            const d = g.getImageData(0, 0, c.width, c.height).data;
            let n = 0;
            for (let i = 0; i < d.length; i += 4 * 97) if (d[i]! + d[i + 1]! + d[i + 2]! > 12 && d[i + 3]! > 200) n++;
            lit = n;
          }
        }
        out.push({ t: performance.now() - t0, has: c !== null, opacity: c === null ? 0 : Number(getComputedStyle(c).opacity), lit, state: window.__hall!.state().name });
        if (c === null && window.__hall!.state().name === 'court') break;
        await new Promise((r) => setTimeout(r, 30));
      }
      return out;
    });
    const withDoor = samples.filter((s) => s.has);
    // The skip landed before the court was settled (init or warm-up) when the door is still held 100 ms later.
    const hit = withDoor.some((s) => s.t > 100);
    await page.waitForTimeout(2000);
    await page.addStyleTag({ content: '.court-hint{visibility:hidden !important}' });
    const shot = await page.screenshot();
    const res = {
      hit,
      errors: errors.filter((e) => !/404/.test(e)),
      shot,
      samples: withDoor.length,
      minOpacity: Math.min(...withDoor.map((s) => s.opacity)),
      minLit: Math.min(...withDoor.map((s) => s.lit)),
    };
    await ctx.close();
    return res;
  }

  test('the door never lifts over an empty canvas; the court matches the deep link; no errors', async ({ browser }, info) => {
    test.skip(info.project.name !== 'desktop', 'hardware GPU run: desktop viewport only');
    test.setTimeout(240_000);
    const ref = await browser.newContext({ ...info.project.use, ignoreHTTPSErrors: true });
    const rp = await ref.newPage();
    await rp.goto('/court?mode=motion&quality=high');
    await rp.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await rp.waitForTimeout(5000);
    await rp.addStyleTag({ content: '.court-hint{visibility:hidden !important}' });
    const deep = await rp.screenshot();
    await ref.close();
    const renderer = await (async () => {
      const c = await browser.newContext({ ignoreHTTPSErrors: true });
      const p = await c.newPage();
      await p.goto('/?mode=simple');
      const r = await p.evaluate(async () => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const e = gl?.getExtension('WEBGL_debug_renderer_info');
        const a = await navigator.gpu?.requestAdapter();
        return `${e ? gl!.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'} | WebGPU ${a ? `${a.info.vendor} ${a.info.architecture}` : 'none'}`;
      });
      await c.close();
      return r;
    })();
    console.log(`GPU: ${renderer}`);
    expect(renderer, 'hardware GPU, not SwiftShader').not.toMatch(/SwiftShader/i);
    let hits = 0;
    const log: string[] = [];
    for (const offset of [0, 100, 300, 600, 1000]) {
      const r = await oneRun(browser, info, offset);
      log.push(`offset ${offset} ms: warm-up hit=${r.hit}, door samples ${r.samples}, min opacity ${r.minOpacity}, min lit ${r.minLit}`);
      expect(r.errors, `console errors at offset ${offset}`).toEqual([]);
      if (r.samples > 0) {
        expect(r.minOpacity, `door lifted over an empty canvas at offset ${offset}`).toBe(1);
        expect(r.minLit, `empty door canvas at offset ${offset}`).toBeGreaterThan(0);
      }
      expect(diffFraction(r.shot, deep, `warm-${offset}`), `court differs from the deep link at offset ${offset}`).toBeLessThan(0.01);
      if (r.hit) hits++;
    }
    console.log(log.join('\n'));
    test.info().annotations.push({ type: 'warm-up window hits', description: `${hits} of 5 skips landed before the court settled` });
    // The door, deep-link and console checks above ran for every offset. Whether a skip landed inside the
    // window is reported, never assumed: when none did, the test is skipped with that stated.
    test.skip(hits === 0, `no skip landed inside the init/warm-up window (offsets 0 to 1000 ms); the warm-up is too short on this GPU to hit, so no claim is made`);
  });
});
