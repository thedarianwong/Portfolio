// Damping is frame-rate independent: the same second at 30 and 144 fps lands in the same place.
import { gsap } from 'gsap';
import { describe, expect, it } from 'vitest';
import { copyPose, damp, dampPose, lambdaFromHalfLife } from '../../src/paths/damp';
import { DAMP_LAMBDAS } from '../../src/paths/director';
import { COURT_POSE, DROP_TOP } from '../../src/paths/poses';
import type { CameraPose } from '../../src/types';
import { distance, rig, viewAngleDeg } from './support';

const lerpPose = (a: CameraPose, b: CameraPose, k: number): CameraPose => ({
  position: { x: a.position.x + (b.position.x - a.position.x) * k, y: a.position.y + (b.position.y - a.position.y) * k, z: a.position.z + (b.position.z - a.position.z) * k },
  target: { x: a.target.x + (b.target.x - a.target.x) * k, y: a.target.y + (b.target.y - a.target.y) * k, z: a.target.z + (b.target.z - a.target.z) * k },
  fov: a.fov + (b.fov - a.fov) * k,
});

/** One second of frames: the desired pose eases A -> B over `moveS`, the camera damps toward it. */
function simulate(fps: number, moveS: number): CameraPose {
  const ease = gsap.parseEase('power2.inOut');
  const actual = copyPose(DROP_TOP);
  const dt = 1 / fps;
  for (let i = 1; i <= fps; i++) {
    const t = i * dt;
    dampPose(actual, lerpPose(DROP_TOP, COURT_POSE, ease(Math.min(1, t / moveS))), DAMP_LAMBDAS, dt);
  }
  return actual;
}

describe('damp', () => {
  it('halves the distance every half-life', () => {
    const l = lambdaFromHalfLife(0.25);
    expect(damp(10, 0, l, 0.25)).toBeCloseTo(5, 10);
    expect(damp(10, 0, l, 0.5)).toBeCloseTo(2.5, 10);
    expect(damp(3, 3, l, 1)).toBe(3);
    expect(damp(10, 0, l, -1)).toBe(10);
  });

  it('a step settles identically at 30 and 144 fps', () => {
    const run = (fps: number) => {
      const a = copyPose(DROP_TOP);
      for (let i = 0; i < fps; i++) dampPose(a, COURT_POSE, DAMP_LAMBDAS, 1 / fps);
      return a;
    };
    const a = run(30);
    const b = run(144);
    expect(distance(a, b)).toBeLessThan(1e-9);
    expect(Math.abs(a.fov - b.fov)).toBeLessThan(1e-9);
  });

  it('an eased move: 1 s at 30 and 144 fps ends within 1 mm and 0.1 deg', () => {
    for (const moveS of [0.3, 0.5, 0.8]) {
      const a = simulate(30, moveS);
      const b = simulate(144, moveS);
      expect(distance(a, b)).toBeLessThan(0.001);
      expect(viewAngleDeg(a, b)).toBeLessThan(0.1);
      expect(Math.abs(a.fov - b.fov)).toBeLessThan(0.1);
    }
  });

  it('never moves the camera from a stale pose on the first frame (no slingshot)', async () => {
    const r = await rig();
    void r.paths.playIntro();
    expect(distance(r.scene.last(), DROP_TOP)).toBe(0);
    r.clock.frame(1 / 60);
    expect(distance(r.scene.last(), DROP_TOP)).toBeLessThan(1e-9);
  });
});
