// M3-L lane C: what the court end frame (REVEAL_TUNING.end = END_FRAMES.court) holds at both sizes,
// against scene-dev's real lamp banks and ribbons (COURT_LOOK, src/scene/look.ts).
import { describe, expect, it } from 'vitest';
import { BALL, COURT_POSE } from '../../src/paths/poses';
import { WORK_LIGHT } from '../../src/paths/track';
import { clusterLayout, COURT_LOOK, lampOffsets } from '../../src/scene/look';
import type { Vec3 } from '../../src/types';
import { inFrame, pitchDeg } from './support';

// Arena geometry, from src/scene/arena.ts (sign faces, jumbotron front, jerseys from layout.ts).
const SIGN = {
  press: [{ x: -1.6, y: 3.55, z: -9.25 }, { x: 1.6, y: 4.25, z: -9.25 }],
  projects: [{ x: -16.25, y: 3.55, z: -7.6 }, { x: -16.25, y: 4.25, z: -4.4 }],
  work: [{ x: 16.25, y: 3.55, z: -7.6 }, { x: 16.25, y: 4.25, z: -4.4 }],
  research: [{ x: -1.6, y: 3.55, z: 9.25 }, { x: 1.6, y: 4.25, z: 9.25 }],
} satisfies Record<string, Vec3[]>;
const JUMBOTRON: Vec3[] = [{ x: -2.5, y: 4.8, z: -6.3 }, { x: 2.5, y: 7.2, z: -6.3 }];
const JERSEYS: Vec3[] = [{ x: -3.9, y: 8.25, z: -4.5 }, { x: 3.9, y: 9.75, z: -4.5 }];

const WIDE = 1280 / 800;
const TALL = 390 / 844;
const v = (p: readonly [number, number, number]): Vec3 => ({ x: p[0], y: p[1], z: p[2] });

/** One cluster per bank: the first four, built on every tier (clusterLayout is tier-prefix ordered). */
const BANKS = clusterLayout(4);

/** Points on a beam's axis from its cluster down to where it fades out (COURT_LOOK.beam.fadeY[0]). */
function beamAxis(c: (typeof BANKS)[number]): Vec3[] {
  const { length, fadeY } = COURT_LOOK.beam;
  const out: Vec3[] = [];
  for (let k = 0; k <= 40; k++) {
    const p = v([c.pos[0] + c.dir[0] * length * (k / 40), c.pos[1] + c.dir[1] * length * (k / 40), c.pos[2] + c.dir[2] * length * (k / 40)]);
    if (p.y >= fadeY[0]) out.push(p);
  }
  return out;
}

const someInFrame = (aspect: number, pts: Vec3[]): boolean => pts.some((p) => inFrame(COURT_POSE, aspect, [p]));

/** The north run of a ribbon (the one the camera faces), sampled every metre. */
function ribbonNorth(y: number): Vec3[] {
  const { inset } = COURT_LOOK.ribbon;
  return Array.from({ length: 33 }, (_, i) => ({ x: -16 + i, y, z: -(9.5 - inset) }));
}

describe('work light', () => {
  it("WORK_LIGHT is COURT_LOOK's 0.1 off point, so banks are fully off in the dark", () => {
    expect(WORK_LIGHT).toBe(COURT_LOOK.workLight);
  });
});

describe('end frame', () => {
  it('1280x800: the press, west and east tunnel signs, the jumbotron, the rafters and the ball', () => {
    const a = 1280 / 800;
    for (const pts of [SIGN.press, SIGN.projects, SIGN.work]) expect(inFrame(COURT_POSE, a, pts)).toBe(true);
    expect(inFrame(COURT_POSE, a, [...JUMBOTRON, ...JERSEYS, BALL], 0.1)).toBe(true);
  });

  it('390x844: the jumbotron, the rafters, the press sign and the ball', () => {
    const a = 390 / 844;
    expect(inFrame(COURT_POSE, a, [...JUMBOTRON, ...SIGN.press, BALL], 0.1)).toBe(true);
    expect(inFrame(COURT_POSE, a, JERSEYS, 0.05)).toBe(true);
  });

  it('390x844: the west and east signs are out of frame; the jumbotron is their fallback (spec Decisions 5)', () => {
    expect(someInFrame(TALL, SIGN.projects)).toBe(false);
    expect(someInFrame(TALL, SIGN.work)).toBe(false);
  });

  it('the Film room tunnel is behind the camera at both sizes, reached by its button (Darian 2026-12-26)', () => {
    // On the south wall, over the camera's shoulder: behind it on the floor plan and out of frame.
    for (const p of SIGN.research) expect(p.z).toBeGreaterThan(COURT_POSE.position.z);
    expect(someInFrame(WIDE, SIGN.research)).toBe(false);
    expect(someInFrame(TALL, SIGN.research)).toBe(false);
  });

  it('1280x800: beams from all four banks are at least partly in frame (spec check 15)', () => {
    for (const c of BANKS) expect(someInFrame(WIDE, beamAxis(c)), `bank ${c.bank}`).toBe(true);
  });

  it('390x844: banks 1 and 2 are in frame with their lamps, and their beams', () => {
    for (const c of BANKS.filter((b) => b.bank <= 2)) {
      const lamps = lampOffsets(COURT_LOOK.tiers.low.lamps).map((o) => v([c.pos[0] + o[0], c.pos[1] + o[1], c.pos[2] + o[2]]));
      expect(inFrame(COURT_POSE, TALL, lamps), `bank ${c.bank} lamps`).toBe(true);
      expect(someInFrame(TALL, beamAxis(c)), `bank ${c.bank} beam`).toBe(true);
    }
  });

  it('both ribbons are in frame at both sizes', () => {
    for (const a of [WIDE, TALL]) {
      for (const y of [COURT_LOOK.ribbon.yLower, COURT_LOOK.ribbon.yUpper]) expect(someInFrame(a, ribbonNorth(y)), `y ${y}`).toBe(true);
    }
  });

  it('is a standing pose at eye height, looking up about 20 deg through a 75 deg lens', () => {
    expect(COURT_POSE.position.y).toBe(1.6);
    expect(pitchDeg(COURT_POSE)).toBeCloseTo(19.9, 1);
    expect(COURT_POSE.fov).toBe(75);
  });
});
