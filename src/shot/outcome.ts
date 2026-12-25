// The shot outcome (FR-3, FR-4): a pure function of the release angle, power and the miss count.
// No randomness, no DOM, no time. A release that looks good (roughly upward, sensible power) scores.
import type { DecideShot, ShotGesture, ShotOutcome } from '../types';

export const SHOT_TUNING = {
  /** Angles are clamped to +-this many radians from straight up. */
  maxAngle: Math.PI / 2,
  /** The power that sends the ball dead centre. */
  idealPower: 0.55,
  /** Half-width of the base make window, in radians either side of straight up. */
  angleWindow: 0.32,
  /** Half-width of the base make window, in power either side of idealPower. */
  powerWindow: 0.32,
  /** Inside this share of the window the ball swishes; the rest of the window rims in. */
  swishShare: 0.55,
  /** The window starts to widen once the visitor has missed this many times. */
  widenAfter: 2,
  /** Each miss from widenAfter on grows the window by this share of its base size. */
  widenStep: 0.35,
  /** The window never grows past this multiple of its base size. */
  widenMax: 2.4,
} as const;

const clamp = (v: number, lo: number, hi: number): number => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

/** Clamped copy of a gesture; non-finite values fall back to straight up with no power. */
export function clampGesture(g: Pick<ShotGesture, 'angle' | 'power'>): { angle: number; power: number } {
  const angle = Number.isFinite(g.angle) ? clamp(g.angle, -SHOT_TUNING.maxAngle, SHOT_TUNING.maxAngle) : 0;
  return { angle, power: clamp(g.power, 0, 1) };
}

/** Window multiple for a miss count: 1 until widenAfter, then grows and never shrinks. */
export function windowScale(misses: number): number {
  const m = Number.isFinite(misses) ? Math.max(0, Math.floor(misses)) : 0;
  if (m < SHOT_TUNING.widenAfter) return 1;
  return Math.min(SHOT_TUNING.widenMax, 1 + SHOT_TUNING.widenStep * (m - SHOT_TUNING.widenAfter + 1));
}

/**
 * Normalised release error: (angle, power) offsets measured in base-window units. Its length is 0
 * for a perfect release and 1 on the edge of the base window. Also gives the miss direction.
 */
export function releaseError(g: Pick<ShotGesture, 'angle' | 'power'>): { side: number; depth: number; size: number } {
  const c = clampGesture(g);
  const side = c.angle / SHOT_TUNING.angleWindow;
  const depth = (c.power - SHOT_TUNING.idealPower) / SHOT_TUNING.powerWindow;
  return { side, depth, size: Math.hypot(side, depth) };
}

function classify(size: number, scale: number): ShotOutcome['result'] {
  const d = size / scale;
  if (d <= SHOT_TUNING.swishShare) return 'swish';
  if (d <= 1) return 'rim-in';
  return 'miss';
}

export const decideShot: DecideShot = (g, misses) => {
  const { size } = releaseError(g);
  const result = classify(size, windowScale(misses));
  const assisted = result !== 'miss' && classify(size, 1) === 'miss';
  return { result, assisted };
};
