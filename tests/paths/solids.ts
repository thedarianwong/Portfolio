// The round arena as solids for the path tests: hoops, tunnel portals, both bowls, ribbons, truss, jumbotron,
// ball and floor. The numbers are section 1 of docs/specs/m5-c-round-court.md; after the merge they come from
// src/scene/courtLayout.ts. hit() names the first solid the camera is too close to.
import { WALK_ROUTES } from '../../src/paths/tuning';
import type { Vec3 } from '../../src/types';

/** Metres between the camera and any solid: the near plane (0.1 m) plus head room. */
const CLEARANCE = 0.3;

/** Section 1's numbers, in metres. */
export const ARENA = {
  rim: { height: 3.05, z: 12.42 },
  pole: 14.6,
  lower: { radius: 17.5, wall: 1.0, rows: 8, deep: 0.75, rise: 0.42 },
  upper: { radius: 24, from: 4.4, wall: 6.5, rows: 8, deep: 0.8, rise: 0.7 },
  /** Rows lower than this stop `gap` degrees either side of a mouth, seen from the bowl's centre. */
  overTunnel: 3.9,
  gap: 11.5,
  ribbon: { radius: 23.9, heights: [5.4, 6.4] },
  truss: { radius: 14, height: 12 },
  jumbotron: { width: 6.4, height: 3.0, deep: 2.4, y: 6.1, z: -14.3 },
  jerseys: { y: 9, z: [-11.3, -12.9] },
  label: { width: 3.8, height: 0.75, y: 3.9 },
  mouth: { width: 4, height: 3.2 },
  corridor: 8,
} as const;

/** A box, turned about Y and moved like a three.js group when `at` is given. */
export interface Box {
  name: string;
  min: Vec3;
  max: Vec3;
  at?: { x: number; z: number; rotY: number };
}

/** A wall or a row of seats round the centre spot; `open`: it stops either side of the four mouths. */
export interface Ring {
  name: string;
  inner: number;
  outer: number;
  bottom: number;
  top: number;
  open: boolean;
}

export type Solid = Box | Ring;

export const box = (name: string, min: [number, number, number], max: [number, number, number]): Box => ({
  name,
  min: { x: min[0], y: min[1], z: min[2] },
  max: { x: max[0], y: max[1], z: max[2] },
});

/** A hoop: base and pole, arm and brace, backboard and frame, rim and net, as one box. */
function hoop(side: 1 | -1): Box {
  const [a, b] = [ARENA.rim.z - 0.26, ARENA.pole + 0.25];
  return box(`hoop ${side}`, [-0.95, 0, side > 0 ? a : -b], [0.95, ARENA.rim.height + 0.85, side > 0 ? b : -a]);
}

export type Tunnel = keyof typeof WALK_ROUTES;
export const TUNNELS = Object.keys(WALK_ROUTES) as Tunnel[];

type Part = [name: string, min: [number, number, number], max: [number, number, number]];

/** Tunnel solids in the portal's own frame (x across, z out of the wall toward the court). */
const PORTAL: Part[] = [
  ['pillar L', [-2.4, 0, 0], [-2.0, 3.55, 0.8]],
  ['pillar R', [2.0, 0, 0], [2.4, 3.55, 0.8]],
  ['lintel', [-2.4, 3.2, 0], [2.4, 3.6, 0.8]],
  ['label', [-1.9, 3.52, 0], [1.9, 4.28, 0.9]],
  ['sill', [-2.4, 0, 0], [2.4, 0.12, 0.9]],
  // The glowing mouth plane (z = 0.06) and the corridor behind it.
  ['mouth and corridor', [-2.4, 0, -ARENA.corridor], [2.4, 3.6, 0.06]],
];

/** Behind the mouth: the dark panels round the 4 x 3.2 opening, then the 8 m corridor with its strips. */
const OPEN: Part[] = [
  ['panel left of the mouth', [-3.6, 0, -1], [-2, 3.9, 0]],
  ['panel right of the mouth', [2, 0, -1], [3.6, 3.9, 0]],
  ['wall over the mouth', [-2, 3.2, -1], [2, 3.9, 0]],
  ['corridor left side', [-3, 0, -8], [-1.86, 3.6, 0]],
  ['corridor right side', [1.86, 0, -8], [3, 3.6, 0]],
  ['corridor ceiling', [-2, 3.06, -8], [2, 3.6, 0]],
  ['corridor floor', [-2, -1, -8], [2, 0.12, 0]],
];

/** A portal box in its place: turned so that its -z runs along the tunnel's heading. */
function placed(room: Tunnel, [name, lo, hi]: Part): Box {
  const { mouth, heading } = WALK_ROUTES[room];
  return { ...box(`${room} ${name}`, lo, hi), at: { ...mouth, rotY: (-heading * Math.PI) / 180 } };
}

const BOWL: Ring[] = [
  ...Array.from({ length: ARENA.lower.rows }, (_, i): Ring => {
    const { radius, wall, deep, rise } = ARENA.lower;
    const top = wall + rise * (i + 1);
    const open = top < ARENA.overTunnel;
    return { name: `lower row ${i + 1}`, inner: radius + deep * i, outer: radius + deep * (i + 1), bottom: open ? 0 : 3.6, top, open };
  }),
  { name: 'upper wall', inner: ARENA.ribbon.radius, outer: ARENA.upper.radius + 0.2, bottom: ARENA.upper.from, top: ARENA.upper.wall, open: false },
  ...Array.from({ length: ARENA.upper.rows }, (_, i): Ring => {
    const { radius, wall, deep, rise } = ARENA.upper;
    return { name: `upper row ${i + 1}`, inner: radius + deep * i, outer: radius + deep * (i + 1), bottom: ARENA.upper.from, top: wall + rise * (i + 1), open: false };
  }),
  { name: 'truss', inner: ARENA.truss.radius - 0.4, outer: ARENA.truss.radius + 0.4, bottom: ARENA.truss.height - 0.4, top: ARENA.truss.height + 0.4, open: false },
];

const { width, height, deep, y, z } = ARENA.jumbotron;
export const SOLIDS: Solid[] = [
  hoop(1),
  hoop(-1),
  ...TUNNELS.flatMap((room) => PORTAL.map((p) => placed(room, p))),
  ...BOWL,
  box('jumbotron', [-width / 2, y - height / 2, z - deep / 2], [width / 2, y + height / 2, z + deep / 2]),
  ...ARENA.jerseys.z.map((at) => box(`jerseys ${at}`, [-4.5, ARENA.jerseys.y - 0.75, at - 0.1], [4.5, ARENA.jerseys.y + 0.75, at + 0.1])),
  box('ball', [-0.12, 0, -6.92], [0.12, 0.24, -6.68]),
  box('floor', [-31, -1, -31], [31, 0, 31]),
];

/** The point in the box's own frame (three.js: turn about Y, then move). */
function local(p: Vec3, at: Box['at']): Vec3 {
  if (at === undefined) return p;
  const [dx, dz, c, s] = [p.x - at.x, p.z - at.z, Math.cos(at.rotY), Math.sin(at.rotY)];
  return { x: dx * c - dz * s, y: p.y, z: dx * s + dz * c };
}

/** Clear of both ends of the seats either side of a mouth. */
function inGap(p: Vec3): boolean {
  return TUNNELS.some((room) => {
    const { mouth } = WALK_ROUTES[room];
    const round = Math.atan2(p.x, -p.z) - Math.atan2(mouth.x, -mouth.z);
    const off = Math.abs(Math.atan2(Math.sin(round), Math.cos(round)));
    return off < (ARENA.gap * Math.PI) / 180 - CLEARANCE / Math.hypot(p.x, p.z);
  });
}

function near(p: Vec3, solid: Solid): boolean {
  if ('inner' in solid) {
    const r = Math.hypot(p.x, p.z);
    const inside = r > solid.inner - CLEARANCE && r < solid.outer + CLEARANCE && p.y > solid.bottom - CLEARANCE && p.y < solid.top + CLEARANCE;
    return inside && !(solid.open && inGap(p));
  }
  const q = local(p, solid.at);
  return (['x', 'y', 'z'] as const).every((k) => q[k] > solid.min[k] - CLEARANCE && q[k] < solid.max[k] + CLEARANCE);
}

/** The first solid the point is within CLEARANCE of, or null. */
export function hit(p: Vec3, solids: readonly Solid[] = SOLIDS): string | null {
  return solids.find((solid) => near(p, solid))?.name ?? null;
}

/**
 * The arena for a walk-in through one tunnel: its mouth is open. The corridor's far end is the only thing
 * the camera may pass through.
 */
export function openTo(room: Tunnel): Solid[] {
  const shut = [`${room} mouth and corridor`, `${room} sill`];
  return [...SOLIDS.filter((b) => !shut.includes(b.name)), ...OPEN.map((p) => placed(room, p))];
}

/** A point given in a tunnel's own frame: metres to the right of the way in, up, and in past the mouth. */
export function inTunnel(room: Tunnel, across: number, up: number, inside: number): Vec3 {
  const { mouth, heading } = WALK_ROUTES[room];
  const h = (heading * Math.PI) / 180;
  return { x: mouth.x + Math.sin(h) * inside + Math.cos(h) * across, y: up, z: mouth.z - Math.cos(h) * inside + Math.sin(h) * across };
}
