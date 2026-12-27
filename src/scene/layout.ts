// Pure slot layout from exhibits (no three import). Coordinates are local to the place's group.
import type { Category, Exhibit, PlaceId, Vec3 } from '../types';

/** Where each place's group sits in the one scene graph. Rooms are far apart so they never overlap. */
export const PLACE_ORIGIN: Record<PlaceId, Vec3> = {
  court: { x: 0, y: 0, z: 0 },
  education: { x: 0, y: 0, z: 0 },
  personal: { x: 0, y: 0, z: 0 },
  projects: { x: -80, y: 0, z: 0 },
  work: { x: 80, y: 0, z: 0 },
  research: { x: 0, y: 0, z: 80 },
  press: { x: 0, y: 0, z: -80 },
};

/** Education and personal are regions of the court, so they share its group. */
export type GroupId = 'court' | 'projects' | 'work' | 'research' | 'press';

export function groupOf(place: PlaceId): GroupId {
  return place === 'education' || place === 'personal' ? 'court' : place;
}

export const ROOM_SIZE = { width: 10, depth: 16, height: 4.2 } as const;

/** The Walk of Fame hall (M4 spec): z runs 18 to -18, so the far wall is at z = -18. */
export const HALL_SIZE = { width: 14, depth: 36, height: 12 } as const;
/** Five column pairs at x = +-5, three banner pairs at x = +-2.6 (hanging y 8.5 to 5.0, closer to the carpet since the round 1 notes), a carpet 3.2 wide. */
export const HALL_COLUMN_X = 5;
export const HALL_COLUMN_Z: readonly number[] = [12, 6, 0, -6, -12];
export const HALL_BANNER = { x: 2.6, z: [6, -3, -12] as readonly number[], width: 1.8, top: 8.5, bottom: 5.0 } as const;
export const HALL_CARPET_WIDTH = 3.2;

export interface Slot {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Rotation about Y so the slot faces the room. */
  rotY: number;
}

export const FRAME_CATEGORIES: readonly Category[] = ['real-consumers', 'data', 'software'];

/** Education jerseys hang from the court rafters, staggered in depth. */
export function jerseySlots(exhibits: readonly Exhibit[]): Slot[] {
  const list = exhibits.filter((e) => e.room === 'education');
  const gap = 2.6;
  return list.map((e, i) => ({
    id: e.id,
    x: (i - (list.length - 1) / 2) * gap,
    y: 9,
    z: -4.5 - (i % 2) * 1.6,
    rotY: 0,
  }));
}

export interface LockerSlots {
  work: Slot[];
  captain: Slot[];
}

/** Two walls of lockers facing the aisle. Exhibits without a wall go on the work wall. */
export function lockerSlots(exhibits: readonly Exhibit[]): LockerSlots {
  const list = exhibits.filter((e) => e.room === 'work');
  // Lockers run from z = 2 down to z = -6, in front of the standing camera.
  const onWall = (wall: 'work' | 'captain', x: number, rotY: number): Slot[] => {
    const on = list.filter((e) => (e.wall ?? 'work') === wall);
    const step = on.length > 1 ? Math.min(1.6, 8 / (on.length - 1)) : 0;
    return on.map((e, i) => ({ id: e.id, x, y: 0, z: 2 - i * step, rotY }));
  };
  return {
    work: onWall('work', -4.3, Math.PI / 2),
    captain: onWall('captain', 4.3, -Math.PI / 2),
  };
}

export const TAPE_COLUMNS = 4;
export const TAPE_ROW_HEIGHT = 0.95;

/** Tapes on the back-wall shelf, TAPE_COLUMNS per row. */
export function tapeSlots(exhibits: readonly Exhibit[]): Slot[] {
  return exhibits
    .filter((e) => e.room === 'research')
    .map((e, i) => ({
      id: e.id,
      x: ((i % TAPE_COLUMNS) - (TAPE_COLUMNS - 1) / 2) * 1.15,
      y: 0.85 + Math.floor(i / TAPE_COLUMNS) * TAPE_ROW_HEIGHT,
      z: -7.2,
      rotY: 0,
    }));
}

/** Frame sizes in metres: the centre frame is the biggest. */
export const FRAME_SIZE = { side: { width: 2.4, height: 3.4 }, centre: { width: 2.8, height: 4.0 } } as const;
/** Frames sit on the far wall, 3.3 m apart, centred at the camera's end target height. */
export const FRAME_Z = -17.4;
export const FRAME_Y = 3.4;
export const FRAME_GAP = 3.3;

/** Left, right, then the centre frame: room:spot:1, :2 and :3. */
export type FrameSpot = 1 | 2 | 3;

export interface FrameSlot extends Slot {
  category: Category;
  width: number;
  height: number;
  /** Which room:spot level lights this frame. */
  spot: FrameSpot;
}

/** The three Walk of Fame frames on the far wall, left to right: Real Consumers, Data (centre), Software. */
export function frameSlots(): FrameSlot[] {
  return FRAME_CATEGORIES.map((category, i) => {
    const centre = i === 1;
    const size = centre ? FRAME_SIZE.centre : FRAME_SIZE.side;
    return {
      id: category,
      category,
      x: (i - 1) * FRAME_GAP,
      y: FRAME_Y,
      z: FRAME_Z,
      rotY: 0,
      width: size.width,
      height: size.height,
      spot: centre ? 3 : i === 0 ? 1 : 2,
    };
  });
}
