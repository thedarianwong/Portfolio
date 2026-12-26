import { test, expect, type Page } from '@playwright/test';

// M3-F addition: the AudioContext is created only when sound is on. With sound off (the default) none is
// created on load, on the first press, on a shot or in the intro. Turning Sound on creates and starts it
// and later sounds play; turning it off silences it; on again works. Sounds are counted by wrapping the
// browser's AudioContext and AudioScheduledSourceNode.start (no app change).

const SCENE = '**/assets/scene-*.js';

async function spyAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __ac: { created: number; resumes: number; states: string[] }; __starts: number; __gains: number[] };
    w.__ac = { created: 0, resumes: 0, states: [] };
    w.__starts = 0;
    const Original = window.AudioContext;
    class Spy extends Original {
      constructor(...a: ConstructorParameters<typeof AudioContext>) {
        super(...a);
        w.__ac.created++;
        const resume = this.resume.bind(this);
        this.resume = () => {
          w.__ac.resumes++;
          return resume();
        };
        (w as unknown as { __ctx: AudioContext }).__ctx = this;
      }
    }
    window.AudioContext = Spy as unknown as typeof AudioContext;
    // Each source type defines its own start(), so wrap them all.
    for (const proto of [OscillatorNode.prototype, AudioBufferSourceNode.prototype, ConstantSourceNode.prototype] as Array<{ start: (...a: number[]) => void }>) {
      const start = proto.start;
      proto.start = function (this: unknown, ...a: number[]) {
        w.__starts++;
        return start.apply(this, a);
      };
    }
  });
}
const created = (p: Page): Promise<number> => p.evaluate(() => (window as unknown as { __ac: { created: number } }).__ac.created);
const starts = (p: Page): Promise<number> => p.evaluate(() => (window as unknown as { __starts: number }).__starts);
const ctxState = (p: Page): Promise<string> => p.evaluate(() => (window as unknown as { __ctx?: AudioContext }).__ctx?.state ?? 'none');
const soundOn = (p: Page): Promise<string | null> => p.locator('.mute-toggle').first().getAttribute('aria-pressed');
const state = (p: Page): Promise<string> => p.evaluate(() => window.__hall!.state().name);

async function shoot(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => document.querySelector<HTMLButtonElement>('.door-shoot')!.click());
    for (let j = 0; j < 45; j++) {
      if ((await state(page)) !== 'frontDoor') return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error('no make in 12 shots');
}
/** One shot that is taken (made or missed); resolves once the flight started. */
async function oneShot(page: Page): Promise<void> {
  await page.evaluate(() => document.querySelector<HTMLButtonElement>('.door-shoot')!.click());
  await page.waitForTimeout(400);
}

test.describe('sound off by default: no AudioContext is created', () => {
  test('not on load, not on the first press, not on a shot, not through the whole intro', async ({ page }) => {
    test.setTimeout(90_000);
    await spyAudio(page);
    await page.goto('/?mode=motion&quality=low');
    await page.locator('.door-shoot').waitFor();
    expect(await soundOn(page), 'sound starts off').toBe('false');
    await page.waitForTimeout(1500);
    expect(await created(page), 'on load').toBe(0);
    await page.mouse.click(300, 300); // a first press on the page
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    expect(await created(page), 'after a first press and a key').toBe(0);
    await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await page.waitForTimeout(2500);
    // Shoot until the make: every shot (made or missed) plays through with sound off, then the intro.
    await shoot(page);
    expect(await created(page), 'after the shots').toBe(0);
    await page.waitForTimeout(1500);
    for (let i = 0; i < 150 && (await state(page)) !== 'court'; i++) await page.waitForTimeout(100);
    expect(await state(page)).toBe('court');
    expect(await created(page), 'through the intro to the court').toBe(0);
    expect(await starts(page), 'no sound source started').toBe(0);
  });
});

test.describe('Sound on creates and starts the context; off silences; on again works', () => {
  test('before the first shot: on creates and starts it and the shot plays', async ({ page }) => {
    test.setTimeout(90_000);
    await spyAudio(page);
    await page.goto('/?mode=motion&quality=low');
    await page.locator('.door-shoot').waitFor();
    await page.locator('.mute-toggle').first().click();
    expect(await soundOn(page)).toBe('true');
    await expect.poll(() => created(page)).toBe(1);
    await expect.poll(() => ctxState(page), { timeout: 5000 }).toBe('running');
    await oneShot(page);
    await expect.poll(() => starts(page), { timeout: 3000, message: 'the shot makes a sound with Sound on' }).toBeGreaterThan(0);
    expect(await created(page)).toBe(1);
  });

  test('before the first shot: on then off is silent, one context at most', async ({ page }) => {
    test.setTimeout(90_000);
    await spyAudio(page);
    await page.goto('/?mode=motion&quality=low');
    await page.locator('.door-shoot').waitFor();
    await page.locator('.mute-toggle').first().click();
    await expect.poll(() => created(page)).toBe(1);
    await page.locator('.mute-toggle').first().click();
    expect(await soundOn(page)).toBe('false');
    await page.waitForTimeout(500);
    await oneShot(page);
    await page.waitForTimeout(1500);
    expect(await starts(page), 'no sound while off').toBe(0);
    expect(await created(page), 'no second context').toBe(1);
  });

  test('before the first shot: on, off, on again plays the shot', async ({ page }) => {
    test.setTimeout(90_000);
    await spyAudio(page);
    await page.goto('/?mode=motion&quality=low');
    await page.locator('.door-shoot').waitFor();
    for (let i = 0; i < 3; i++) await page.locator('.mute-toggle').first().click();
    expect(await soundOn(page)).toBe('true');
    await expect.poll(() => ctxState(page), { timeout: 5000 }).toBe('running');
    await page.waitForTimeout(600);
    await oneShot(page);
    await expect.poll(() => starts(page), { timeout: 3000, message: 'sound plays again after on-off-on' }).toBeGreaterThan(0);
    expect(await created(page)).toBe(1);
  });

  test('during the intro', async ({ page }) => {
    test.setTimeout(90_000);
    await spyAudio(page);
    await page.goto('/?mode=motion&quality=low');
    await page.locator('canvas.hall-canvas').waitFor({ state: 'attached', timeout: 30_000 });
    await page.waitForTimeout(2500);
    await shoot(page);
    await page.waitForTimeout(1500);
    expect(await state(page)).toBe('reveal');
    expect(await created(page)).toBe(0);
    await page.locator('.mute-toggle').first().click(); // also skips the reveal (one press, one meaning)
    expect(await soundOn(page)).toBe('true');
    await expect.poll(() => created(page)).toBe(1);
    await expect.poll(() => ctxState(page), { timeout: 5000 }).toBe('running');
    await page.locator('.mute-toggle').first().click();
    expect(await soundOn(page)).toBe('false');
    await page.locator('.mute-toggle').first().click();
    expect(await soundOn(page)).toBe('true');
    await expect.poll(() => ctxState(page), { timeout: 5000 }).toBe('running');
    expect(await created(page), 'toggling does not recreate the context').toBe(1);
  });

  test('in a room', async ({ page }) => {
    test.setTimeout(60_000);
    const held: Array<{ abort: () => Promise<void> }> = [];
    await page.route(SCENE, (route) => void held.push(route));
    try {
      await spyAudio(page);
      await page.goto('/work?mode=motion&quality=low');
      await page.locator('.mute-toggle').first().waitFor();
      await page.mouse.click(600, 400);
      expect(await created(page), 'a press in a room with sound off').toBe(0);
      await page.locator('.mute-toggle').first().click();
      await expect.poll(() => created(page)).toBe(1);
      await expect.poll(() => ctxState(page), { timeout: 5000 }).toBe('running');
      await page.locator('.mute-toggle').first().click();
      expect(await soundOn(page)).toBe('false');
      await page.locator('.mute-toggle').first().click();
      await expect.poll(() => ctxState(page), { timeout: 5000 }).toBe('running');
      expect(await created(page)).toBe(1);
    } finally {
      for (const r of held.splice(0)) await r.abort().catch(() => undefined);
    }
  });
});
