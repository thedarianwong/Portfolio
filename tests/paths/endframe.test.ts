// M3-L lane C: what the court end frame (REVEAL_TUNING.end = END_FRAMES.court) holds at both sizes.
import { describe, expect, it } from 'vitest';
import { BALL, COURT_POSE } from '../../src/paths/poses';
import type { Vec3 } from '../../src/types';
import { inFrame, pitchDeg } from './support';

// Arena geometry, from src/scene/arena.ts (sign faces, jumbotron front, jerseys from layout.ts).
const SIGN = {
  press: [{ x: -1.6, y: 3.55, z: -9.25 }, { x: 1.6, y: 4.25, z: -9.25 }],
  projects: [{ x: -16.25, y: 3.55, z: -7.6 }, { x: -16.25, y: 4.25, z: -4.4 }],
  work: [{ x: 16.25, y: 3.55, z: -7.6 }, { x: 16.25, y: 4.25, z: -4.4 }],
} satisfies Record<string, Vec3[]>;
const JUMBOTRON: Vec3[] = [{ x: -2.5, y: 4.8, z: -6.3 }, { x: 2.5, y: 7.2, z: -6.3 }];
const JERSEYS: Vec3[] = [{ x: -3.9, y: 8.25, z: -4.5 }, { x: 3.9, y: 9.75, z: -4.5 }];

describe('end frame', () => {
  it('1280x800: the press, west and east tunnel signs, the jumbotron, the rafters and the ball', () => {
    const a = 1280 / 800;
    for (const pts of Object.values(SIGN)) expect(inFrame(COURT_POSE, a, pts)).toBe(true);
    expect(inFrame(COURT_POSE, a, [...JUMBOTRON, ...JERSEYS, BALL], 0.1)).toBe(true);
  });

  it('390x844: the jumbotron (the fallback for the side signs), the rafters, the press sign and the ball', () => {
    const a = 390 / 844;
    expect(inFrame(COURT_POSE, a, [...JUMBOTRON, ...SIGN.press, BALL], 0.1)).toBe(true);
    expect(inFrame(COURT_POSE, a, JERSEYS, 0.05)).toBe(true);
  });

  it('is a standing pose at eye height, looking up about 20 deg through a 75 deg lens', () => {
    expect(COURT_POSE.position.y).toBe(1.6);
    expect(pitchDeg(COURT_POSE)).toBeCloseTo(19.9, 1);
    expect(COURT_POSE.fov).toBe(75);
  });
});
