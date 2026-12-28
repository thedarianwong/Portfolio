// The round arena as solids for the path tests: hoops, tunnel portals, both bowls, truss, jumbotron, ball and
// floor. Sizes come from scene-dev's src/scene/courtLayout.ts; the tunnels stand where the paths go
// (WALK_ROUTES), and poses.test.ts checks that both files put them in the same place. hit() names the first
// solid the camera is too close to.
import { headingTo } from '../../src/paths/poses';
import { WALK_ROUTES } from '../../src/paths/tuning';
import { BALL_AT, FASCIA, HOOP, JERSEY_ROWS, JERSEY_Y, JUMBO, LABEL, LOWER, PORTAL as OPENING, RIM_HEIGHT, TRUSS, UPPER, OVAL_LONGER } from '../../src/scene/courtLayout';
import type { Vec3 } from '../../src/types';

/** Metres between the camera and any solid: the near plane (0.1 m) plus head room. */
const CLEARANCE = 0.3;
/** The bowl is an oval, this much longer at the ends (21 m from the centre) than at the sides (17.5). */
const LONGER = OVAL_LONGER;
/** Rows lower than this leave a straight gap along each tunnel. */
const OVER_TUNNEL = 3.9;

/** A box, turned about Y and moved like a three.js group when `at` is given. */
export interface Box {
  name: string;
  min: Vec3;
  max: Vec3;
  at?: { x: number; z: number; rotY: number };
}

/** A wall or a row of seats round the centre spot, by its radius at the sides; `open`: it leaves the four gaps. */
export interface Ring {
  name: string;
  inner: number;
  outer: number;
  /** Metres longer at the ends than at the sides. */
  longer: number;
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
  const [a, b] = [HOOP.rim - 0.26, HOOP.baseline + 0.25];
  return box(`hoop ${side}`, [-0.95, 0, side > 0 ? a : -b], [0.95, RIM_HEIGHT + 0.85, side > 0 ? b : -a]);
}

export type Tunnel = keyof typeof WALK_ROUTES;
export const TUNNELS = Object.keys(WALK_ROUTES) as Tunnel[];

type Part = [name: string, min: [number, number, number], max: [number, number, number]];

/** Tunnel solids in the portal's own frame (x across, z out of the wall toward the court). */
const PORTAL: Part[] = [
  ['pillar L', [-2.4, 0, 0], [-2.0, 3.55, 0.8]],
  ['pillar R', [2.0, 0, 0], [2.4, 3.55, 0.8]],
  ['lintel', [-2.4, 3.2, 0], [2.4, 3.6, 0.8]],
  ['label', [-LABEL.w / 2, LABEL.y - LABEL.h / 2, 0], [LABEL.w / 2, LABEL.y + LABEL.h / 2, 0.9]],
  ['sill', [-2.4, 0, 0], [2.4, 0.12, 0.9]],
  // The glowing mouth plane (z = 0.06) and the corridor behind it.
  ['mouth and corridor', [-2.4, 0, -OPENING.depth], [2.4, 3.6, 0.06]],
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
  return { ...box(`${room} ${name}`, lo, hi), at: { ...WALK_ROUTES[room].mouth, rotY: (-headingTo(room) * Math.PI) / 180 } };
}

const BOWL: Ring[] = [
  ...Array.from({ length: LOWER.rows }, (_, i): Ring => {
    const top = LOWER.y0 + LOWER.rise * (i + 1);
    const open = top < OVER_TUNNEL;
    return { name: `lower row ${i + 1}`, inner: LOWER.r0 + LOWER.depth * i, outer: LOWER.r0 + LOWER.depth * (i + 1), longer: LONGER, bottom: open ? 0 : OPENING.frameH, top, open };
  }),
  { name: 'upper wall', inner: FASCIA.r - 0.1, outer: FASCIA.r + 0.2, longer: LONGER, bottom: FASCIA.from, top: FASCIA.to, open: false },
  ...Array.from({ length: UPPER.rows }, (_, i): Ring => ({
    name: `upper row ${i + 1}`, inner: UPPER.r0 + UPPER.depth * i, outer: UPPER.r0 + UPPER.depth * (i + 1), longer: LONGER, bottom: FASCIA.from, top: UPPER.y0 + UPPER.rise * (i + 1), open: false,
  })),
  { name: 'truss', inner: TRUSS.r - 0.4, outer: TRUSS.r + 0.4, longer: 0, bottom: TRUSS.y - 0.4, top: TRUSS.y + 0.4, open: false },
];

export const SOLIDS: Solid[] = [
  hoop(1),
  hoop(-1),
  ...TUNNELS.flatMap((room) => PORTAL.map((p) => placed(room, p))),
  ...BOWL,
  box('jumbotron', [-JUMBO.w / 2, JUMBO.y - JUMBO.h / 2, JUMBO.z - JUMBO.d / 2], [JUMBO.w / 2, JUMBO.y + JUMBO.h / 2, JUMBO.z + JUMBO.d / 2]),
  ...JERSEY_ROWS.map((at) => box(`jerseys ${at}`, [-4.5, JERSEY_Y - 0.75, at - 0.1], [4.5, JERSEY_Y + 0.75, at + 0.1])),
  box('ball', [-0.12, 0, BALL_AT.z - 0.12], [0.12, 0.24, BALL_AT.z + 0.12]),
  box('floor', [-35, -1, -35], [35, 0, 35]),
];

/** The point in the box's own frame (three.js: turn about Y, then move). */
function local(p: Vec3, at: Box['at']): Vec3 {
  if (at === undefined) return p;
  const [dx, dz, c, s] = [p.x - at.x, p.z - at.z, Math.cos(at.rotY), Math.sin(at.rotY)];
  return { x: dx * c - dz * s, y: p.y, z: dx * s + dz * c };
}

/** In a tunnel's straight gap, clear of the seats on both sides. */
function inGap(p: Vec3): boolean {
  return TUNNELS.some((room) => {
    const q = local(p, placed(room, PORTAL[0] as Part).at);
    return Math.abs(q.x) < OPENING.frameW / 2 - CLEARANCE && q.z < LONGER;
  });
}

/** Within the oval that is `r` from the centre at the sides. */
const within = (p: Vec3, r: number, longer: number): boolean => Math.hypot(p.x / r, p.z / (r + longer)) < 1;

function near(p: Vec3, solid: Solid): boolean {
  if ('inner' in solid) {
    const { inner, outer, longer, bottom, top, open } = solid;
    const level = p.y > bottom - CLEARANCE && p.y < top + CLEARANCE;
    return level && within(p, outer + CLEARANCE, longer) && !within(p, inner - CLEARANCE, longer) && !(open && inGap(p));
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
  const { mouth } = WALK_ROUTES[room];
  const h = (headingTo(room) * Math.PI) / 180;
  return { x: mouth.x + Math.sin(h) * inside + Math.cos(h) * across, y: up, z: mouth.z - Math.cos(h) * inside + Math.sin(h) * across };
}
