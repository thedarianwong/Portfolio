// The Locker room's ring (M5): bays, door and which exhibit stands where. Pure, no three import. Loaded with the room's own
// chunk (src/scene/rooms/work.ts), not with the main scene chunk.
import type { Exhibit } from '../types';
import type { Slot } from './layout';

/**
 * The Locker room is a ring (M5, docs/specs/m5-a-locker-film.md). Bay 0 is straight ahead (-z), negative bays are on the
 * left, positive on the right. Locker faces stand at `radius`; each bay is 360/28 degrees and 1.04 m wide at the face.
 */
export const LOCKER_RING = {
  radius: 4.6,
  bays: 28,
  bayWidth: 1.04,
  height: 2.2,
  depth: 0.55,
  ceiling: 3.2,
  /** The three bays behind the visitor, replaced by the flat wall with the door. */
  doorBays: [13, 14, 15] as readonly number[],
  /** Beyond this many exhibits on a side the extra ones are only in the page's list. */
  maxPerSide: 10,
} as const;
export const BAY_ANGLE = (Math.PI * 2) / LOCKER_RING.bays;

/** Door wall and hallway, local metres (spec table). */
export const LOCKER_DOOR = { wallZ: 4.34, opening: { width: 1.2, height: 2.2 }, hingeX: -0.6, hall: { width: 2.4, height: 2.7, farZ: 12 } } as const;

export interface BayPoint {
  /** Radians from straight ahead toward +x. */
  angle: number;
  x: number;
  z: number;
  /** Rotation about Y that turns a locker's local +z (its open face) to the middle of the room. */
  rotY: number;
}

export function bayPoint(bay: number): BayPoint {
  const angle = bay * BAY_ANGLE;
  return { angle, x: LOCKER_RING.radius * Math.sin(angle), z: -LOCKER_RING.radius * Math.cos(angle), rotY: -angle };
}

export interface LockerBay extends Slot {
  /** Negative: work, left. Positive: leadership, right. */
  bay: number;
  side: 'work' | 'leadership';
  /** The one whose nameplate slides in during the walk-in. */
  plate: boolean;
}

/** The work exhibit whose plate slides in: the first with status Current, otherwise the first. Undefined without work exhibits. */
export function plateExhibit(exhibits: readonly Exhibit[]): Exhibit | undefined {
  const work = exhibits.filter((e) => e.room === 'work' && (e.wall ?? 'work') === 'work');
  return work.find((e) => e.status === 'Current') ?? work[0];
}

/**
 * Where each exhibit locker stands, left to right. Work takes bays -1, -2 ... going left, the plate exhibit always -1 and
 * the rest in data order; leadership takes 1, 2 ... in data order. The first of each side is the nearest the middle.
 */
export function lockerBays(exhibits: readonly Exhibit[]): LockerBay[] {
  const list = exhibits.filter((e) => e.room === 'work');
  const plate = plateExhibit(exhibits);
  const work = list.filter((e) => (e.wall ?? 'work') === 'work');
  const lead = list.filter((e) => e.wall === 'captain');
  const orderedWork = plate ? [plate, ...work.filter((e) => e !== plate)] : work;
  const make = (e: Exhibit, bay: number, side: LockerBay['side']): LockerBay => {
    const p = bayPoint(bay);
    return { id: e.id, x: p.x, y: 0, z: p.z, rotY: p.rotY, bay, side, plate: e === plate };
  };
  const max = LOCKER_RING.maxPerSide;
  return [
    ...orderedWork.slice(0, max).map((e, i) => make(e, -(i + 1), 'work')),
    ...lead.slice(0, max).map((e, i) => make(e, i + 1, 'leadership')),
  ].sort((a, b) => a.bay - b.bay);
}

/** Exhibits that do not fit on the ring: only the page's "In this room" list shows them. */
export function lockerOverflow(exhibits: readonly Exhibit[]): string[] {
  const placed = new Set(lockerBays(exhibits).map((b) => b.id));
  return exhibits.filter((e) => e.room === 'work' && !placed.has(e.id)).map((e) => e.id);
}
