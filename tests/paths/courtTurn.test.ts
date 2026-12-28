// Looking round the court (docs/specs/m5-c-round-court.md, sections 2 and 5): one stop a press, the way the
// visitor asked, round and round, never back, under 150 deg/s.
import { describe, expect, it } from 'vitest';
import { COURT_STOPS } from '../../src/paths/poses';
import type { CameraPose, RoomStop } from '../../src/types';
import { EVERY_LIGHT, flush, rig, viewAngleDeg, type Rig } from './support';

const FPS = 120;
const HOOP = 2;
const at = (k: number): CameraPose => (COURT_STOPS[((k % 5) + 5) % 5] as RoomStop).pose;
/** Degrees round from the front hoop, + right. */
const yaw = ({ position: p, target: t }: CameraPose): number => (Math.atan2(t.x - p.x, p.z - t.z) * 180) / Math.PI;

/** Presses `n` times, `gap` seconds apart, and plays until idle. */
async function press(r: Rig, from: number, way: 1 | -1, n: number, gap: number): Promise<number> {
  for (let i = 1; i <= n; i++) {
    void r.paths.turnTo(at(from + way * i), at(from + way * (i - 1)), way);
    r.clock.run(gap, FPS);
  }
  let frames = 0;
  while (r.clock.listeners() > 0 && frames++ < 20 * FPS) r.clock.frame(1 / FPS);
  await flush();
  return frames / FPS + n * gap;
}

/** Each frame's turn in degrees, + right. */
function steps(poses: CameraPose[]): number[] {
  return poses.slice(1).map((p, i) => ((yaw(p) - yaw(poses[i] as CameraPose) + 540) % 360) - 180);
}
const peak = (poses: CameraPose[]): number => Math.max(...poses.slice(1).map((p, i) => viewAngleDeg(poses[i] as CameraPose, p) * FPS));
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
/** Degrees round to the right from one stop to another, 0 to 360. */
const right = (from: number, to: number): number => (yaw(at(to)) - yaw(at(from)) + 720) % 360;

describe.each([['right', 1], ['left', -1]] as const)('looking %s', (_name, way) => {
  // Hoop to a front tunnel (26 degrees) in 0.45 s, front to back (123) in 1.64, behind the back (62) in 0.83; then the lens settles.
  it.each([0, 1, 2, 3, 4])('one stop from stop %i: the asked way, exactly there, lit, then idle', async (from) => {
    const r = await rig();
    const seconds = await press(r, from, way, 1, 0);
    const apart = way === 1 ? right(from, from + 1) : right(from - 1, from);
    const takes = Math.max(0.45, apart / 75);
    expect(takes).toBeLessThan(1.7);
    expect(sum(steps(r.scene.poses))).toBeCloseTo(way * apart, 1);
    expect(seconds).toBeGreaterThan(takes);
    expect(seconds).toBeLessThan(takes + 0.4);
    expect(peak(r.scene.poses)).toBeLessThan(150);
    expect(r.scene.last()).toEqual(at(from + way));
    for (const l of EVERY_LIGHT) expect(r.scene.levels[l], l).toBe(1);
    expect(r.scene.shown).toHaveLength(0);
  });

  it.each([0, 0.05, 0.2, 0.45, 2])('five presses %f s apart go once round and end where they began, never back', async (gap) => {
    const r = await rig();
    await press(r, HOOP, way, 5, gap);
    expect(sum(steps(r.scene.poses))).toBeCloseTo(way * 360, 1);
    for (const step of steps(r.scene.poses)) expect(step * way).toBeGreaterThan(-0.01);
    expect(peak(r.scene.poses)).toBeLessThan(150);
    expect(r.scene.last()).toEqual(at(HOOP));
    expect(r.clock.listeners()).toBe(0);
  });

  it('a second press keeps the speed of the head: no stop in between', async () => {
    const r = await rig();
    void r.paths.turnTo(at(HOOP + way), at(HOOP), way);
    r.clock.run(0.3, FPS);
    const speed = Math.abs(steps(r.scene.poses).at(-1) as number) * FPS;
    expect(speed).toBeGreaterThan(60);
    const n = r.scene.poses.length - 1;
    void r.paths.turnTo(at(HOOP + 2 * way), at(HOOP + way), way);
    r.clock.run(0.3, FPS);
    for (const step of steps(r.scene.poses.slice(n))) expect(Math.abs(step) * FPS).toBeGreaterThan(speed * 0.55);
  });
});

describe('other goals', () => {
  it('one press back takes one stop off again, whatever is still to go', async () => {
    const r = await rig();
    for (const [k, way] of [[3, 1], [4, 1], [5, 1], [4, -1]] as const) {
      void r.paths.turnTo(at(k), at(k - way), way);
      r.clock.run(0.05, FPS);
    }
    r.clock.run(5, FPS);
    // Hoop to the Film room by the right, not more than half way round by the left.
    expect(sum(steps(r.scene.poses))).toBeCloseTo(right(2, 4), 1);
    expect(r.scene.last()).toEqual(at(4));
  });

  it("'short' goes the shorter way, behind the back too, and past the hoop between opposite tunnels", async () => {
    for (const [from, to] of [[0, 4], [4, 0], [2, 0], [1, 4], [4, 1], [3, 0], [0, 3]] as const) {
      const turn = right(from, to);
      const round = turn > 180 ? turn - 360 : turn;
      const r = await rig();
      void r.paths.turnTo(at(to), at(from), 'short');
      r.clock.run(5, FPS);
      expect(sum(steps(r.scene.poses)), `${from} to ${to}`).toBeCloseTo(round, 1);
      expect(peak(r.scene.poses)).toBeLessThan(150);
      if (Math.abs(round) > 170) expect(Math.min(...r.scene.poses.map((p) => Math.abs(yaw(p))))).toBeLessThan(2);
    }
  });

  it("'short' during a turn is short from where the head is, and settles", async () => {
    const r = await rig();
    void r.paths.turnTo(at(3), at(2), 1);
    r.clock.run(0.3, FPS);
    void r.paths.turnTo(at(1), at(3), 'short');
    r.clock.run(5, FPS);
    expect(r.scene.last()).toEqual(at(1));
    expect(sum(steps(r.scene.poses))).toBeCloseTo(-right(1, 2), 1);
    expect(peak(r.scene.poses)).toBeLessThan(150);
  });

  it('a skip lands on the last goal; reduced motion cuts to it', async () => {
    const r = await rig();
    void r.paths.turnTo(at(3), at(2), 1);
    r.clock.run(0.1, FPS);
    void r.paths.turnTo(at(4), at(3), 1);
    r.paths.skipToEnd();
    expect(r.scene.last()).toEqual(at(4));
    const still = await rig({ reducedMotion: true });
    await still.paths.turnTo(at(1), at(2), -1);
    expect(still.scene.poses).toEqual([at(1)]);
  });
});
