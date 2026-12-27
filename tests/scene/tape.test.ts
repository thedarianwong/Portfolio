// The Film room's flattening, as maths: from the eye nothing changes.
import { describe, expect, it } from 'vitest';
import { project } from '../../src/scene/frame';
import { flashOf, flattenPoint, FLAT_Z, isAhead, ramp, TAPE } from '../../src/scene/tape';

const eyePose = { position: TAPE.eye, target: { x: 0, y: TAPE.eye.y, z: TAPE.eye.z - 10 }, fov: 53 };

describe('tape flattening', () => {
  it('puts every point on the plane just behind the screen, along its own line of sight from the eye', () => {
    for (const p of [{ x: 0, y: 2.65, z: -5.4 }, { x: -3, y: -0.85, z: -9 }, { x: 4, y: 3, z: -40 }, { x: 0.2, y: 2, z: -4.1 }]) {
      const f = flattenPoint(p);
      expect(f.z).toBeCloseTo(FLAT_Z, 9);
      expect(f.z).toBeLessThan(TAPE.screen.z);
      // Same direction from the eye: the cross product of the two rays is zero.
      const a = { x: p.x - TAPE.eye.x, y: p.y - TAPE.eye.y, z: p.z - TAPE.eye.z };
      const b = { x: f.x - TAPE.eye.x, y: f.y - TAPE.eye.y, z: f.z - TAPE.eye.z };
      expect(a.y * b.z - a.z * b.y).toBeCloseTo(0, 9);
      expect(a.z * b.x - a.x * b.z).toBeCloseTo(0, 9);
    }
  });
  it('lands on the same screen pixel from the eye, at both screen shapes', () => {
    for (const aspect of [1280 / 800, 390 / 844]) {
      for (const p of [{ x: 0.5, y: 2.2, z: -5.5 }, { x: -1.2, y: 0, z: -8 }, { x: 2, y: 3.3, z: -12 }]) {
        const a = project(eyePose, aspect, p);
        const b = project(eyePose, aspect, flattenPoint(p));
        expect(b.x).toBeCloseTo(a.x, 9);
        expect(b.y).toBeCloseTo(a.y, 9);
      }
    }
  });
  it('what the eye sees at the camera lens used on the tape stays inside the 4.0 x 2.25 screen', () => {
    const half = TAPE.screen.height / 2;
    const seen = Math.tan((53 * Math.PI) / 360) * (TAPE.eye.z - TAPE.screen.z) * -1;
    expect(Math.abs(seen)).toBeLessThan(half);
    expect(Math.abs(seen) * (1280 / 800)).toBeLessThan(TAPE.screen.width / 2);
  });
  it('the screen is centred at the eye height 2.65 and the tape floor is 0.85 below the room floor', () => {
    expect(TAPE.eye.y).toBe(2.65);
    expect(TAPE.floorDrop).toBe(0.85);
    expect(TAPE.eye.y + TAPE.floorDrop).toBeCloseTo(3.5, 9);
    expect(TAPE.screen).toMatchObject({ z: -6, width: 4, height: 2.25 });
  });
  it('geometry must start 0.2 m in front of the eye', () => {
    expect(isAhead({ x: 0, y: 0, z: -4.1 })).toBe(true);
    expect(isAhead({ x: 0, y: 0, z: -4.0 })).toBe(false);
  });
  it('the flash is 0 at both ends and peaks in the middle, so a finished level shows none', () => {
    expect(flashOf(0)).toBe(0);
    expect(flashOf(1)).toBeCloseTo(0, 12);
    expect(flashOf(0.5)).toBe(1);
    expect(flashOf(-1)).toBe(0);
  });
  it('ramp eases from 0 to 1', () => {
    expect(ramp(0.2, 0.5, 1)).toBe(0);
    expect(ramp(1, 0.5, 1)).toBe(1);
    expect(ramp(0.75, 0.5, 1)).toBeCloseTo(0.5, 9);
  });
});
