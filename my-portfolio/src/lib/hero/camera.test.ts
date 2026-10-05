import { describe, expect, it } from 'vitest';
import { centeredCamera, lerpCamera, parallax } from './camera';
import type { Camera, Viewport } from './types';

const vp: Viewport = { w: 1440, h: 900, dpr: 2, mobile: false };
const cam: Camera = { x: 720, y: 450, zoom: 1, rot: 0 };

describe('centeredCamera', () => {
  it('centres on the viewport with no zoom or rotation', () => {
    expect(centeredCamera(vp)).toEqual({ x: 720, y: 450, zoom: 1, rot: 0 });
  });
});

describe('parallax', () => {
  const home = cam;

  it('is the identity when the camera sits at its neutral position', () => {
    // The critical property: a still camera must not scatter particles, or
    // every crisp edge a formation builds gets smeared by random depth.
    for (const z of [0, 0.25, 0.5, 0.75, 0.99]) {
      expect(parallax(100, 200, z, home, home)).toEqual({ x: 100, y: 200 });
    }
  });

  it('leaves near particles (z=0) untouched even during a camera move', () => {
    const moved: Camera = { ...home, x: home.x + 300 };
    expect(parallax(100, 200, 0, moved, home)).toEqual({ x: 100, y: 200 });
  });

  it('lags far particles behind the camera displacement', () => {
    const moved: Camera = { ...home, x: home.x + 300, y: home.y + 100 };
    const out = parallax(100, 200, 1, moved, home, 0.5);
    expect(out.x).toBeCloseTo(100 + 300 * 0.5, 6);
    expect(out.y).toBeCloseTo(200 + 100 * 0.5, 6);
  });

  it('preserves the distance between two particles at the same depth', () => {
    const moved: Camera = { ...home, x: home.x + 420 };
    const a = parallax(100, 400, 0.6, moved, home);
    const b = parallax(100, 403, 0.6, moved, home);
    // A 3px-tight band must stay 3px tight -- this is what the old
    // centre-pull formulation broke.
    expect(b.y - a.y).toBeCloseTo(3, 6);
  });

  it('is monotonic in z for a given camera displacement', () => {
    const moved: Camera = { ...home, x: home.x + 200 };
    let prev = -Infinity;
    for (let z = 0; z <= 1; z += 0.1) {
      const { x } = parallax(100, 200, z, moved, home, 0.4);
      expect(x).toBeGreaterThanOrEqual(prev);
      prev = x;
    }
  });
});

describe('lerpCamera', () => {
  const a: Camera = { x: 0, y: 0, zoom: 1, rot: 0 };
  const b: Camera = { x: 100, y: 200, zoom: 2, rot: Math.PI };

  it('returns the first camera at k=0', () => {
    expect(lerpCamera(a, b, 0)).toEqual(a);
  });

  it('returns the second camera at k=1', () => {
    expect(lerpCamera(a, b, 1)).toEqual(b);
  });

  it('interpolates every field at k=0.5', () => {
    expect(lerpCamera(a, b, 0.5)).toEqual({
      x: 50,
      y: 100,
      zoom: 1.5,
      rot: Math.PI / 2,
    });
  });
});
