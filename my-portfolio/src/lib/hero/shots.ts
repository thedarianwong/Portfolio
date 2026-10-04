import { SCROLL_VH, SHOT_COUNT, SHOT_SECONDS, TOTAL_SECONDS } from './constants';
import type { HeroState, Shot } from './types';

/**
 * The six shots, in scroll order. Copy is quoted from the monologues in
 * src/data/story.ts so the hero retells the webtoon's script rather than
 * inventing a second one -- two lines are compressed to fit a 4s shot.
 */
export const SHOTS: readonly Shot[] = [
  {
    index: 0,
    id: 'noise',
    chapterId: 'prologue',
    title: 'NOISE',
    start: 0,
    lineA: 'Everyone else sees a skyline.',
    lineB: 'I see a pattern about to break.',
    emphasis: 'pattern',
  },
  {
    index: 1,
    id: 'line',
    chapterId: 'origins',
    title: 'THE LINE',
    start: SHOT_SECONDS,
    lineA: 'Everyone thinks this is gambling.',
    lineB: "It's just another pipeline.",
    emphasis: 'pipeline',
  },
  {
    index: 2,
    id: 'guild',
    chapterId: 'guild',
    title: 'THE GUILD',
    start: 2 * SHOT_SECONDS,
    lineA: 'Two first-years, no script.',
    lineB: 'Fifty became ten I had to actually lead.',
    emphasis: 'lead',
  },
  {
    index: 3,
    id: 'training',
    chapterId: 'training',
    title: 'TRAINING ARC',
    start: 3 * SHOT_SECONDS,
    lineA: 'Nobody posts this part.',
    lineB: 'Every bar on this chart cost hours nobody clocked.',
    emphasis: 'nobody clocked',
  },
  {
    index: 4,
    id: 'pipeline',
    chapterId: 'side-quests',
    // The only shot spanning two chapters -- the internal orange -> red fade
    // is what sells the escalation from side projects to real stakes.
    chapterIdEnd: 'boss-battles',
    title: 'THE PIPELINE',
    start: 4 * SHOT_SECONDS,
    lineA: 'Raw in, clean out.',
    lineB: "This one's still in flight.",
    emphasis: 'in flight',
  },
  {
    index: 5,
    id: 'present',
    chapterId: 'present-day',
    title: 'PRESENT DAY',
    start: 5 * SHOT_SECONDS,
    lineA: 'Darian Wong',
    lineB: "Still leveling up. Open to what's next.",
    emphasis: 'leveling up',
  },
] as const;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Which shot a timeline position falls in. Clamps out-of-range input. */
export function shotIndexAt(t: number): number {
  const raw = Math.floor(t / SHOT_SECONDS);
  return clamp(raw, 0, SHOT_COUNT - 1);
}

/** Position within the current shot, always in [0, SHOT_SECONDS). */
export function shotLocalTime(t: number): number {
  const clamped = clamp(t, 0, TOTAL_SECONDS - 1e-9);
  return clamped - shotIndexAt(clamped) * SHOT_SECONDS;
}

/** Inverse of the pair above. */
export function absoluteTime(shot: number, local: number): number {
  return shot * SHOT_SECONDS + local;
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

export function createHeroState(): HeroState {
  const w = new Float32Array(SHOT_COUNT);
  w[0] = 1;
  return {
    cam: { x: 0, y: 0, zoom: 1, rot: 0 },
    w,
    t: 0,
    shot: 0,
    bg: '#0d0a1a',
  };
}
