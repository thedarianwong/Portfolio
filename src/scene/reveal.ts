// Reveal lighting (M3): which part of the court each RevealLight drives, and how the four house
// sections blend across the court. Pure, no three.js; arena.ts builds the matching shader nodes.
import type { RevealLight, RoomId } from '../types';

export const REVEAL_LIGHTS: readonly RevealLight[] = [
  'house:1', 'house:2', 'house:3', 'house:4',
  'jumbotron', 'rafters',
  'sign:projects', 'sign:work', 'sign:research', 'sign:press',
  'crowd',
];

export const HOUSE_LIGHTS = ['house:1', 'house:2', 'house:3', 'house:4'] as const;

/** Metres either side of the court's centre lines over which neighbouring sections blend. */
export const HOUSE_BLEND = 1.5;

/** What a material on the court belongs to: a house section by position, or one named light. */
/** `own`: the effect shader reads the level uniforms itself (beams, lamps, ribbons, crowd), so no mask. */
export type RevealPart = { kind: 'house' } | { kind: 'own' } | { kind: 'light'; light: Exclude<RevealLight, `house:${string}`> };

export type RevealLevels = Record<RevealLight, number>;

export type SignRoom = Extract<RoomId, 'projects' | 'work' | 'research' | 'press'>;

export function signLight<R extends SignRoom>(room: R): `sign:${R}` {
  return `sign:${room}`;
}

/** Levels are 0..1; anything else clamps, and NaN reads as dark. */
export function clampLevel(level: number): number {
  return Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
}

/** Every light at the same level. Lit (1) is the default after init. */
export function uniformLevels(level = 1): RevealLevels {
  return Object.fromEntries(REVEAL_LIGHTS.map((l) => [l, clampLevel(level)])) as RevealLevels;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * House section weights at a court position (x along the length, z across; origin at centre
 * court). Sections go clockwise from the north-west: 1 NW, 2 NE, 3 SE, 4 SW. Weights sum to 1.
 */
export function houseWeights(x: number, z: number): [number, number, number, number] {
  const sx = smoothstep(-HOUSE_BLEND, HOUSE_BLEND, x);
  const sz = smoothstep(-HOUSE_BLEND, HOUSE_BLEND, z);
  return [(1 - sx) * (1 - sz), sx * (1 - sz), sx * sz, (1 - sx) * sz];
}

/** Brightness multiplier for a part at a court position: the CPU mirror of the shader mask. */
export function partLevel(part: RevealPart, levels: RevealLevels, x: number, z: number): number {
  if (part.kind === 'light') return levels[part.light];
  if (part.kind === 'own') return 1;
  const w = houseWeights(x, z);
  return HOUSE_LIGHTS.reduce((sum, l, i) => sum + (w[i] as number) * levels[l], 0);
}
