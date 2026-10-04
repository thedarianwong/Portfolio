import { describe, expect, it } from 'vitest';
import { SKYLINE_BARS, chartRegion, createSkylineFormation } from './skyline';
import { createBuffers } from '../buffers';
import { OUT_A, OUT_SIZE, OUT_X, OUT_Y } from '../types';
import type { Viewport } from '../types';

const desktop: Viewport = { w: 1440, h: 900, dpr: 2, mobile: false };
const mobile: Viewport = { w: 390, h: 844, dpr: 3, mobile: true };

describe('chartRegion', () => {
  it('keeps the region inside the viewport', () => {
    for (const vp of [desktop, mobile]) {
      const r = chartRegion(vp);
      expect(r.x0).toBeGreaterThanOrEqual(0);
      expect(r.x1).toBeLessThanOrEqual(vp.w);
      expect(r.y0).toBeGreaterThanOrEqual(0);
      expect(r.y1).toBeLessThanOrEqual(vp.h);
      expect(r.x1).toBeGreaterThan(r.x0);
      expect(r.y1).toBeGreaterThan(r.y0);
    }
  });

  it('confines the region to the top ~47% on mobile so type has room', () => {
    const r = chartRegion(mobile);
    expect(r.y1).toBeLessThanOrEqual(mobile.h * 0.5);
  });
});

describe('createSkylineFormation', () => {
  const out = new Float32Array(OUT_SIZE);

  it('is identified as the skyline formation', () => {
    expect(createSkylineFormation().id).toBe('skyline');
  });

  it('places every particle on screen once laid out', () => {
    const f = createSkylineFormation();
    const buf = createBuffers(desktop);
    f.layout(desktop, buf);
    for (let i = 0; i < buf.n; i += 17) {
      f.sample(i, 2.4, desktop, buf, out);
      expect(Number.isFinite(out[OUT_X])).toBe(true);
      expect(Number.isFinite(out[OUT_Y])).toBe(true);
      expect(out[OUT_X]).toBeGreaterThan(-200);
      expect(out[OUT_X]).toBeLessThan(desktop.w + 200);
      expect(out[OUT_Y]).toBeGreaterThan(-200);
      expect(out[OUT_Y]).toBeLessThan(desktop.h + 200);
    }
  });

  it('works on mobile too', () => {
    const f = createSkylineFormation();
    const buf = createBuffers(mobile);
    f.layout(mobile, buf);
    for (let i = 0; i < buf.n; i += 23) {
      f.sample(i, 2.4, mobile, buf, out);
      expect(Number.isFinite(out[OUT_X])).toBe(true);
      expect(Number.isFinite(out[OUT_Y])).toBe(true);
    }
  });

  it('emits an alpha in [0,1]', () => {
    const f = createSkylineFormation();
    const buf = createBuffers(desktop);
    f.layout(desktop, buf);
    for (let i = 0; i < buf.n; i += 29) {
      for (const t of [0, 0.8, 1.4, 2.4, 3.9]) {
        f.sample(i, t, desktop, buf, out);
        expect(out[OUT_A]).toBeGreaterThanOrEqual(0);
        expect(out[OUT_A]).toBeLessThanOrEqual(1);
      }
    }
  });

  it('is deterministic -- same inputs, same output', () => {
    const a = createSkylineFormation();
    const b = createSkylineFormation();
    const buf = createBuffers(desktop);
    a.layout(desktop, buf);
    b.layout(desktop, buf);
    const outA = new Float32Array(OUT_SIZE);
    const outB = new Float32Array(OUT_SIZE);
    a.sample(123, 2.4, desktop, buf, outA);
    b.sample(123, 2.4, desktop, buf, outB);
    expect(Array.from(outA)).toEqual(Array.from(outB));
  });

  it('spreads particles widely while in noise, then concentrates them into bars', () => {
    const f = createSkylineFormation();
    const buf = createBuffers(desktop);
    f.layout(desktop, buf);

    const spreadAt = (t: number) => {
      const ys: number[] = [];
      for (let i = 0; i < buf.n; i++) {
        f.sample(i, t, desktop, buf, out);
        ys.push(out[OUT_Y]);
      }
      const mean = ys.reduce((s, v) => s + v, 0) / ys.length;
      return Math.sqrt(ys.reduce((s, v) => s + (v - mean) ** 2, 0) / ys.length);
    };

    // Noise fills the frame; the skyline packs into the chart region, so the
    // vertical spread must shrink as the formation resolves.
    expect(spreadAt(2.4)).toBeLessThan(spreadAt(0));
  });

  it('kicks the tallest bar up at LAND_B and not before', () => {
    const f = createSkylineFormation();
    const buf = createBuffers(desktop);
    f.layout(desktop, buf);

    const minYOverCloud = (t: number) => {
      let min = Infinity;
      for (let i = 0; i < buf.n; i++) {
        f.sample(i, t, desktop, buf, out);
        if (out[OUT_Y] < min) min = out[OUT_Y];
      }
      return min;
    };

    // The kick lifts the tallest bar, so the topmost particle sits higher
    // (smaller y) just after LAND_B than just before it.
    expect(minYOverCloud(2.45)).toBeLessThan(minYOverCloud(2.3));
  });

  it('builds the configured number of bars', () => {
    expect(SKYLINE_BARS).toBe(24);
  });
});
