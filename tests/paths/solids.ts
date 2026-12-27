// The arena as boxes for the path tests: hoops, tunnel portals, stands, ball, floor and walls, from
// src/scene/arena.ts and lighting.ts. hit() names the first one the camera is too close to.
import { COURT_LENGTH, RIM_HEIGHT } from '../../src/scene/arena';
import { COURT_LOOK } from '../../src/scene/look';
import type { Vec3 } from '../../src/types';

/** Metres between the camera and any solid: the near plane (0.1 m) plus head room. */
const CLEARANCE = 0.3;
const WALL_X = 16.5;
const WALL_Z = 9.5;

export interface Box {
  name: string;
  min: Vec3;
  max: Vec3;
}

export const box = (name: string, min: [number, number, number], max: [number, number, number]): Box => ({
  name,
  min: { x: min[0], y: min[1], z: min[2] },
  max: { x: max[0], y: max[1], z: max[2] },
});

/** A hoop: stanchion base and pole, arm and brace, backboard and frame, rim and net, as one box. */
function hoop(side: 1 | -1): Box {
  const baseline = COURT_LENGTH / 2 + 0.6; // pole centre, base 0.5 wide
  const rimX = COURT_LENGTH / 2 - 1.2 - 0.38; // rim centre, radius 0.23 + tube
  const [a, b] = [rimX - 0.26, baseline + 0.25];
  return box(`hoop ${side}`, [side > 0 ? a : -b, 0, -0.95], [side > 0 ? b : -a, RIM_HEIGHT + 0.85, 0.95]);
}

/** Tunnel solids in the portal's own frame (x across, z out of the wall toward the court). */
const PORTAL: Array<[string, [number, number, number], [number, number, number]]> = [
  ['pillar L', [-2.4, 0, 0], [-2.0, 3.55, 0.8]],
  ['pillar R', [2.0, 0, 0], [2.4, 3.55, 0.8]],
  ['lintel', [-2.4, 3.2, 0], [2.4, 3.6, 0.8]],
  ['sill', [-2.4, 0, 0], [2.4, 0.12, 0.9]],
  // The glowing mouth plane (z = 0.06) and every corridor scene-dev builds behind it.
  ['mouth and corridor', [-2.4, 0, -30], [2.4, 3.6, 0.06]],
];

const TUNNELS: Array<{ room: string; x: number; z: number; rotY: number }> = [
  { room: 'press', x: 0, z: -WALL_Z, rotY: 0 },
  { room: 'projects', x: -WALL_X, z: -6, rotY: Math.PI / 2 },
  { room: 'work', x: WALL_X, z: -6, rotY: -Math.PI / 2 },
  { room: 'research', x: 0, z: WALL_Z, rotY: Math.PI },
];

/** A portal box placed like three.js: rotate about Y, then translate. Quarter turns stay axis-aligned. */
function placed(t: (typeof TUNNELS)[number], [name, lo, hi]: (typeof PORTAL)[number]): Box {
  const c = Math.round(Math.cos(t.rotY));
  const s = Math.round(Math.sin(t.rotY));
  const xs: number[] = [];
  const zs: number[] = [];
  for (const x of [lo[0], hi[0]]) {
    for (const z of [lo[2], hi[2]]) {
      xs.push(t.x + x * c + z * s);
      zs.push(t.z - x * s + z * c);
    }
  }
  return box(`${t.room} ${name}`, [Math.min(...xs), lo[1], Math.min(...zs)], [Math.max(...xs), hi[1], Math.max(...zs)]);
}

/** Terraces with a standing crowd (lighting.ts structureGeometry): one box per wall segment. */
const STANDS: Box[] = (() => {
  const { rows, rowStep, rowRise, firstInset, figure } = COURT_LOOK.crowd;
  const deep = firstInset + (rows - 1) * rowStep + rowStep / 2;
  const top = rows * rowRise + figure.h;
  const [from, to] = [3.4, 15.6];
  return [-1, 1].flatMap((s) => [
    box(`north stand ${s}`, [s > 0 ? from : -to, 0, -WALL_Z], [s > 0 ? to : -from, top, -WALL_Z + deep]),
    box(`south stand ${s}`, [s > 0 ? from : -to, 0, WALL_Z - deep], [s > 0 ? to : -from, top, WALL_Z]),
    box(`side stand ${s}`, [s > 0 ? WALL_X - deep : -WALL_X, 0, -2.7], [s > 0 ? WALL_X : -WALL_X + deep, top, 8.9]),
  ]);
})();

export const SOLIDS: Box[] = [
  hoop(1),
  hoop(-1),
  ...TUNNELS.flatMap((t) => PORTAL.map((p) => placed(t, p))),
  ...STANDS,
  box('ball', [-0.12, 0, -0.12], [0.12, 0.24, 0.12]),
  box('floor', [-WALL_X, -1, -WALL_Z], [WALL_X, 0, WALL_Z]),
  box('north wall', [-WALL_X, 0, -WALL_Z - 1], [WALL_X, 12, -WALL_Z]),
  box('south wall', [-WALL_X, 0, WALL_Z], [WALL_X, 12, WALL_Z + 1]),
  box('west wall', [-WALL_X - 1, 0, -WALL_Z], [-WALL_X, 12, WALL_Z]),
  box('east wall', [WALL_X, 0, -WALL_Z], [WALL_X + 1, 12, WALL_Z]),
];

/** The first solid the point is within CLEARANCE of, or null. */
export function hit(p: Vec3, solids: readonly Box[] = SOLIDS): string | null {
  for (const b of solids) {
    const inside = (k: 'x' | 'y' | 'z') => p[k] > b.min[k] - CLEARANCE && p[k] < b.max[k] + CLEARANCE;
    if (inside('x') && inside('y') && inside('z')) return b.name;
  }
  return null;
}

const WALL_OF = { press: 'north wall', projects: 'west wall', work: 'east wall', research: 'south wall' } as const;
export type Tunnel = keyof typeof WALL_OF;

/** Behind the wall, in the portal's own frame: the wall round the 4 x 3.2 opening, then the 8 m corridor with its strips. */
const OPEN: typeof PORTAL = [
  ['wall left of the mouth', [-20, 0, -1], [-2, 12, 0]],
  ['wall right of the mouth', [2, 0, -1], [20, 12, 0]],
  ['wall over the mouth', [-2, 3.2, -1], [2, 12, 0]],
  ['corridor left side', [-3, 0, -8], [-1.86, 3.6, 0]],
  ['corridor right side', [1.86, 0, -8], [3, 3.6, 0]],
  ['corridor ceiling', [-2, 3.06, -8], [2, 3.6, 0]],
  ['corridor floor', [-2, -1, -8], [2, 0.12, 0]],
];

/**
 * The arena for a walk-in through one tunnel: its mouth is open. The corridor's far end is the only thing
 * the camera may pass through.
 */
export function openTo(room: Tunnel): Box[] {
  const tunnel = TUNNELS.find((t) => t.room === room) as (typeof TUNNELS)[number];
  const shut = [`${room} mouth and corridor`, `${room} sill`, WALL_OF[room]];
  return [...SOLIDS.filter((b) => !shut.includes(b.name)), ...OPEN.map((p) => placed(tunnel, p))];
}
