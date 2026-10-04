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
  it('leaves near particles (z=0) exactly where they are', () => {
    expect(parallax(100, 200, 0, cam)).toEqual({ x: 100, y: 200 });
  });

  it('pulls far particles (z=1) toward the camera centre', () => {
    const out = parallax(100, 200, 1, cam, 0.5);
    // halfway from (100,200) to the camera centre (720,450)
    expect(out.x).toBeCloseTo(410, 6);
    expect(out.y).toBeCloseTo(325, 6);
  });

  it('never moves a particle already at the camera centre', () => {
    const out = parallax(cam.x, cam.y, 1, cam, 0.9);
    expect(out.x).toBeCloseTo(cam.x, 6);
    expect(out.y).toBeCloseTo(cam.y, 6);
  });

  it('is monotonic in z', () => {
    let prev = 100;
    for (let z = 0; z <= 1; z += 0.1) {
      const { x } = parallax(100, 200, z, cam, 0.4);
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
