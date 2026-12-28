// Where the standing visitor looks in the Locker room (M5): the wide end view, and for tall screens (or more lockers than
// one wide view holds) a stop per exhibit locker plus the middle. Pure: no three.js import.
import type { CameraPose, Exhibit, RoomStop, Vec3 } from '../types';
import { project } from './frame';
import { PLACE_ORIGIN } from './layout';
import { bayPoint, LOCKER_RING, lockerBays, type LockerBay } from './lockerLayout';
import { END_FRAMES, END_FRAMES_TALL, EYE_HEIGHT } from './rig';

/** Eyes on the ring, 1.25 m up, lens 56: the same position for every stop (spec, "Turning the head"). */
export const STOP_LENS = 56;
export const STOP_TARGET_Y = 1.25;
/** On a wide screen every exhibit locker must sit inside this share of the width and the full height. */
export const WIDE_FIT = 0.9;

const ORIGIN = PLACE_ORIGIN.work;

/** The stop that faces `bay` (0 is the middle), in scene coordinates. */
export function stopPose(bay: number): CameraPose {
  const p = bayPoint(bay);
  return {
    position: { x: ORIGIN.x, y: EYE_HEIGHT, z: ORIGIN.z },
    target: { x: ORIGIN.x + p.x, y: STOP_TARGET_Y, z: ORIGIN.z + p.z },
    fov: STOP_LENS,
  };
}

/** The four corners of a locker's open face, in scene coordinates (local to the room plus its origin). */
export function faceCorners(bay: number, origin: Vec3 = ORIGIN): Vec3[] {
  const p = bayPoint(bay);
  const half = LOCKER_RING.bayWidth / 2;
  const tx = Math.cos(p.angle);
  const tz = Math.sin(p.angle);
  const corner = (side: number, y: number): Vec3 => ({ x: origin.x + p.x + tx * half * side, y, z: origin.z + p.z + tz * half * side });
  return [corner(-1, 0), corner(1, 0), corner(1, LOCKER_RING.height), corner(-1, LOCKER_RING.height)];
}

/** Whether a locker's face is fully in a view: inside `share` of the width and all of the height. */
export function faceInView(pose: CameraPose, aspect: number, bay: number, share = 1): boolean {
  return faceCorners(bay).every((c) => {
    const n = project(pose, aspect, c);
    return n.depth > 0 && Math.abs(n.x) <= share && Math.abs(n.y) <= 1;
  });
}

/** True when the wide end pose shows every exhibit locker (so no turning is needed). */
export function wideFits(bays: readonly LockerBay[], aspect: number): boolean {
  const pose = END_FRAMES.work;
  return bays.every((b) => faceInView(pose, aspect, b.bay, WIDE_FIT));
}

/** The whole locker, header plate included: the top of its frame. */
export const LOCKER_TOP = 2.6;
/** On a wide screen a locker stop fills this share of the half height. */
export const WIDE_FILL = 0.75;
const WIDE_LENS_MAX = 60;

/**
 * The stop that faces `bay` on a window at least as wide as tall: the eyes stay where the walk-in ended (END_FRAMES.work), so
 * the visitor turns on the spot. The lens is chosen so the whole locker, plate included, fills WIDE_FILL of the height.
 */
export function widePose(bay: number): CameraPose {
  const end = END_FRAMES.work;
  const p = bayPoint(bay);
  const at = { x: ORIGIN.x + p.x, y: LOCKER_TOP / 2, z: ORIGIN.z + p.z };
  const d = Math.hypot(at.x - end.position.x, at.y - end.position.y, at.z - end.position.z);
  const fov = Math.min(WIDE_LENS_MAX, Math.max(STOP_LENS * 0.3, (2 * Math.atan(LOCKER_TOP / 2 / (WIDE_FILL * d)) * 180) / Math.PI));
  return { position: { ...end.position }, target: at, fov: Math.round(fov * 10) / 10 };
}

/**
 * Left to right: one stop per exhibit locker and the middle (id null). Empty for a wide screen that shows everything, and
 * when there are no lockers. From an aspect of 1 up the eyes stay at the walk-in's end position and the middle is exactly
 * END_FRAMES.work; below 1 the phone's poses are used.
 */
export function lockerStops(exhibits: readonly Exhibit[], aspect: number): RoomStop[] {
  const bays = lockerBays(exhibits);
  if (bays.length === 0) return [];
  const wide = aspect >= 1;
  if (wide && wideFits(bays, aspect)) return [];
  const stops: Array<{ bay: number; id: string | null }> = [{ bay: 0, id: null }, ...bays.map((b) => ({ bay: b.bay, id: b.id }))];
  stops.sort((a, b) => a.bay - b.bay);
  const middle = (wide ? END_FRAMES.work : END_FRAMES_TALL.work) as CameraPose;
  return stops.map((s) => ({ id: s.id, pose: s.bay === 0 ? { position: { ...middle.position }, target: { ...middle.target }, fov: middle.fov } : wide ? widePose(s.bay) : stopPose(s.bay) }));
}
