// Walk-in lighting (M4): the WalkLight list, its default levels and the pure curves that arena.ts
// mirrors as shader nodes. No three.js import.
import type { RoomMove, WalkLight } from '../types';
import { clampLevel } from './reveal';

export const WALK_LIGHTS: readonly WalkLight[] = [
  'tunnel',
  'room:fill', 'room:key', 'room:rise', 'room:drape',
  'room:spot:1', 'room:spot:2', 'room:spot:3',
];

export type WalkLevels = Record<WalkLight, number>;

/** Every walk light at the same level. Lit (1) is the default after init, so the court and deep links look as before. */
export function uniformWalkLevels(level = 1): WalkLevels {
  return Object.fromEntries(WALK_LIGHTS.map((l) => [l, clampLevel(level)])) as WalkLevels;
}

export function isWalkLight(light: string): light is WalkLight {
  return (WALK_LIGHTS as readonly string[]).includes(light);
}

/** Level at which the strips reach the corridor's far end; the far-end glow returns only above it. */
export const TUNNEL_STRIPS_FULL = 0.95;
/** Softness of the strip front, as a share of the corridor's length. */
export const TUNNEL_FRONT = 0.15;

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

/**
 * Share of a corridor light strip that is lit at `far` (0 at the mouth, 1 at the far end) for a tunnel
 * level. Strips light from the mouth inward and reach the end at TUNNEL_STRIPS_FULL. Exactly 1 at level 1.
 */
export function stripLit(far: number, level: number): number {
  const front = clamp01(level / TUNNEL_STRIPS_FULL);
  return clamp01((front * (1 + TUNNEL_FRONT) - far) / TUNNEL_FRONT);
}

/** The far-end glow: 0 up to TUNNEL_STRIPS_FULL, then smoothly to exactly 1 at level 1. */
export function endGlow(level: number): number {
  const t = clamp01((level - TUNNEL_STRIPS_FULL) / (1 - TUNNEL_STRIPS_FULL));
  return t * t * (3 - 2 * t);
}

export const ROOM_MOVES: readonly RoomMove[] = ['room:move:1', 'room:move:2', 'room:move:3'];

export type MoveLevels = Record<RoomMove, number>;

/** Every move at the same level. 1 (finished) is the default after init, so deep links show the finished room. */
export function uniformMoveLevels(level = 1): MoveLevels {
  return Object.fromEntries(ROOM_MOVES.map((m) => [m, clampLevel(level)])) as MoveLevels;
}

export function isRoomMove(light: string): light is RoomMove {
  return (ROOM_MOVES as readonly string[]).includes(light);
}
