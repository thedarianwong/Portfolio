import { test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { flightMs, makePointer, planSwipe, playSwipe, recordPointer, seeded, settle, sleep, HUMAN, type SwipeProfile } from './door-helpers';

// Bot playtest (docs/specs/m3-c-input-audio.md). Off in the default run: BOT=1 npx playwright test bot-playtest
// BOT_N sessions per viewport (default 200), split into chunks of 10 that run in parallel workers.
// Results go to artifacts/m3-bot/data/*.json; aggregate with `npx tsx tests/e2e/bot-aggregate.ts`.
test.skip(!process.env.BOT, 'set BOT=1 to run the bot playtest');

const N = Number(process.env.BOT_N ?? 200);
const CHUNK = 10;
const MAX_SHOTS = 8;
const PROFILE: SwipeProfile = HUMAN;
const out = join(process.cwd(), 'artifacts', 'm3-bot', 'data');

interface Shot { angle: number; power: number; predicted: string; announced: string; assisted: boolean; misses: number }
interface Session { seed: number; shots: Shot[]; cancelled: number; madeOnShot: number | null }

async function openDoor(page: Page): Promise<void> {
  // The 3D chunk is held: software GL would delay every pointer event in headless Chromium.
  // BOT_SCENE=1 lets the scene load (it is paused behind the door) to check pointer timing.
  if (!process.env.BOT_SCENE) await page.route('**/assets/scene-*.js', () => {});
  await page.goto('/?mode=motion&quality=low');
  await page.locator('#front-door').waitFor();
  // BOT_SCENE=settled: also wait for the scene to finish loading, then 2 s, before the first swipe.
  if (process.env.BOT_SCENE === 'settled') {
    await page.locator('canvas.hall-canvas').waitFor({ timeout: 90_000 });
    await sleep(2000);
  }
}

test.describe.configure({ mode: 'parallel' });

for (let c = 0; c < Math.ceil(N / CHUNK); c++) {
  test(`bot swipes chunk ${c}`, async ({ browser, baseURL }, info) => {
    test.setTimeout(600_000);
    const portrait = info.project.name === 'portrait';
    const vp = portrait ? { width: 390, height: 844 } : { width: 1280, height: 800 };
    const sessions: Session[] = [];
    for (let i = c * CHUNK; i < Math.min(N, (c + 1) * CHUNK); i++) {
      const seed = (portrait ? 100_000 : 200_000) + i;
      const context = await browser.newContext({ viewport: vp, hasTouch: portrait, isMobile: portrait, ignoreHTTPSErrors: true, baseURL });
      const page = await context.newPage();
      await openDoor(page);
      await recordPointer(page);
      const ptr = await makePointer(page, portrait);
      const rng = seeded(seed);
      const s: Session = { seed, shots: [], cancelled: 0, madeOnShot: null };
      for (let swipes = 0; swipes < 14 && s.madeOnShot === null && s.shots.length < MAX_SHOTS; swipes++) {
        const before = (await page.locator('.door-live').textContent()) ?? '';
        const misses = s.shots.length;
        const played = await playSwipe(page, ptr, planSwipe(rng, vp.width, vp.height, PROFILE));
        const r = await settle(page, before, played, misses);
        if (r.result === 'none') { s.cancelled++; await sleep(300); continue; }
        const p = flightMs(played.angle, played.power, misses);
        s.shots.push({ angle: played.angle, power: played.power, predicted: p.result, announced: r.result, assisted: p.assisted, misses });
        if (r.made) s.madeOnShot = s.shots.length;
      }
      sessions.push(s);
      await context.close();
    }
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, `${info.project.name}-${String(c).padStart(3, '0')}.json`), JSON.stringify({ viewport: info.project.name, sessions }));
  });
}

// Fixed keyboard-only run: Space holds of fixed lengths (angle 0), and the Enter quick shot.
test('bot keyboard (fixed)', async ({ browser, baseURL }, info) => {
  test.setTimeout(300_000);
  const portrait = info.project.name === 'portrait';
  const vp = portrait ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const holds = [150, 250, 350, 450, 550, 650, 750, 850, 950, 1100, 1300];
  const rows: Array<Record<string, unknown>> = [];
  const run = async (label: string, shoot: (page: Page) => Promise<void>): Promise<void> => {
    const context = await browser.newContext({ viewport: vp, ignoreHTTPSErrors: true, baseURL });
    const page = await context.newPage();
    await openDoor(page);
    const before = (await page.locator('.door-live').textContent()) ?? '';
    await shoot(page);
    const t0 = Date.now();
    let res = 'none';
    while (Date.now() - t0 < 5000) {
      const txt = ((await page.locator('.door-live').textContent()) ?? '').replace(/\u200b/g, '');
      if ((await page.locator('.door-live').textContent()) !== before) { res = txt; break; }
      await sleep(40);
    }
    rows.push({ label, result: res });
    await context.close();
  };
  await run('enter-quick', async (page) => {
    await page.locator('.door-shoot').focus();
    await page.keyboard.press('Enter');
  });
  for (const h of holds) {
    await run(`space-hold-${h}ms`, async (page) => {
      await page.keyboard.down(' ');
      await sleep(h);
      await page.keyboard.up(' ');
    });
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `keyboard-${info.project.name}.json`), JSON.stringify({ rows }));
});
