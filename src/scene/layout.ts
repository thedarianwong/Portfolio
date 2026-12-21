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

export interface Slot {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Rotation about Y so the slot faces the room. */
  rotY: number;
}

export const FRAME_CATEGORIES: readonly Category[] = ['real-consumers', 'data', 'software'];

export interface FrameSlot extends Slot {
  category: Category;
}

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

/** The three Walk of Fame frames on the far wall. */
export function frameSlots(): FrameSlot[] {
  return FRAME_CATEGORIES.map((category, i) => ({
    id: category,
    category,
    x: (i - 1) * 3.3,
    y: 2.2,
    z: -7.7,
    rotY: 0,
  }));
}
