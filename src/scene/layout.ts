// Pure slot layout from exhibits (no three import). Coordinates are local to the place's group.
import type { Category, Exhibit, PlaceId, Vec3 } from '../types';
import { JERSEY_ROWS, JERSEY_Y } from './courtLayout';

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

/** The Hall of Fame hall (M4 spec): z runs 18 to -18, so the far wall is at z = -18. */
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

/** Education jerseys hang from the court rafters over the front hoop (M5-C), staggered in depth. */
export function jerseySlots(exhibits: readonly Exhibit[]): Slot[] {
  const list = exhibits.filter((e) => e.room === 'education');
  const gap = 2.6;
  return list.map((e, i) => ({
    id: e.id,
    x: (i - (list.length - 1) / 2) * gap,
    y: JERSEY_Y,
    z: JERSEY_ROWS[i % 2] as number,
    rotY: 0,
  }));
}

/** Tapes on the shelf at z = -4.8: two rows (centres y 0.5 and 1.03), a column per two tapes, spines 1.4 x 0.49 (M6-B: cassettes on a wood shelf, low enough that the screen's border stays in view). */
export const TAPE_SHELF = { z: -4.8, rowY: [0.5, 1.03] as readonly number[], spine: { width: 1.4, height: 0.49 }, gap: 0.1 } as const;

export function tapeSlots(exhibits: readonly Exhibit[]): Slot[] {
  const list = exhibits.filter((e) => e.room === 'research');
  const rows = TAPE_SHELF.rowY.length;
  const columns = Math.max(1, Math.ceil(list.length / rows));
  const pitch = TAPE_SHELF.spine.width + TAPE_SHELF.gap;
  return list.map((e, i) => ({
    id: e.id,
    x: (Math.floor(i / rows) - (columns - 1) / 2) * pitch,
    // Row-major from the top: the first two studies are the left column, top then bottom.
    y: TAPE_SHELF.rowY[rows - 1 - (i % rows)] as number,
    z: TAPE_SHELF.z,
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

/** The three Hall of Fame frames on the far wall, left to right: Real Consumers, Data (centre), Software. */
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
