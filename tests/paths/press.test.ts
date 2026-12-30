// The Press Conference (docs/specs/m5-b2-press-and-shoot-around.md, A): up the steps and into the chair like a body,
// the clock of the flashes, clear of the set, and the view from the chair above the question panel. What every
// room must do is in rooms.test.ts and approach.test.ts.
import { describe, expect, it } from 'vitest';
import { PLACE_POSES, TALL_POSES } from '../../src/paths/poses';
import { buildPress } from '../../src/paths/press';
import { PRESS_SET } from '../../src/paths/roomSets';
import { poseOf, type PathState } from '../../src/paths/track';
import { PLACE_ORIGIN } from '../../src/scene/layout';
import * as sceneRig from '../../src/scene/rig';
import type { CameraPose, Vec3 } from '../../src/types';
import { box, hit } from './solids';
import { distance, flush, ndc, rig } from './support';

const Z = PLACE_ORIGIN.press.z;
const { room, stage, steps, table, seat, asker, reporters } = PRESS_SET;
const SCREENS = [['1280x800', 1280, 800, false], ['390x844', 390, 844, true]] as const;
const local = (x: number, y: number, z: number): Vec3 => ({ x, y, z: Z + z });
const at = (t: number, tall = false): PathState => buildPress(false, tall).sample(t, 'after');
const pose = (t: number, tall = false): CameraPose => poseOf(at(t, tall));

const tread = (i: number): number => (stage.height * (i + 1)) / steps.count;
const depth = (steps.toX - steps.fromX) / steps.count;
const SET = [
  box('floor', [-7, -1, Z - 8], [7, 0, Z + 8]),
  box('west wall', [-room.width / 2 - 1, 0, Z - 8], [-room.width / 2, room.height, Z + 8]),
  box('stage', [-stage.width / 2, 0, Z + stage.front], [stage.width / 2, stage.height, Z + stage.back]),
  ...Array.from({ length: steps.count }, (_, i) => box(`step ${i + 1}`, [steps.fromX + i * depth, 0, Z + steps.fromZ], [steps.fromX + (i + 1) * depth, tread(i), Z + steps.toZ])),
  box('wall behind', [-stage.width / 2, 0, Z + stage.back], [stage.width / 2, stage.height + 3.2, Z + stage.back + 0.2]),
  box('table', [table.x - table.width / 2, 0, Z + table.z - table.depth / 2], [table.x + table.width / 2, stage.height + table.top, Z + table.z + table.depth / 2]),
  box('chair back', [seat.x - 0.3, 0, Z + seat.z + 0.2], [seat.x + 0.3, stage.height + 0.9, Z + seat.z + 0.3]),
];

describe('a body, not a crane', () => {
  it('goes up in three rises of one step each, with the foot on the step before the eyes lift, and stands on the stage at eye height', () => {
    const y = (t: number): number => pose(t).position.y;
    const rising: boolean[] = [];
    for (let t = 3.4; t < 5; t += 0.005) rising.push((y(t + 0.005) - y(t)) / 0.005 > 0.3);
    expect(rising.filter((on, i) => on && !rising[i - 1])).toHaveLength(3);
    for (let i = 0; i < steps.count; i++) {
      const half = 1.6 + tread(i) - stage.height / steps.count / 2;
      let t = 3.3;
      while (y(t) < half) t += 0.005;
      expect(pose(t).position.x, `step ${i + 1}`).toBeGreaterThan(steps.fromX + i * depth);
    }
    expect(y(5)).toBeCloseTo(1.6 + stage.height, 9);
    // On the steps, not beside them.
    for (let t = 3.3; t < 5; t += 0.01) {
      const p = pose(t).position;
      if (p.x > steps.fromX && p.x < steps.toX) expect(p.z - Z).toBeGreaterThan(steps.fromZ + 0.3);
      if (p.x > steps.fromX && p.x < steps.toX) expect(p.z - Z).toBeLessThan(steps.toZ - 0.3);
    }
    expect(distance(pose(5), { ...pose(5), position: local(-3.8, 2.2, 2.8) })).toBeLessThan(1e-9);
  });

  it('sits down a little too far, comes back up, and then nothing moves', () => {
    const low = Math.min(...Array.from({ length: 200 }, (_, i) => pose(6.6 + i * 0.005).position.y));
    expect(seat.eyes.y - low).toBeCloseTo(0.05, 3);
    for (let t = 7.5; t <= 8.6; t += 0.02) expect(pose(t)).toEqual(PLACE_POSES.press);
  });

  it.each(SCREENS)('%s: stays 0.3 m clear of the set, on the way in and on the way back', async (_name, w, h) => {
    const r = await rig({ aspect: w / h });
    void r.paths.play('press');
    await flush();
    r.clock.run(5, 120);
    await flush();
    r.clock.run(6, 120);
    await flush();
    expect(r.scene.last()).toEqual(r.paths.endPose('press'));
    void r.paths.back('press');
    await flush();
    r.clock.run(0.6, 120);
    const inside = r.scene.poses.filter((p) => p.position.z < -40);
    expect(inside.length).toBeGreaterThan(600);
    for (const { position: p } of inside) expect(hit(p, SET), `(${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${(p.z - Z).toFixed(2)})`).toBeNull();
  });
});

describe('the light', () => {
  it('the clock of the flashes runs evenly over its beat, 0 before and 1 after; with reduced motion it is over from the start', () => {
    for (const [t, level] of [[4.9, 0], [5.4, 0.25], [5.8, 0.5], [6.2, 0.75], [6.6, 1], [8.6, 1]] as const) expect(at(t).roomDrape).toBeCloseTo(level, 6);
    const still = buildPress(true);
    for (let t = still.swapAt; t <= 2.4; t += 0.1) expect(still.sample(t, 'after')).toMatchObject({ roomDrape: 1, move1: 1 });
  });

  it('the stage first, the table at 0.6 until the visitor sits, the reporters in the flashes, the hand last', () => {
    expect([at(3.8).roomRise > 0.5, at(3.8).roomKey, at(3.8).roomFill]).toEqual([true, 0, 0]);
    expect(at(5.5).roomKey).toBeCloseTo(0.6, 9);
    expect([at(6.6).roomFill, at(7.7).roomKey, at(7.8).move1, at(7.8).roomSpot1]).toEqual([0.5, 1, 0, 0]);
    expect([at(8.5).move1, at(8.5).roomSpot1]).toEqual([1, 1]);
  });
});

describe.each(SCREENS)('the view from the chair, %s', (_name, w, h, tall) => {
  const end = (tall ? TALL_POSES.press : PLACE_POSES.press) as CameraPose;
  const px = (p: Vec3): { x: number; y: number } => {
    const q = ndc(end, w / h, p);
    expect(q.depth).toBeGreaterThan(0);
    return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h };
  };

  it('is the seat of the spec, over the table, and the one who asks is whole and above the panel', () => {
    expect(end.position).toEqual(local(0, 1.8, 1.55));
    expect(end.fov).toBe(tall ? 66 : 52);
    const panel = tall ? h * 0.55 : h;
    for (const p of [local(asker.x - 0.3, asker.hand, asker.z), local(asker.x + 0.3, asker.hand, asker.z), local(asker.x, 0.7, asker.z)]) {
      expect(px(p).x).toBeGreaterThan(16);
      expect(px(p).x).toBeLessThan(w - 16);
      expect(px(p).y).toBeGreaterThan(104);
      expect(px(p).y).toBeLessThan(panel - 10);
    }
    // The last row is in view too.
    expect(px(local(0, 1.2, reporters.lastZ)).y).toBeGreaterThan(104);
  });

  it('turns out to the room before the flashes are half over', () => {
    const p = pose(6.2, tall);
    expect(Math.abs(ndc(p, w / h, local(0, 1.2, -5)).x)).toBeLessThan(0.6);
    expect(distance(p, pose(5, tall))).toBeGreaterThan(1.5);
  });
});

// Runs by itself once scene-dev's half (rig.ts) is merged.
describe.skipIf(sceneRig.END_FRAMES_TALL.press === undefined)("scene-dev's copy of the end", () => {
  it('END_FRAMES are the view from the chair', () => {
    expect(sceneRig.endFrame('press', 1280 / 800)).toEqual(PLACE_POSES.press);
    expect(sceneRig.endFrame('press', 390 / 844)).toEqual(TALL_POSES.press);
  });
});
