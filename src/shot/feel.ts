// Game feel for the front door (game-feel skill): trauma-based shake that decays to rest, a
// rate-limited swish flash, and springs for the net snap and the rim wobble. Time is passed in
// (milliseconds), so every value is reproducible in tests. Reduced motion: no shake, no flash.

export const FEEL = {
  /** Largest shake offset in CSS pixels (vector length), reached at trauma 1. */
  maxShakePx: 6,
  /** Trauma drops by this much per second, so even full trauma is gone in 200 ms. */
  traumaDecay: 5,
  /** Minimum gap between flashes: at most three in any second (WCAG 2.3.1). */
  flashGapMs: 340,
  /** One flash rises and falls over this long. */
  flashMs: 160,
  /** Trauma for each contact. A swish shakes nothing: the net and the flash carry it. */
  trauma: { miss: 0.75, rimIn: 0.5 },
  /** Net: soft and bouncy. Rim: stiff and quick. Units are 1/s^2 and 1/s. */
  net: { stiffness: 170, damping: 8 },
  rim: { stiffness: 900, damping: 22 },
  /** Fixed spring step, so results do not depend on the frame rate. */
  stepMs: 1000 / 240,
} as const;

export interface FeelSample {
  /** Canvas offset in CSS pixels. */
  shakeX: number;
  shakeY: number;
  /** 0..1 swish flash envelope. */
  flash: number;
  /** Extra net depth in door metres (positive stretches down). */
  netStretch: number;
  /** Sideways swing of the net bottom in door metres. */
  netSway: number;
  /** Rim dip in door metres at the contact side (positive is down). */
  rimDip: number;
}

export const REST: FeelSample = Object.freeze({ shakeX: 0, shakeY: 0, flash: 0, netStretch: 0, netSway: 0, rimDip: 0 });

interface Spring {
  x: number;
  v: number;
  k: number;
  c: number;
}

const spring = (o: { stiffness: number; damping: number }): Spring => ({ x: 0, v: 0, k: o.stiffness, c: o.damping });
const resting = (s: Spring): boolean => Math.abs(s.x) < 1e-4 && Math.abs(s.v) < 1e-3;

function stepSpring(s: Spring, dt: number): void {
  // Semi-implicit Euler: stable for these stiffnesses at a 240 Hz step.
  s.v += (-s.k * s.x - s.c * s.v) * dt;
  s.x += s.v * dt;
  if (resting(s)) {
    s.x = 0;
    s.v = 0;
  }
}

/** Smooth, bounded noise in -1..1 (summed sines): no per-frame static. */
function wobble(t: number, a: number, b: number, phase: number): number {
  return (Math.sin(t * a + phase) + Math.sin(t * b + phase * 2.1)) / 2;
}

export interface Feel {
  /** Adds shake trauma (0..1). Ignored with reduced motion. */
  addTrauma(amount: number, now: number): void;
  /** Starts a flash if the rate limit allows; returns whether it started. */
  flash(now: number): boolean;
  /** Velocity kicks in door metres per second. */
  kickNet(stretch: number, sway: number, now: number): void;
  kickRim(dip: number, now: number): void;
  /** Advances to `now` and returns the current values. Call with non-decreasing times. */
  sample(now: number): FeelSample;
  /** True while anything is still moving at `now` (keep drawing frames). */
  busy(now: number): boolean;
  reset(): void;
}

export function createFeel(opts: { reducedMotion: boolean }): Feel {
  let trauma = 0;
  let traumaAt = 0;
  let flashAt = Number.NEGATIVE_INFINITY;
  let clock: number | null = null;
  let acc = 0;
  const net = spring(FEEL.net);
  const sway = spring(FEEL.net);
  const rim = spring(FEEL.rim);

  const advance = (now: number): void => {
    if (clock === null || now < clock) {
      clock = now;
      return;
    }
    acc += Math.min(now - clock, 250); // a stalled tab does not explode the springs
    clock = now;
    const dt = FEEL.stepMs / 1000;
    while (acc >= FEEL.stepMs) {
      stepSpring(net, dt);
      stepSpring(sway, dt);
      stepSpring(rim, dt);
      acc -= FEEL.stepMs;
    }
  };

  const traumaNow = (now: number): number => Math.max(0, trauma - (FEEL.traumaDecay * Math.max(0, now - traumaAt)) / 1000);

  const flashNow = (now: number): number => {
    const u = (now - flashAt) / FEEL.flashMs;
    return u < 0 || u > 1 ? 0 : Math.sin(Math.PI * u);
  };

  return {
    addTrauma(amount, now) {
      if (opts.reducedMotion || !(amount > 0)) return;
      trauma = Math.min(1, traumaNow(now) + amount);
      traumaAt = now;
    },
    flash(now) {
      if (opts.reducedMotion || now - flashAt < FEEL.flashGapMs) return false;
      flashAt = now;
      return true;
    },
    kickNet(stretch, swing, now) {
      advance(now);
      net.v += stretch;
      sway.v += swing;
    },
    kickRim(dip, now) {
      advance(now);
      rim.v += dip;
    },
    sample(now) {
      advance(now);
      const t = traumaNow(now);
      const shake = t * t * FEEL.maxShakePx * Math.SQRT1_2; // per axis, so the vector stays <= max
      const s = now / 1000;
      return {
        shakeX: shake > 0 ? shake * wobble(s, 47, 71, 0.3) : 0,
        shakeY: shake > 0 ? shake * wobble(s, 53, 83, 1.7) : 0,
        flash: flashNow(now),
        netStretch: net.x,
        netSway: sway.x,
        rimDip: rim.x,
      };
    },
    busy(now) {
      return traumaNow(now) > 0 || flashNow(now) > 0 || !resting(net) || !resting(sway) || !resting(rim);
    },
    reset() {
      trauma = 0;
      flashAt = Number.NEGATIVE_INFINITY;
      clock = null;
      acc = 0;
      for (const s of [net, sway, rim]) {
        s.x = 0;
        s.v = 0;
      }
    },
  };
}
