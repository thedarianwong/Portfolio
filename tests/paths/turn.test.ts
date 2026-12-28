// Turning the head (docs/specs/m5-a-locker-film.md, "Turning the head"): by angle, past the middle, never
// past the door, under 150 deg/s, on from wherever it is.
import { describe, expect, it } from 'vitest';
import { COURT_POSE, TALL_POSES } from '../../src/paths/poses';
import type { CameraPose, RoomMove } from '../../src/types';
import { EVERY_LIGHT, flush, inFrame, ndc, rig, viewAngleDeg, type Rig } from './support';

const TALL = 390 / 844;
const BAY = 360 / 28;
const MIDDLE = TALL_POSES.work as CameraPose;
const MOVES: RoomMove[] = ['room:move:1', 'room:move:2', 'room:move:3'];

/** Facing a bay from the centre of the ring, as roomStops() builds it. */
function stop(n: number): CameraPose {
  const a = (n * BAY * Math.PI) / 180;
  const p = MIDDLE.position;
  return { position: { ...p }, target: { x: p.x + 4.6 * Math.sin(a), y: 1.25, z: p.z - 4.6 * Math.cos(a) }, fov: 56 };
}
/** Degrees round from straight ahead, + right. */
const yaw = ({ position: p, target: t }: CameraPose): number => (Math.atan2(t.x - p.x, p.z - t.z) * 180) / Math.PI;

const FPS = 120;
const phone = (reducedMotion = false): Promise<Rig> => rig({ aspect: TALL, reducedMotion });

/** Plays until idle; the seconds it took and the fastest turn on screen (deg/s). */
function settle(r: Rig, from = r.scene.poses.length - 1): { seconds: number; peak: number } {
  let frames = 0;
  while (r.clock.listeners() > 0 && frames < 20 * FPS) {
    r.clock.frame(1 / FPS);
    frames++;
  }
  const poses = r.scene.poses.slice(Math.max(0, from));
  let peak = 0;
  for (let i = 1; i < poses.length; i++) peak = Math.max(peak, viewAngleDeg(poses[i - 1] as CameraPose, poses[i] as CameraPose) * FPS);
  return { seconds: frames / FPS, peak };
}

describe('the seven stops on a phone', () => {
  it.each([-4, -3, -2, -1, 1, 2])('at bay %d its locker is centred and fully in frame', (n) => {
    const a = (n * BAY * Math.PI) / 180;
    const corners = [-0.52, 0.52].flatMap((w) =>
      [0, 2.2].map((y) => ({ x: 80 + 4.6 * Math.sin(a) + w * Math.cos(a), y, z: -4.6 * Math.cos(a) + w * Math.sin(a) })),
    );
    expect(inFrame(stop(n), TALL, corners, 0.05)).toBe(true);
    expect(Math.abs(ndc(stop(n), TALL, { x: 80 + 4.6 * Math.sin(a), y: 1.1, z: -4.6 * Math.cos(a) }).x)).toBeLessThan(1e-9);
  });
});

describe('one step', () => {
  it('takes about 0.45 s, lands exactly on the stop with every light and move at 1, and goes idle', async () => {
    const r = await phone();
    let done = false;
    void r.paths.turnTo(stop(1), MIDDLE).then(() => (done = true));
    expect(r.scene.poses[0]).toEqual(MIDDLE);
    const { seconds, peak } = settle(r, 0);
    await flush();
    expect(done).toBe(true);
    expect(seconds).toBeGreaterThanOrEqual(0.45);
    expect(seconds).toBeLessThan(0.6);
    expect(peak).toBeLessThan(150);
    expect(r.scene.last()).toEqual(stop(1));
    for (const l of [...EVERY_LIGHT, ...MOVES]) expect(r.scene.levels[l], l).toBe(1);
    expect(r.scene.shown).toHaveLength(0);
    expect(r.beats).toHaveLength(0);
  });

  it('never jumps: the last frame moves less than a tenth of a degree', async () => {
    const r = await phone();
    void r.paths.turnTo(stop(-1), MIDDLE);
    settle(r);
    const [a, b] = r.scene.poses.slice(-2) as [CameraPose, CameraPose];
    expect(viewAngleDeg(a, b)).toBeLessThan(0.1);
  });
});

describe('several steps', () => {
  it('go by angle at one distance and one height, about 75 deg/s, without turning back', async () => {
    const r = await phone();
    void r.paths.turnTo(stop(2), stop(-4));
    const { seconds, peak } = settle(r, 0);
    expect(seconds).toBeGreaterThan((6 * BAY) / 75);
    expect(seconds).toBeLessThan((6 * BAY) / 75 + 0.25);
    expect(peak).toBeLessThan(150);
    let last = -Infinity;
    for (const p of r.scene.poses) {
      expect(p.position).toEqual(MIDDLE.position);
      // Damping cuts the corner of the arc by a few centimetres at most.
      expect(Math.abs(Math.hypot(p.target.x - 80, p.target.z) - 4.6)).toBeLessThan(0.05);
      expect(p.target.y).toBeCloseTo(1.25, 6);
      expect(yaw(p)).toBeGreaterThanOrEqual(last - 1e-6);
      last = yaw(p);
    }
  });

  it.each([[-12, 12], [12, -12], [-12, 3], [9, -8]])('from bay %d to %d goes past the middle, never past the door', async (a, b) => {
    const r = await phone();
    void r.paths.turnTo(stop(b), stop(a));
    const { peak } = settle(r, 0);
    const seen = r.scene.poses.map(yaw);
    expect(Math.min(...seen.map(Math.abs))).toBeLessThan(2);
    expect(Math.max(...seen.map(Math.abs))).toBeLessThanOrEqual(12 * BAY + 0.01);
    expect(peak).toBeLessThan(150);
    expect(r.scene.last()).toEqual(stop(b));
  });
});

describe('again while turning', () => {
  it('carries on from the current angle, `from` ignored, and both calls resolve when the last goal settles', async () => {
    const r = await phone();
    const done: string[] = [];
    void r.paths.turnTo(stop(1), MIDDLE).then(() => done.push('first'));
    r.clock.run(0.15, FPS);
    const before = yaw(r.scene.last());
    void r.paths.turnTo(stop(2), stop(-4)).then(() => done.push('second'));
    r.clock.frame(1 / FPS);
    expect(yaw(r.scene.last()) - before).toBeGreaterThan(0);
    expect(yaw(r.scene.last()) - before).toBeLessThan(150 / FPS);
    r.clock.run(0.3, FPS);
    await flush();
    expect(done).toEqual([]);
    settle(r);
    await flush();
    expect(done).toEqual(['first', 'second']);
    expect(r.scene.last()).toEqual(stop(2));
  });

  it('a burst of presses, or turning back halfway, stays under 150 deg/s', async () => {
    for (const goals of [[-3, -2, -1, 0, 1, 2], [-3, -4, -3], [2, -4]]) {
      const r = await phone();
      void r.paths.turnTo(stop(goals[0] as number), stop(-4));
      for (const n of goals.slice(1)) {
        r.clock.run(0.08, FPS);
        void r.paths.turnTo(stop(n), MIDDLE);
      }
      expect(settle(r, 0).peak, goals.join()).toBeLessThan(150);
      expect(r.scene.last()).toEqual(stop(goals.at(-1) as number));
    }
  });
});

describe('around a turn', () => {
  it('skipToEnd lands it at once', async () => {
    const r = await phone();
    let done = false;
    void r.paths.turnTo(stop(2), stop(-4)).then(() => (done = true));
    r.clock.run(0.2, FPS);
    r.paths.skipToEnd();
    await flush();
    expect(done).toBe(true);
    expect(r.scene.last()).toEqual(stop(2));
    expect(r.clock.listeners()).toBe(0);
  });

  it('reduced motion cuts to the stop', async () => {
    const r = await phone(true);
    await r.paths.turnTo(stop(-3), MIDDLE);
    expect(r.scene.poses).toEqual([stop(-3)]);
    expect(r.clock.listeners()).toBe(0);
  });

  it.each([false, true])('back starts from the given stop, and steps back the way it faces (reducedMotion=%s)', async (reducedMotion) => {
    const r = await phone(reducedMotion);
    const run = r.paths.back('work', stop(-3));
    expect(r.scene.last()).toEqual(stop(-3));
    await flush();
    r.clock.run(0.3, FPS);
    expect(yaw(r.scene.last())).toBeCloseTo(-3 * BAY, 1);
    if (!reducedMotion) expect(r.scene.last().position.x).toBeGreaterThan(80);
    r.clock.run(0.2, FPS);
    await flush();
    r.clock.run(0.7, FPS);
    await run;
    expect(r.scene.last()).toEqual(COURT_POSE);
  });

  it('back during a turn starts where the head is, not at the goal', async () => {
    const r = await phone();
    let done = false;
    void r.paths.turnTo(stop(2), stop(-4)).then(() => (done = true));
    r.clock.run(0.5, FPS);
    const now = r.scene.last();
    void r.paths.back('work', stop(2));
    await flush();
    expect(done).toBe(true);
    expect(viewAngleDeg(r.scene.last(), now)).toBeLessThan(0.01);
  });

  it('nothing turns while a walk-in plays', async () => {
    const r = await phone();
    void r.paths.play('work');
    r.clock.run(0.5, FPS);
    const n = r.scene.poses.length;
    await r.paths.turnTo(stop(1), MIDDLE);
    expect(r.scene.poses).toHaveLength(n);
    r.clock.run(0.1, FPS);
    expect(r.beats.at(-1)!.label).toBe('turn');
    r.paths.seek('reveal', 'end');
  });
});
