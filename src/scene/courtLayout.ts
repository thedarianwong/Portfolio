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
 * The cut in the stands (M5-C, "tunnels become part of the stands"): a straight cut `2 * halfW` wide along each tunnel's direction,
 * from the front wall to the face, which stands `face` metres behind the mouth (where row 6 begins; the camera's path does not
 * change: it still goes through the mouth, then down the cut). Concrete walls `wall` thick close the cut's sides, stepping up
 * 0.2 above each tread with a handrail; the seats end at their outer face. Rows whose tread is lower than `below` are missing in the cut
 * wherever it runs on behind the face (they would stand inside the corridor); a row whose tread is lower than `faceTop` (row 6)
 * is missing only in front of the face, so it runs on over the tunnel with its neighbours.
 */
export const CUT = { below: 3.9, faceTop: 4.2, halfW: 2.4, wall: 0.2, front: 3, face: 4.3 } as const;
/** The face: a wall across the cut, 4.8 + 2 x 0.2 wide, from the floor to `h`, with the opening (PORTAL.openW x openH) in it; and the sign on it. */
export const FACE = { w: CUT.halfW * 2 + CUT.wall * 2, h: 4.2, thick: 0.3 } as const;
/** The sign over the opening: its name painted on it (the page's own words), slim, set into the face. */
export const SIGN = { w: 4.6, h: 0.85, y: 3.7, bezel: 0.05, proud: 0.03 } as const;
/** The corridor behind the face reaches this far behind the mouth (the old one reached 8). */
export const CORRIDOR_END = 9;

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

/**
 * How far along a tunnel (metres behind the mouth) row `i` of `part` is cut away in the cut: Infinity (all the way back, under the
 * seats), the face (row 6: only in front of the face, it runs on over the tunnel), or -Infinity (not cut at all).
 */
export function rowCutLimit(part: BowlPart, i: number): number {
  const tread = rowTread(part, i);
  return tread < CUT.below ? Infinity : tread < CUT.faceTop ? CUT.face : -Infinity;
}

/** True where row `i` of `part` is cut away at every tunnel's cut, somewhere. */
export function rowIsCut(part: BowlPart, i: number): boolean {
  return rowCutLimit(part, i) > -Infinity;
}

/** A point's place in a tunnel's frame: `across` the corridor (x) and `along` it (z; negative runs on into the corridor). */
export function inTunnel(t: TunnelSpot, x: number, z: number): { across: number; along: number } {
  const d = headingVec(t.heading);
  const dx = x - t.x;
  const dz = z - t.z;
  return { across: dx * -d.z + dz * d.x, along: dx * d.x + dz * d.z };
}

/** True where a point is inside a tunnel's cut for a row with the given cut limit (see rowCutLimit), `margin` metres wider. */
export function inCut(x: number, z: number, limit: number, margin = 0): boolean {
  return TUNNELS.some((t) => {
    const q = inTunnel(t, x, z);
    return Math.abs(q.across) < CUT.halfW + CUT.wall + margin && q.along > -CUT.front - margin && q.along < limit + margin;
  });
}

/** True where the floor point is in front of a face, inside a cut: the area the seats leave open (the cut itself, `margin` wider). */
export function inGap(x: number, z: number, margin = 0): boolean {
  return inCut(x, z, CUT.face, margin);
}

// --- Sight lines ----------------------------------------------------------------------------------

/** The court's side furniture: x is the visitor's right, the scorer's side. Tables outside the sideline at half court, a bench each side. */
export const SIDE = { x: 9.4, benchX: 9.0, benchZ: 7.6 } as const;
/** Nobody sits in the first rows right behind a hoop's stand (|x| under `halfX`, the three lowest rows of the lower bowl): it would hide the court. */
export const HOOP_SIGHT = { halfX: 0.5, rows: 3, minZ: 15 } as const;
/** Where a seated person looks: the ball's spot and centre court, at head height. */
export const SIGHT_TARGETS: readonly Vec3[] = [{ x: BALL_AT.x, y: 1, z: BALL_AT.z }, { x: 0, y: 1, z: 0 }];
/** Height of a seated head's centre above the tread or floor it sits on (chair or seat included). */
export const HEAD_ABOVE = 1.15;

/** A box in plan: centre, half sizes along its own x (hw) and z (hd), turned about y like a three.js object (`yaw`), from y0 to y1. */
export interface Solid {
  x: number;
  z: number;
  hw: number;
  hd: number;
  yaw: number;
  y0: number;
  y1: number;
  what: string;
}

/**
 * The along of the point where the ring of side radius r crosses the line `across` metres from a tunnel's axis (positive on the corridor's
 * side). Bisection on the ring's own equation: the same numbers the Blender scripts use (src/scene/blender/layout.py).
 */
export function ringAlong(t: TunnelSpot, r: number, across: number): number {
  const d = headingVec(t.heading);
  let lo = -12;
  let hi = 14;
  for (let k = 0; k < 50; k++) {
    const mid = (lo + hi) / 2;
    if (ovalValue(r, t.x - d.z * across + d.x * mid, t.z + d.x * across + d.z * mid) < 0) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** What can stand between a seated person and the court: the hoops' stands and pads, the cuts' walls and faces, the tables, the benches. High boards and nets don't count. */
export function courtSolids(): Solid[] {
  const out: Solid[] = [];
  for (const sz of [-1, 1]) {
    const z = sz * HOOP.baseline;
    out.push({ x: 0, z, hw: 0.4, hd: 0.25, yaw: 0, y0: 0, y1: 1.2, what: 'hoop pad' });
    out.push({ x: 0, z, hw: 0.1, hd: 0.1, yaw: 0, y0: 0, y1: 3.6, what: 'hoop pole' });
    out.push({ x: 0, z, hw: 0.45, hd: 0.35, yaw: 0, y0: 0, y1: 0.1, what: 'hoop plate' });
  }
  // Heights are the tallest thing on each (monitors on the tables, the chair backs and the ball rack on a bench).
  out.push({ x: SIDE.x, z: 0, hw: 0.45, hd: 2.7, yaw: 0, y0: 0, y1: 1.15, what: 'scorer table' });
  out.push({ x: -SIDE.x, z: 0, hw: 0.4, hd: 1.65, yaw: 0, y0: 0, y1: 1.2, what: 'announcers table' });
  for (const sz of [-1, 1]) out.push({ x: SIDE.benchX - 0.4, z: sz * SIDE.benchZ, hw: 1.0, hd: 3.6, yaw: 0, y0: 0, y1: 1.0, what: 'bench' });
  for (const t of TUNNELS) {
    const yaw = tunnelRotY(t);
    const place = (across: number, a0: number, a1: number, hw: number, y1: number, what: string): void => {
      // local x across, local z minus along: the centre of the box in the world.
      const lx = across;
      const lz = -(a0 + a1) / 2;
      out.push({ x: t.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z: t.z - lx * Math.sin(yaw) + lz * Math.cos(yaw), hw, hd: Math.abs(a1 - a0) / 2, yaw, y0: 0, y1, what });
    };
    for (const side of [-1, 1]) {
      // One box per step of the wall, 0.2 above its tread.
      const ends: number[] = [];
      for (let i = 0; i <= LOWER.rows; i++) ends.push(Math.min(ringAlong(t, rowR(LOWER, i), side * (CUT.halfW + CUT.wall / 2)), CUT.face));
      for (let i = 0; i < LOWER.rows && ends[i]! < CUT.face; i++) place(side * (CUT.halfW + CUT.wall / 2), ends[i]!, ends[i + 1]!, CUT.wall / 2, rowTread(LOWER, i) + 0.2, `${t.room} wall`);
    }
    place(0, CUT.face, CUT.face + FACE.thick, FACE.w / 2, FACE.h, `${t.room} face`);
  }
  return out;
}

/** True when the straight line from a head to a target passes through a solid (slab test in each box's own frame). */
export function lineBlocked(from: Vec3, to: Vec3, solids: readonly Solid[]): string | null {
  for (const s of solids) {
    const c = Math.cos(s.yaw);
    const sn = Math.sin(s.yaw);
    // To the box's frame: local x = (cos, 0, -sin), local z = (sin, 0, cos).
    const loc = (p: Vec3): Vec3 => ({ x: (p.x - s.x) * c - (p.z - s.z) * sn, y: p.y, z: (p.x - s.x) * sn + (p.z - s.z) * c });
    const a = loc(from);
    const b = loc(to);
    let t0 = 0;
    let t1 = 1;
    const slab = (p0: number, p1: number, lo: number, hi: number): boolean => {
      const d = p1 - p0;
      if (Math.abs(d) < 1e-9) return p0 >= lo && p0 <= hi;
      let ta = (lo - p0) / d;
      let tb = (hi - p0) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      return t0 <= t1;
    };
    if (slab(a.x, b.x, -s.hw, s.hw) && slab(a.y, b.y, s.y0, s.y1) && slab(a.z, b.z, -s.hd, s.hd)) return s.what;
  }
  return null;
}

/** The first thing between a seated head at (x, y, z) and the ball's spot or centre court, or null: it sees both. */
export function sightBlocker(x: number, y: number, z: number, solids: readonly Solid[] = courtSolids()): string | null {
  for (const target of SIGHT_TARGETS) {
    const hit = lineBlocked({ x, y, z }, target, solids);
    if (hit) return hit;
  }
  return null;
}
