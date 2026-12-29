// The three rafters jerseys for the path tests: size and places from scene-dev's src/scene/retireLayout.ts, the
// lift from docs/specs/m5-b1-the-retirement.md (notes on the rough version).
import { HANG, JERSEY_SIZE } from '../../src/scene/retireLayout';
import type { Vec3 } from '../../src/types';

export type Hung = 'left' | 'middle' | 'right';
/** Metres: the size of a jersey, and its centre when it hangs. */
export const SIZE = JERSEY_SIZE;
export const HANGING: Readonly<Record<Hung, Vec3>> = HANG;
/** SFU 26 hangs whole from a bar at 3.8 m, clear of the floor. It is up at `retire:rise` 0.9. */
export const LIFT = { bar: 3.8, top: 0.9 } as const;

/** Metres the bar has gone up at a `retire:rise` level. */
export const climbed = (rise: number): number => (HANGING.middle.y + SIZE.h / 2 - LIFT.bar) * Math.min(1, rise / LIFT.top);

/** The top and bottom of SFU 26 at a `retire:rise` level. */
export function shown(rise: number): { top: number; bottom: number } {
  const top = LIFT.bar + climbed(rise);
  return { top, bottom: top - SIZE.h };
}

/** The four corners of a jersey where it hangs, or of the middle one on its way up. */
export function corners(which: Hung, rise = 1): Vec3[] {
  const { x, z } = HANGING[which];
  const { top, bottom } = which === 'middle' ? shown(rise) : { top: HANGING[which].y + SIZE.h / 2, bottom: HANGING[which].y - SIZE.h / 2 };
  return [-SIZE.w / 2, SIZE.w / 2].flatMap((dx) => [bottom, top].map((y) => ({ x: x + dx, y, z })));
}
