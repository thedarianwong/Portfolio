// The Film room's tape (M5): real geometry around a fixed eye that flattens onto the screen along the eye's own
// lines of sight. Pure numbers and maths, no three.js import; rooms/researchTape.ts builds the meshes and the shader.
import type { Vec3 } from '../types';

export const TAPE = {
  /** Where the camera stands while the tape plays, in the room's own coordinates. Tape height 3.5 m = 2.65 m here. */
  eye: { x: 0, y: 2.65, z: -3.9 } as Vec3,
  /** The tape's floor sits this far below the room's floor, so the eye is 3.5 m above it. */
  floorDrop: 0.85,
  /** The screen in the end wall: its centre height is the eye's, so the frozen picture is centred on the camera. */
  screen: { z: -6, width: 4, height: 2.25 },
  /** The flattened tape sits this far behind the opening; the wall masks what overflows it. */
  behind: 0.02,
  /** Nothing of the tape is nearer to the eye than this along the view direction. */
  minAhead: 0.2,
  /** Court metres that slide under the runner (room:move:1). */
  slide: 11,
} as const;

/** The plane the tape flattens onto. */
export const FLAT_Z = TAPE.screen.z - TAPE.behind;
export const FLOOR_Y = -TAPE.floorDrop;

/** Central projection from the eye onto the flat plane. Every point must be at least `minAhead` in front of the eye. */
export function flattenPoint(p: Vec3): Vec3 {
  const rx = p.x - TAPE.eye.x;
  const ry = p.y - TAPE.eye.y;
  const rz = p.z - TAPE.eye.z;
  const k = (FLAT_Z - TAPE.eye.z) / rz;
  return { x: TAPE.eye.x + rx * k, y: TAPE.eye.y + ry * k, z: FLAT_Z };
}

/** True when the tape may show the point: in front of the eye by at least `minAhead`. */
export function isAhead(p: Vec3): boolean {
  return TAPE.eye.z - p.z >= TAPE.minAhead - 1e-9;
}

/** The share of 0..1 `level` that has passed `from`..`to`, eased. Used for the runner's jump. */
export function ramp(level: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (level - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** The one white flash of room:spot:1: 0 at both ends, 1 in the middle, so a level of 1 (finished) shows none. */
export function flashOf(level: number): number {
  return Math.sin(Math.PI * Math.min(1, Math.max(0, level)));
}

/** Court markings, in court metres: x across, z along from the baseline (0) toward the camera. FIBA-ish. */
export const COURT = {
  halfWidth: 7.5,
  laneHalf: 2.45,
  freeThrow: 5.8,
  circle: 1.8,
  arcRadius: 6.75,
  arcCentre: 1.575,
  arcStraightHalf: 6.6,
  halfCourt: 14,
  /** The board stands this far inside the baseline. */
  boardIn: 1.2,
} as const;
