import { describe, expect, it } from 'vitest';
import { STREAK_DT, render } from './engine';
import { createBuffers } from './buffers';
import { createHeroState } from './beats';
import { SHOT_COUNT } from './constants';
import { OUT_A, OUT_B, OUT_G, OUT_R, OUT_X, OUT_Y } from './types';
import type { Formation, Viewport } from './types';

const vp: Viewport = { w: 1440, h: 900, dpr: 2, mobile: false };

/**
 * Minimal recording stand-in for a 2D context. We are asserting on the
 * sequence of draw calls, not on pixels -- pixels are covered by the
 * Playwright pass.
 */
function stubCtx() {
  const calls: string[] = [];
  const rec =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push(`${name}(${args.map((a) => (typeof a === 'number' ? a.toFixed(3) : a)).join(',')})`);
    };
  const ctx = {
    canvas: { width: vp.w * vp.dpr, height: vp.h * vp.dpr },
    globalCompositeOperation: 'source-over',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    lineCap: 'butt',
    setTransform: rec('setTransform'),
    translate: rec('translate'),
    rotate: rec('rotate'),
    scale: rec('scale'),
    clearRect: rec('clearRect'),
    fillRect: rec('fillRect'),
    beginPath: rec('beginPath'),
    moveTo: rec('moveTo'),
    lineTo: rec('lineTo'),
    stroke: rec('stroke'),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

/** Records which shot-local times it was sampled at. */
function recordingFormation(sampledAt: number[]): Formation {
  return {
    id: 'probe',
    layout: () => {},
    sample: (i, t, viewport, buf, out) => {
      sampledAt.push(t);
      // Deterministic, moving, and dependent on t so streaks have length.
      out[OUT_X] = 100 + i * 0.1 + t * 40;
      out[OUT_Y] = 200 + i * 0.05;
      out[OUT_R] = 200;
      out[OUT_G] = 100;
      out[OUT_B] = 50;
      out[OUT_A] = 0.8;
    },
  };
}

function sixFormations(sampledAt: number[]): Formation[] {
  return Array.from({ length: SHOT_COUNT }, () => recordingFormation(sampledAt));
}

describe('render -- no accumulated state', () => {
  it('never paints a full-canvas fade rect', () => {
    // The old trail buffer did `destination-out` + a full-canvas fillRect.
    // That is history, and history is what breaks reverse scroll and seeking.
    const { ctx, calls } = stubCtx();
    const { ctx: uctx } = stubCtx();
    const buf = createBuffers(vp);
    const state = createHeroState();
    state.t = 6.4;

    render(ctx, uctx, state, vp, buf, sixFormations([]));

    const fullCanvasFill = `fillRect(0.000,0.000,${(vp.w * vp.dpr).toFixed(3)},${(
      vp.h * vp.dpr
    ).toFixed(3)})`;
    expect(calls).not.toContain(fullCanvasFill);
    expect(calls.some((c) => c.startsWith('clearRect'))).toBe(true);
  });

  it('is byte-identical when the same state is rendered twice', () => {
    // Purity: the second render must not be able to tell a first one happened.
    const buf = createBuffers(vp);
    const state = createHeroState();
    state.t = 9.4;

    const a = stubCtx();
    const b = stubCtx();
    render(a.ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));
    render(b.ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));

    expect(a.calls).toEqual(b.calls);
  });

  it('produces the same frame whether or not other frames were rendered first', () => {
    // A cold seek must match a sequential arrival at the same time. This is
    // the test the trail buffer fails.
    const buf = createBuffers(vp);
    const state = createHeroState();

    const cold = stubCtx();
    state.t = 14.4;
    render(cold.ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));

    const warm = stubCtx();
    for (const t of [0, 2, 4, 8, 12]) {
      state.t = t;
      render(stubCtx().ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));
    }
    state.t = 14.4;
    render(warm.ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));

    expect(warm.calls).toEqual(cold.calls);
  });

  it('produces the same frame arriving forwards or backwards in time', () => {
    const buf = createBuffers(vp);
    const state = createHeroState();
    const target = 10.4;

    const forwards = stubCtx();
    for (const t of [0, 4, 8]) {
      state.t = t;
      render(stubCtx().ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));
    }
    state.t = target;
    render(forwards.ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));

    const backwards = stubCtx();
    for (const t of [24, 20, 16]) {
      state.t = t;
      render(stubCtx().ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));
    }
    state.t = target;
    render(backwards.ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));

    expect(backwards.calls).toEqual(forwards.calls);
  });
});

describe('velocity streaks', () => {
  it('samples each formation at both t and t - STREAK_DT', () => {
    const sampledAt: number[] = [];
    const buf = createBuffers(vp);
    const state = createHeroState();
    state.t = 2.4; // beat 0, local 2.4

    render(stubCtx().ctx, stubCtx().ctx, state, vp, buf, sixFormations(sampledAt));

    const unique = [...new Set(sampledAt.map((t) => t.toFixed(4)))].sort();
    expect(unique).toHaveLength(2);
    expect(Number(unique[1]) - Number(unique[0])).toBeCloseTo(STREAK_DT, 6);
  });

  it('uses a positive, sub-frame-ish streak window', () => {
    expect(STREAK_DT).toBeGreaterThan(0);
    // Long enough to read as blur, short enough not to smear into a scribble.
    expect(STREAK_DT).toBeLessThan(0.1);
  });

  it('draws a stroked segment for a moving particle', () => {
    const { ctx, calls } = stubCtx();
    const buf = createBuffers(vp);
    const state = createHeroState();
    state.t = 2.4;

    render(ctx, stubCtx().ctx, state, vp, buf, sixFormations([]));

    // The probe formation moves 40px/s in x, so every particle streaks.
    expect(calls.some((c) => c.startsWith('moveTo'))).toBe(true);
    expect(calls.some((c) => c.startsWith('lineTo'))).toBe(true);
    expect(calls.some((c) => c.startsWith('stroke'))).toBe(true);
  });

  it('falls back to a dot when a particle is effectively still', () => {
    const still: Formation = {
      id: 'still',
      layout: () => {},
      sample: (i, _t, _vp, _buf, out) => {
        out[OUT_X] = 100 + i * 0.1;
        out[OUT_Y] = 200;
        out[OUT_R] = 200;
        out[OUT_G] = 100;
        out[OUT_B] = 50;
        out[OUT_A] = 0.8;
      },
    };
    const { ctx, calls } = stubCtx();
    const buf = createBuffers(vp);
    const state = createHeroState();
    state.t = 2.4;

    render(
      ctx,
      stubCtx().ctx,
      state,
      vp,
      buf,
      Array.from({ length: SHOT_COUNT }, () => still),
    );

    // Stationary particles must not pay for stroke setup.
    expect(calls.some((c) => c.startsWith('fillRect'))).toBe(true);
    expect(calls.some((c) => c.startsWith('stroke'))).toBe(false);
  });
});
