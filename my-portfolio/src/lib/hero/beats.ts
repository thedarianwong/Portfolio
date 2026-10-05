import { SCROLL_VH, SHOT_COUNT, SHOT_SECONDS, TOTAL_SECONDS } from './constants';
import { BEAT_FIELDS } from './theme';
import type { HeroState } from './types';

export interface BeatCaption {
  /** Lands at LAND_A. */
  a: string;
  /** Lands at LAND_B. */
  b: string;
  /** The one phrase in `b` set in Fraunces italic. Must occur in `b`. */
  emphasis: string;
}

export interface Beat {
  readonly index: number;
  readonly id: string;
  readonly title: string;
  /** Absolute timeline seconds this beat begins. */
  readonly start: number;
  /** Field colour id, resolved through theme.ts. */
  readonly field: string;
  /** Which canvas formation this beat renders. */
  readonly formation: string;
  /** Caption box side. Alternates, so the eye is never parked in one place. */
  readonly align: 'left' | 'right';
  readonly caption: BeatCaption;
}

/**
 * The ad, in product-launch order: hook, problem, product, specs, proof, close.
 *
 * Copy rules worth keeping when this gets revised:
 *  - No hardcoded counts ("six languages", "four employers"). The bars and the
 *    pipeline render the real numbers from content.ts; prose that repeats them
 *    goes stale the moment the JSON changes.
 *  - Caption lines stay under 64 characters. Long lines force small type, and
 *    small type is what makes an ad read as a dashboard.
 */
export const BEATS: readonly Beat[] = [
  {
    index: 0,
    id: 'hook',
    title: 'HOOK',
    start: 0,
    field: 'paper',
    formation: 'drift',
    align: 'left',
    caption: {
      a: 'DARIAN WONG',
      b: 'Data engineer. Vancouver. Available 2026.',
      emphasis: 'Available 2026',
    },
  },
  {
    index: 1,
    id: 'problem',
    title: 'PROBLEM',
    start: SHOT_SECONDS,
    field: 'red',
    formation: 'noise',
    align: 'right',
    caption: {
      a: "Most companies can't read their own data.",
      b: 'The signal is in there. Nobody can find it.',
      emphasis: 'Nobody can find it',
    },
  },
  {
    index: 2,
    id: 'product',
    title: 'PRODUCT',
    start: 2 * SHOT_SECONDS,
    field: 'blue',
    formation: 'line',
    align: 'left',
    caption: {
      a: 'This one finds it.',
      b: 'Raw tables in. Decisions out.',
      emphasis: 'Decisions out',
    },
  },
  {
    index: 3,
    id: 'specs',
    title: 'SPECS',
    start: 3 * SHOT_SECONDS,
    field: 'amber',
    formation: 'bars',
    align: 'right',
    caption: {
      a: 'Specifications.',
      b: 'Built end to end, not bolted together.',
      emphasis: 'end to end',
    },
  },
  {
    index: 4,
    id: 'proof',
    title: 'PROOF',
    start: 4 * SHOT_SECONDS,
    field: 'green',
    formation: 'pipeline',
    align: 'left',
    caption: {
      a: 'Already shipping.',
      b: 'Transit, public sector, finance. In production.',
      emphasis: 'In production',
    },
  },
  {
    index: 5,
    id: 'close',
    title: 'CLOSE',
    start: 5 * SHOT_SECONDS,
    field: 'paper',
    formation: 'drift',
    align: 'right',
    caption: {
      a: 'Open to data & software engineering roles.',
      b: "Vancouver, or remote. Let's talk.",
      emphasis: "Let's talk",
    },
  },
] as const;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Which beat a timeline position falls in. Clamps out-of-range input. */
export function beatIndexAt(t: number): number {
  const raw = Math.floor(t / SHOT_SECONDS);
  return clamp(raw, 0, SHOT_COUNT - 1);
}

/** Position within the current beat, always in [0, SHOT_SECONDS). */
export function beatLocalTime(t: number): number {
  const clamped = clamp(t, 0, TOTAL_SECONDS - 1e-9);
  return clamped - beatIndexAt(clamped) * SHOT_SECONDS;
}

/** Inverse of the pair above. */
export function absoluteTime(beat: number, local: number): number {
  return beat * SHOT_SECONDS + local;
}

/**
 * Scroll offset in px for a timeline position. The scrollable distance is
 * (SCROLL_VH - 100)vh because the last viewport-height of the container is
 * what's on screen when the timeline ends.
 */
export function scrollPxFor(t: number, viewportH: number): number {
  const distance = ((SCROLL_VH - 100) / 100) * viewportH;
  return (clamp(t, 0, TOTAL_SECONDS) / TOTAL_SECONDS) * distance;
}

export function fieldForBeat(index: number): string {
  return BEAT_FIELDS[clamp(Math.floor(index), 0, SHOT_COUNT - 1)];
}

export function createHeroState(): HeroState {
  const w = new Float32Array(SHOT_COUNT);
  w[0] = 1;
  return {
    cam: { x: 0, y: 0, zoom: 1, rot: 0 },
    w,
    t: 0,
    shot: 0,
  };
}
