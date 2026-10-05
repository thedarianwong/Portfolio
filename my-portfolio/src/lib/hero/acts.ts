/**
 * The seven acts of the terminal, in the order the webtoon told them:
 * intro, leadership, skills, projects, work experience, close.
 *
 * This replaces the six-beat film config. The difference that matters: an act
 * owns real content of arbitrary height, so act boundaries come from where the
 * section actually sits in the document rather than from a fixed 4s grid.
 */
export interface Act {
  readonly index: number;
  readonly id: string;
  /** Terminal section code, e.g. "02". */
  readonly code: string;
  readonly title: string;
  /** One-line terminal subtitle under the section rule. */
  readonly brief: string;
  /** Accent colour token id, resolved through theme.ts. */
  readonly accent: string;
  /** Canvas formation that runs behind this act. */
  readonly formation: string;
}

export const ACTS: readonly Act[] = [
  {
    index: 0,
    id: 'hero',
    code: '00',
    title: 'DARIAN WONG',
    brief: 'Data & fullstack engineer · Vancouver, BC',
    accent: 'amber',
    formation: 'drift',
  },
  {
    index: 1,
    id: 'profile',
    code: '01',
    title: 'PROFILE',
    brief: 'Who is behind the terminal',
    accent: 'data',
    formation: 'line',
  },
  {
    index: 2,
    id: 'leadership',
    code: '02',
    title: 'LEADERSHIP',
    brief: 'Teams built, people backed',
    accent: 'amber',
    formation: 'network',
  },
  {
    index: 3,
    id: 'skills',
    code: '03',
    title: 'SKILLS',
    brief: 'The stack, by depth',
    accent: 'bull',
    formation: 'bars',
  },
  {
    index: 4,
    id: 'projects',
    code: '04',
    title: 'PROJECTS',
    brief: 'Shipped, and still running',
    accent: 'data',
    formation: 'candles',
  },
  {
    index: 5,
    id: 'experience',
    code: '05',
    title: 'EXPERIENCE',
    brief: 'Production systems, real deadlines',
    accent: 'bull',
    formation: 'pipeline',
  },
  {
    index: 6,
    id: 'contact',
    code: '06',
    title: 'OPEN TO WORK',
    brief: 'Available 2026 · Vancouver or remote',
    accent: 'amber',
    formation: 'drift',
  },
] as const;

export const ACT_COUNT = ACTS.length;

export function actById(id: string): Act | undefined {
  return ACTS.find((a) => a.id === id);
}

/* ---------------------------------------------------------------- timing */

// Timing lives here, not in constants.ts, because constants.ts needs the act
// count -- importing back the other way would be a module cycle, and at init
// ACTS would still be undefined.

import type { HeroState } from './types';

/** Each act owns a fixed slot of the master timeline. */
export const ACT_SECONDS = 4;
export const TOTAL_ACT_SECONDS = ACT_COUNT * ACT_SECONDS;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Which act a timeline position falls in. Clamps out-of-range input. */
export function actIndexAt(t: number): number {
  return clamp(Math.floor(t / ACT_SECONDS), 0, ACT_COUNT - 1);
}

/** Position within the current act, always in [0, ACT_SECONDS). */
export function actLocalTime(t: number): number {
  const clamped = clamp(t, 0, TOTAL_ACT_SECONDS - 1e-9);
  return clamped - actIndexAt(clamped) * ACT_SECONDS;
}

export function createHeroState(): HeroState {
  const w = new Float32Array(ACT_COUNT);
  w[0] = 1;
  return { cam: { x: 0, y: 0, zoom: 1, rot: 0 }, w, t: 0, shot: 0 };
}
