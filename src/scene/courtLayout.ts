// The round court (M5-C): every number of the arena in one pure file (no three import), read by arena.ts,
// lighting.ts, look.ts and the tests. Metres. Origin is the centre spot, forward is -z, y is up. A heading is
// degrees clockwise seen from above, 0 = forward (-z), so a tunnel on the visitor's left has a negative one.
import type { CameraPose, RoomId, Vec3 } from '../types';

// --- Floor, hoops, ball ---------------------------------------------------------------------------

/** The floor, turned a quarter: 15 wide (x) and 28 long (z). The hoops are at z = +-12.42 (rim) and 12.8 (board). */
export const FLOOR = { width: 15, length: 28 } as const;
export const RIM_HEIGHT = 3.05;
/** Pole base at the baseline, board and rim, as distances from the centre spot along z. */
export const HOOP = { baseline: FLOOR.length / 2 + 0.6, board: FLOOR.length / 2 - 1.2, rim: FLOOR.length / 2 - 1.2 - 0.38 } as const;
/** Top of the key, where the ball rests (and where the intro lands, 6.8 m up the court). */
export const BALL_AT: Vec3 = { x: 0, y: 0.12, z: -6.8 };
/** Just behind the centre circle (radius 1.8). One spot for every view and both screen sizes. */
export const STAND: Vec3 = { x: 0, y: 1.6, z: 2 };

// --- Bowl -----------------------------------------------------------------------------------------

export interface BowlPart {
  /** Radius of the front of the first row. */
  r0: number;
  /** Height of the front of the first row (its riser starts here). */
  y0: number;
  rows: number;
  depth: number;
  rise: number;
}

/**
 * The bowl is an oval, longer along the hoop line (z). Every ring has the semi-axes (r, r + OVAL_LONGER): r at the sides
 * (x), r + 3.5 at the ends, so the first row is 17.5 m from the centre at the sides and 21 m at the ends. The walls in
 * front of the ends are therefore OVAL_LONGER further out than a circle's.
 */
export const OVAL_LONGER = 3.5;
/** Point of a ring of side radius r at the eccentric angle `deg` (clockwise from forward, -z). */
export function ovalAt(r: number, deg: number): { x: number; z: number } {
  const a = (deg * Math.PI) / 180;
  return { x: r * Math.sin(a), z: -(r + OVAL_LONGER) * Math.cos(a) };
}
/** Distance from the centre, along the heading `deg` seen from the centre, to the ring of side radius r. */
export function ovalRadius(r: number, deg: number): number {
  const a = (deg * Math.PI) / 180;
  return 1 / Math.hypot(Math.sin(a) / r, Math.cos(a) / (r + OVAL_LONGER));
}
/** 0 on the ring of side radius r, below 0 inside it. */
export const ovalValue = (r: number, x: number, z: number): number => Math.hypot(x / r, z / (r + OVAL_LONGER)) - 1;

export const LOWER: BowlPart = { r0: 17.5, y0: 1.0, rows: 8, depth: 0.75, rise: 0.42 };
export const UPPER: BowlPart = { r0: 24, y0: 6.5, rows: 8, depth: 0.8, rise: 0.7 };
/** The fascia between the two bowls, at radius 24, from the top of the lower bowl to the upper one's first row. */
export const FASCIA = { r: 24, from: LOWER.y0 + LOWER.rows * LOWER.rise, to: UPPER.y0 } as const;
/** Ribbons on the fascia, a hair in front of it. */
export const RIBBON = { r: 23.9, y: [5.75, 6.3] as readonly number[], height: 0.12 } as const;

export const bowlOuterR = (p: BowlPart): number => p.r0 + p.rows * p.depth;
export const bowlTop = (p: BowlPart): number => p.y0 + p.rows * p.rise;
/** Radius of the front of row i (0-based), and the height of its tread. */
export const rowR = (p: BowlPart, i: number): number => p.r0 + i * p.depth;
export const rowTread = (p: BowlPart, i: number): number => p.y0 + (i + 1) * p.rise;

/** Segments round the bowl. */
export const RING_SEGMENTS = 96;

// --- Truss and lamp clusters ----------------------------------------------------------------------

/** A ring of radius 14 at height 12 with 12 lamp clusters, 3 per quarter. Banks 1 to 4: front left, front right, back right, back left. */
export const TRUSS = { r: 14, y: 12, thick: 0.28, segments: 32 } as const;
/** Heading of each cluster inside its quarter, in degrees from the quarter's start (first in tier order). */
export const CLUSTER_HEADINGS: readonly number[] = [45, 20, 70];
/** How far from the centre each of a bank's three beams lands, as a share of the truss radius. */
export const BEAM_AIM_R: readonly number[] = [0.4, 0.55, 0.3];

/** The quarter of bank 1..4: heading of its first edge, clockwise from the front-left quarter's start at -90. */
export function bankHeading(bank: 1 | 2 | 3 | 4, within: number): number {
  return -90 + (bank - 1) * 90 + within;
}

// --- Jumbotron, jerseys ---------------------------------------------------------------------------

/** 6.4 wide (x), 3.0 high, 2.4 deep (z); above and behind the front backboard, 0.7 clear of it. */
export const JUMBO = { w: 6.4, h: 3, d: 2.4, x: 0, y: 7, z: -14.3 } as const;
/** Rafter jerseys: rows at these z, hung at JERSEY_Y, beams with them. */
export const JERSEY_ROWS: readonly number[] = [-11.3, -12.9];
export const JERSEY_Y = 10;
export const BEAM_Y = 11.1;

// --- Tunnels --------------------------------------------------------------------------------------

export interface TunnelSpot {
  room: Extract<RoomId, 'projects' | 'work' | 'research' | 'press'>;
  /** Mouth centre on the floor. */
  x: number;
  z: number;
  /** Degrees clockwise from forward, seen from the standing spot: the direction the corridor runs. */
  heading: number;
  /** Which pair: the front two are 22.1 m from the visitor, the back two 18.6 m. */
  pair: 'front' | 'back';
}

/**
 * In ring order from the left of the back pair: press, projects, (hoop), work, research. The mouths stand off the four
 * corners of the floor, on the diagonals through them (28.2 degrees off the hoop line), at the edge of the oval's first row.
 * The corridor runs along the line from the standing spot through the mouth.
 */
export const TUNNELS: readonly TunnelSpot[] = [
  { room: 'press', x: -9.6, z: 17.9, heading: -148.9, pair: 'back' },
  { room: 'projects', x: -9.6, z: -17.9, heading: -25.8, pair: 'front' },
  { room: 'work', x: 9.6, z: -17.9, heading: 25.8, pair: 'front' },
  { room: 'research', x: 9.6, z: 17.9, heading: 148.9, pair: 'back' },
];

export const PORTAL = { openW: 4, openH: 3.2, depth: 8, frameDepth: 0.8, frameW: 4.8, frameH: 3.6 } as const;
/** 3.8 x 0.75 with the room's name painted on it, centre 3.9 high, on the frame's face. */
export const LABEL = { w: 3.8, h: 0.75, y: 3.9, thick: 0.1 } as const;
/** Walkway: 4.8 wide, from the mouth to 10 m from the centre. */
export const WALKWAY = { w: 4.8, endR: 10 } as const;
/**
 * The seats open in a straight-sided gap along each tunnel's direction: rows whose tread is lower than `below` are missing
 * where the distance from the corridor's centre line is under `halfW`, from `front` metres on the visitor's side of the
 * mouth plane to the back of the bowl. Finished walls close the sides.
 */
export const CUT = { below: 3.9, halfW: 3.4, front: 3 } as const;
/** Panel beside the frame, filling the gap at the mouth plane. */
export const PANEL = { w: CUT.halfW * 2, h: 4.4 } as const;

/** Unit vector of a heading on the floor plane (x, z). */
export function headingVec(h: number): { x: number; z: number } {
  const a = (h * Math.PI) / 180;
  return { x: Math.sin(a), z: -Math.cos(a) };
}

/** Heading, seen from the centre spot, of a floor point: the angle round the bowl. */
export function angleOf(x: number, z: number): number {
  return (Math.atan2(x, -z) * 180) / Math.PI;
}

/** Shortest signed difference of two headings, -180..180. */
export function angleDiff(a: number, b: number): number {
  return ((((a - b) % 360) + 540) % 360) - 180;
}

/** Group rotation about y so a tunnel group's local -z runs along `heading`. */
export const tunnelRotY = (t: TunnelSpot): number => (-t.heading * Math.PI) / 180;

/** Where the walkway ends: the first point of the mouth-to-visitor line that is WALKWAY.endR from the centre. Length from the mouth. */
export function walkwayLength(t: TunnelSpot): number {
  const d = headingVec(t.heading);
  // Walking from the mouth toward the visitor, i.e. against the corridor direction.
  const bx = -d.x;
  const bz = -d.z;
  const b = t.x * bx + t.z * bz;
  const c = t.x * t.x + t.z * t.z - WALKWAY.endR * WALKWAY.endR;
  const disc = b * b - c;
  return -b - Math.sqrt(disc);
}

// --- Stops ----------------------------------------------------------------------------------------

/** The hoop view: the first one. 12 degrees up, lens 75. */
export const HOOP_LOOK: Vec3 = { x: 0, y: 5.2, z: -15 };
export const HOOP_FOV = 75;
/** A tunnel stop looks at its mouth centre at this height, lens 52. */
export const TUNNEL_LOOK_Y = 2.6;
export const TUNNEL_FOV = 52;

export interface CourtStop {
  /** A RoomId, or null for the hoop. */
  id: Extract<RoomId, 'projects' | 'work' | 'research' | 'press'> | null;
  pose: CameraPose;
}

/** Five stops in ring order: press, projects, hoop, work, research. The same on every screen. */
export function courtStops(): CourtStop[] {
  const eye: Vec3 = { ...STAND };
  const at = (room: TunnelSpot['room']): CourtStop => {
    const t = TUNNELS.find((x) => x.room === room) as TunnelSpot;
    return { id: room, pose: { position: { ...eye }, target: { x: t.x, y: TUNNEL_LOOK_Y, z: t.z }, fov: TUNNEL_FOV } };
  };
  return [at('press'), at('projects'), { id: null, pose: hoopPose() }, at('work'), at('research')];
}

export function hoopPose(): CameraPose {
  return { position: { ...STAND }, target: { ...HOOP_LOOK }, fov: HOOP_FOV };
}

// --- Rows the crowd and the cut share -------------------------------------------------------------

/** True where row `i` of `part` is cut away at every tunnel window: the rows whose tread is lower than CUT.below. */
export function rowIsCut(part: BowlPart, i: number): boolean {
  return rowTread(part, i) < CUT.below;
}

/** A point's place in a tunnel's frame: `across` the corridor (x) and `along` it (z; negative runs on into the corridor). */
export function inTunnel(t: TunnelSpot, x: number, z: number): { across: number; along: number } {
  const d = headingVec(t.heading);
  const dx = x - t.x;
  const dz = z - t.z;
  return { across: dx * -d.z + dz * d.x, along: dx * d.x + dz * d.z };
}

/** True where the floor point is inside a tunnel's gap (see CUT): the area the seats leave open. `along` is positive on the corridor's side. */
export function inGap(x: number, z: number, margin = 0): boolean {
  return TUNNELS.some((t) => {
    const q = inTunnel(t, x, z);
    return Math.abs(q.across) < CUT.halfW + margin && q.along > -CUT.front - margin;
  });
}
