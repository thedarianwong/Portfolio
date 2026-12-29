// The Retirement's jerseys (docs/specs/m5-b1-the-retirement.md, section 3): who hangs where, how big, and how the middle
// one is lifted. Pure: arena.ts hangs the coded jerseys from it, retirement.ts paints and dresses them.
import type * as THREE from 'three/webgpu';
import type { Exhibit, RetireLevel } from '../types';
import { JERSEY_LIFT } from '../paths/jerseyLift';

export type HangSlot = 'left' | 'middle' | 'right';

/** Hanging centres, metres: the same numbers as JERSEYS in src/paths/tuning.ts (a test keeps them equal). */
export const HANG = {
  left: { x: -2.9, y: 9.9, z: -11.3 },
  middle: { x: 0, y: 9.9, z: -10 },
  right: { x: 2.9, y: 9.9, z: -11.3 },
} as const;

/** The jersey at twice the model's scale: 2.2 x 3.0 m. */
export const JERSEY_SIZE = { w: 2.2, h: 3 } as const;
/** The model and the coded silhouette are about 1.1 x 1.5 m. */
export const JERSEY_SCALE = 2;

export interface RetireSlot {
  id: string;
  slot: HangSlot;
  x: number;
  y: number;
  z: number;
  /** The exhibit's jersey and trim colours, and its words. */
  jersey: string;
  trim: string;
  lettering: string;
  number: string;
}

const yearOf = (e: Exhibit): number => Number(/\d{4}/.exec(e.year)?.[0] ?? 0);

/**
 * The highest number hangs in the middle; the others go left, right, left, right, outwards, oldest first.
 * A fourth school needs no code; it just hangs further out.
 */
export function retireSlots(exhibits: readonly Exhibit[]): RetireSlot[] {
  const list = exhibits.filter((e) => e.room === 'education');
  const num = (e: Exhibit): number => Number(e.number ?? 0);
  const top = [...list].sort((a, b) => num(b) - num(a))[0];
  const others = list.filter((e) => e !== top).sort((a, b) => yearOf(a) - yearOf(b));
  const make = (e: Exhibit, slot: HangSlot, at: { x: number; y: number; z: number }): RetireSlot => ({
    id: e.id,
    slot,
    ...at,
    jersey: e.jersey ?? '#444',
    trim: e.trim ?? '#fff',
    lettering: e.lettering ?? '',
    number: e.number ?? '',
  });
  const out: RetireSlot[] = top ? [make(top, 'middle', HANG.middle)] : [];
  others.forEach((e, i) => {
    const left = i % 2 === 0;
    const out_ = Math.floor(i / 2);
    const base = left ? HANG.left : HANG.right;
    out.push(make(e, left ? 'left' : 'right', { ...base, x: base.x + (left ? -1 : 1) * out_ * 2.9 }));
  });
  return out;
}

/**
 * The lift of the middle jersey: `retire:rise` 0 to 0.9 is the bar's height from `barFrom` (the hem 0.8 m above the floor) to 11.4 m, evenly;
 * 0.9 to 1 the settle. The start height is camera-dev's one number, JERSEY_LIFT.barFrom.
 */
export const LIFT = { barFrom: JERSEY_LIFT.barFrom, barTo: 11.4, top: 0.9, bounce: 0.06, swing: 4, sway: 1.2 } as const;

export interface LiftPose {
  /** Height of the bar the jersey hangs from (its top edge), with the bounce. */
  bar: number;
  /** Swing about the bar, radians: a little sway on the way up, then the settle. */
  swing: number;
}

const RAD = Math.PI / 180;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Everything from the level alone, so a seek repeats. */
export function liftPose(rise: number): LiftPose {
  const r = Math.min(1, Math.max(0, rise));
  const climb = Math.min(r, LIFT.top) / LIFT.top;
  const bar = LIFT.barFrom + (LIFT.barTo - LIFT.barFrom) * climb;
  // On the way up: a small sway, in and out with the pull, its rhythm following the height.
  const sway = LIFT.sway * RAD * Math.sin(bar * 1.5) * smooth(0, 0.12, climb) * (1 - smooth(0.8, 1, climb));
  // The settle: a 6 cm bounce and a 4 degree swing that die away before the end.
  const t = r > LIFT.top ? (r - LIFT.top) / (1 - LIFT.top) : 0;
  const decay = (1 - t) * (1 - t);
  return {
    bar: bar + LIFT.bounce * decay * Math.sin(t * Math.PI * 3),
    swing: sway + LIFT.swing * RAD * decay * Math.sin(t * Math.PI * 2.5),
  };
}

/** The other two sway very slightly as their light finds them: a function of their level, 0 at both ends. */
export function swayOf(level: number): number {
  const l = Math.min(1, Math.max(0, level));
  return 0.9 * RAD * Math.sin(l * Math.PI * 3) * (1 - l) * smooth(0, 0.15, l);
}

/** The lowest point of a hanging jersey (its hem corner), metres: bar, swing and the jersey's 3.0 x 2.2 m. */
export function lowestPoint(pose: LiftPose): number {
  return pose.bar - JERSEY_SIZE.h * Math.cos(pose.swing) - (JERSEY_SIZE.w / 2) * Math.abs(Math.sin(pose.swing));
}

/** Bars and ropes: the bar is 2.4 m wide, the ropes go from its ends up to the front beam. */
export const ROPE = { barHalf: 1.2, ropeX: 1.0, topY: 11.85, topZ: -11.3, thick: 0.045 } as const;

export const RETIRE_LEVELS: readonly RetireLevel[] = ['retire:left', 'retire:right', 'retire:middle', 'retire:spot', 'retire:rise'];
export const isRetireLevel = (l: string): l is RetireLevel => (RETIRE_LEVELS as readonly string[]).includes(l);
/** At rest: the standing court (every jersey on its own level, no spotlight, the middle one up). */
export const RETIRE_REST: Record<RetireLevel, number> = { 'retire:left': 1, 'retire:right': 1, 'retire:middle': 1, 'retire:spot': 0, 'retire:rise': 1 };

/** The spotlight's source, on the roof ring behind the visitor. */
export const SPOT_AT = { x: 0, y: 12, z: 14 } as const;

/** A jersey on its bar: the hang group (origin at the top edge), the coded shape in it, and the node that is its own light level. */
export interface Hang {
  slot: RetireSlot;
  group: THREE.Group;
  coded: THREE.Mesh;
  /** Its own level node (at most 1). */
  level: unknown;
  /** The spotlight's extra light on it (the `retire:spot` node), the middle jersey only. */
  boost?: unknown;
}

/** What the lazy retirement chunk gets to dress the jerseys with. */
export interface RetireDress {
  model: THREE.Object3D;
  hangs: readonly Hang[];
  /** The `retire:spot` uniform. */
  spot: unknown;
  /** The court's group (the cone goes in it) and the reveal uniforms. */
  group: THREE.Group;
  reveal: unknown;
  /** The rafter beams: bars and ropes join their mesh (one draw). */
  beams: THREE.Mesh;
}
