// Shared by the front-door e2e specs and the bot playtest: a seeded RNG, a human-like swipe played
// through real pointer events (mouse, or touch through CDP), and a reader for what the door decided.
import type { CDPSession, Page } from '@playwright/test';
import { angleOf, powerOf } from '../../src/input/swipe';
import { buildFlight } from '../../src/shot/arc';
import { decideShot } from '../../src/shot/outcome';

export type Rng = () => number;

/** mulberry32: small, seeded, good enough for a bot. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const normal = (rng: Rng): number => {
  const u = Math.max(rng(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
};

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, Math.max(0, ms)));

export interface PlannedMove {
  /** ms from pointerdown. */
  at: number;
  x: number;
  y: number;
}

export interface SwipePlan {
  x0: number;
  y0: number;
  moves: PlannedMove[];
  /** ms from pointerdown to pointerup (the last position). */
  end: number;
  /** Nominal angle (radians from vertical) and release speed (viewport short sides per second). */
  nominalAngle: number;
  nominalSpeed: number;
}

export interface SwipeProfile {
  /** Median release speed in short-sides/s (power = speed / 3). */
  medianSpeed: number;
  /** Log-normal sigma of the release speed. */
  speedSigma: number;
  /** Standard deviation of the swipe angle around vertical, radians. */
  angleSd: number;
}

/** A person who swipes "up toward the hoop" without knowing the ideal power. Not tuned to the window. */
export const HUMAN: SwipeProfile = { medianSpeed: 1.8, speedSigma: 0.4, angleSd: 0.18 };

/** Plans one human-like swipe: bowed path, jitter, angle spread, 2 to 6 intermediate moves. */
export function planSwipe(rng: Rng, width: number, height: number, profile: SwipeProfile = HUMAN): SwipePlan {
  const short = Math.min(width, height);
  const angle = normal(rng) * profile.angleSd;
  const speed = Math.min(5, Math.max(0.5, profile.medianSpeed * Math.exp(normal(rng) * profile.speedSigma)));
  const x0 = width * (0.5 + (rng() - 0.5) * 0.4);
  const y0 = height * (0.72 + rng() * 0.16);
  // Length of the drag: about a third to half the short side's worth, capped by the room above.
  const length = Math.min(y0 - 40, short * (0.45 + rng() * 0.35));
  const gamma = 1.4 + rng() * 0.8; // the finger accelerates through the drag
  const end = Math.max(110, (length * gamma) / (speed * short) * 1000);
  const n = 2 + Math.floor(rng() * 5); // 2..6 intermediate moves
  // Phones and mice report at about 60 Hz: the last moves land in the final 80 ms, earlier ones spread out.
  const times: number[] = [];
  let t = end - (10 + rng() * 14);
  const inWindow = Math.min(n, 2 + Math.floor(rng() * 2));
  for (let i = 0; i < inWindow; i++) {
    times.push(t);
    t -= 14 + rng() * 22;
  }
  for (let i = inWindow; i < n; i++) {
    t -= 25 + rng() * 60;
    times.push(Math.max(8, t));
  }
  times.sort((a, b) => a - b);
  const bow = (rng() - 0.5) * 0.12 * length;
  const jitter = 1.1;
  const at = (ms: number, exact = false): { x: number; y: number } => {
    const p = Math.pow(Math.min(1, Math.max(0, ms / end)), gamma);
    const d = length * p;
    const arc = exact ? 0 : bow * Math.sin(Math.PI * p);
    return {
      x: x0 + Math.sin(angle) * d + arc + (exact ? 0 : normal(rng) * jitter),
      y: y0 - Math.cos(angle) * d + (exact ? 0 : normal(rng) * jitter),
    };
  };
  const moves = times.map((ms) => ({ at: ms, ...at(ms) }));
  // The finger's last reported position, then it lifts at the same spot (touchend carries no coordinates).
  moves.push({ at: end, ...at(end, true) });
  return { x0, y0, moves, end, nominalAngle: angle, nominalSpeed: speed };
}

export interface Sample {
  x: number;
  y: number;
  t: number;
}

/** Records pointer events on #front-door in the page, with the page's own clock. */
export async function recordPointer(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __rec?: { samples: Sample[]; ups: number } };
    if (w.__rec) return;
    const rec = { samples: [] as Sample[], ups: 0 };
    w.__rec = rec;
    const push = (e: PointerEvent): void => {
      rec.samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    };
    addEventListener('pointerdown', (e) => {
      rec.samples = [];
      push(e);
    }, true);
    addEventListener('pointermove', push, true);
    addEventListener('pointerup', (e) => {
      push(e);
      rec.ups++;
    }, true);
  });
}

export interface Played {
  samples: Sample[];
  angle: number;
  power: number;
  /** Wall-clock ms (node) at pointerup. */
  releasedAt: number;
}

export type Pointer = { kind: 'mouse' } | { kind: 'touch'; cdp: CDPSession };

export async function makePointer(page: Page, touch: boolean): Promise<Pointer> {
  if (!touch) return { kind: 'mouse' };
  return { kind: 'touch', cdp: await page.context().newCDPSession(page) };
}

async function dispatch(page: Page, p: Pointer, phase: 'down' | 'move' | 'up', x: number, y: number): Promise<void> {
  if (p.kind === 'mouse') {
    await page.mouse.move(x, y);
    if (phase === 'down') await page.mouse.down();
    else if (phase === 'up') await page.mouse.up();
    return;
  }
  if (phase === 'up') await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else
    await p.cdp.send('Input.dispatchTouchEvent', {
      type: phase === 'down' ? 'touchStart' : 'touchMove',
      touchPoints: [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 0.6 }],
    });
}

/** Plays the plan in real time, then reads back the samples the page saw and the gesture they make. */
export async function playSwipe(page: Page, p: Pointer, plan: SwipePlan): Promise<Played> {
  const size = page.viewportSize() ?? { width: 1280, height: 800 };
  await dispatch(page, p, 'down', plan.x0, plan.y0);
  const start = Date.now();
  for (const m of plan.moves) {
    await sleep(m.at - (Date.now() - start));
    await dispatch(page, p, 'move', m.x, m.y);
  }
  if (p.kind === 'mouse') await page.mouse.up();
  else await dispatch(page, p, 'up', 0, 0);
  const releasedAt = Date.now();
  const samples = await page.evaluate(() => (window as unknown as { __rec: { samples: Sample[] } }).__rec.samples);
  const first = samples[0];
  const final = samples[samples.length - 1];
  if (!first || !final) return { samples, angle: 0, power: 0, releasedAt };
  // The same maths the page ran: src/input/swipe.ts.
  return {
    samples,
    angle: angleOf(final.x - first.x, final.y - first.y),
    power: powerOf(samples, Math.min(size.width, size.height)),
    releasedAt,
  };
}

/** What the door decided, read from the polite live region (set on the landing frame). */
export async function announced(page: Page): Promise<string> {
  return (await page.locator('.door-live').textContent())?.replace(/\u200b/g, '') ?? '';
}

export async function doorState(page: Page): Promise<string> {
  return page.evaluate(() => window.__hall!.state().name);
}

/** Flight time (ms) the door will take for a gesture, from the same pure code the door runs. */
export function flightMs(angle: number, power: number, misses: number): { result: string; ms: number; assisted: boolean } {
  const outcome = decideShot({ angle, power }, misses);
  const flight = buildFlight({ angle, power }, outcome);
  return { result: outcome.result, ms: flight.duration * 1000, assisted: outcome.assisted };
}

/**
 * One try: waits for the door to resolve the shot. Returns the announced outcome ('' when no shot was
 * taken, for example a swipe the input cancelled). A miss waits out the flight so the next try is allowed.
 */
export async function settle(
  page: Page,
  /** Raw textContent of .door-live before the swipe. */
  before: string,
  played: Played,
  misses: number,
): Promise<{ result: 'swish' | 'rim-in' | 'miss' | 'none'; made: boolean }> {
  const predicted = flightMs(played.angle, played.power, misses);
  const deadline = Date.now() + 4500;
  while (Date.now() < deadline) {
    if ((await page.locator('.door-live').textContent()) !== before) break;
    if ((await doorState(page)) !== 'frontDoor') break;
    // The input cancels a swipe too slow or too short to shoot; the door then never announces.
    if (played.power < 0.08 && Date.now() - played.releasedAt > 700) return { result: 'none', made: false };
    await sleep(40);
  }
  const text = await announced(page);
  const result = text.startsWith('Swish') ? 'swish' : text.startsWith('In off') ? 'rim-in' : text.startsWith('Missed') ? 'miss' : 'none';
  if (result === 'miss') {
    await sleep(Math.max(0, played.releasedAt + predicted.ms + 300 - Date.now()));
    return { result, made: false };
  }
  // Made: the state leaves frontDoor at the made frame.
  const end = Date.now() + 6000;
  while (Date.now() < end && (await doorState(page)) === 'frontDoor') await sleep(40);
  return { result, made: (await doorState(page)) !== 'frontDoor' };
}
