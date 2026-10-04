import { describe, expect, it } from 'vitest';
import {
  createBuffers,
  easeInOutCubic,
  morphProgress,
  particleCount,
  smoothstep,
} from './buffers';
import { PARTICLES_DESKTOP, PARTICLES_MOBILE } from './constants';
import type { Viewport } from './types';

const desktop: Viewport = { w: 1440, h: 900, dpr: 2, mobile: false };
const mobile: Viewport = { w: 390, h: 844, dpr: 3, mobile: true };

describe('particleCount', () => {
  it('uses the desktop count on desktop and the mobile count on mobile', () => {
    expect(particleCount(desktop)).toBe(PARTICLES_DESKTOP);
    expect(particleCount(mobile)).toBe(PARTICLES_MOBILE);
  });
});

describe('createBuffers', () => {
  it('allocates every array at the particle count', () => {
    const buf = createBuffers(desktop);
    expect(buf.n).toBe(PARTICLES_DESKTOP);
    for (const key of ['r1', 'r2', 'r3', 'ph', 'dl', 'z', 'lane'] as const) {
      expect(buf[key]).toHaveLength(PARTICLES_DESKTOP);
    }
  });

  it('keeps unit randoms in [0,1) and lane in [-1,1]', () => {
    const buf = createBuffers(desktop);
    for (let i = 0; i < buf.n; i++) {
      for (const key of ['r1', 'r2', 'r3', 'ph', 'dl', 'z'] as const) {
        expect(buf[key][i]).toBeGreaterThanOrEqual(0);
        expect(buf[key][i]).toBeLessThan(1);
      }
      expect(buf.lane[i]).toBeGreaterThanOrEqual(-1);
      expect(buf.lane[i]).toBeLessThanOrEqual(1);
    }
  });

  it('is deterministic -- two calls produce identical buffers', () => {
    const a = createBuffers(desktop);
    const b = createBuffers(desktop);
    expect(Array.from(a.r1)).toEqual(Array.from(b.r1));
    expect(Array.from(a.z)).toEqual(Array.from(b.z));
    expect(Array.from(a.lane)).toEqual(Array.from(b.lane));
  });
});

describe('morphProgress', () => {
  it('is 0 before a delayed particle starts moving', () => {
    expect(morphProgress(0, 0.9)).toBe(0);
    expect(morphProgress(0.1, 0.9)).toBe(0);
  });

  it('reaches 1 by m=1 for every delay', () => {
    for (const delay of [0, 0.25, 0.5, 0.99]) {
      expect(morphProgress(1, delay)).toBe(1);
    }
  });

  it('starts immediately for a zero-delay particle', () => {
    expect(morphProgress(0, 0)).toBe(0);
    expect(morphProgress(0.325, 0)).toBeCloseTo(0.5, 6);
  });

  it('is monotonically non-decreasing in m', () => {
    let prev = -1;
    for (let m = 0; m <= 1; m += 0.05) {
      const p = morphProgress(m, 0.4);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
  });

  it('staggers -- an early particle leads a late one', () => {
    expect(morphProgress(0.5, 0)).toBeGreaterThan(morphProgress(0.5, 0.9));
  });
});

describe('easeInOutCubic', () => {
  it('pins the endpoints and the midpoint', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 6);
  });
});

describe('smoothstep', () => {
  it('clamps outside the edges', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
  });

  it('is 0.5 at the midpoint', () => {
    expect(smoothstep(0, 10, 5)).toBeCloseTo(0.5, 6);
  });
});
