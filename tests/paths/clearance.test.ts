// The drop and the reveal never put the camera inside the hoops (poles, arms, boards, nets), the
// tunnel portals or their corridors, the walls, the floor or the ball. Geometry from src/scene/arena.ts
// (M3-L round 2); each solid is an axis-aligned box grown by CLEARANCE, so the 0.1 m near plane
// never clips into it either.
import { describe, expect, it } from 'vitest';
import { buildFrontdoor, FRONTDOOR_BEATS } from '../../src/paths/frontdoor';
import { buildReveal, REVEAL_BEATS } from '../../src/paths/reveal';
import { poseOf } from '../../src/paths/track';
import { COURT_LENGTH, RIM_HEIGHT } from '../../src/scene/arena';
import type { Vec3 } from '../../src/types';
import { COURT_LOOK } from '../../src/scene/look';
import { HALL_BANNER, HALL_COLUMN_X, HALL_COLUMN_Z, PLACE_ORIGIN } from '../../src/scene/layout';
import { flush, rig } from './support';

/** Metres between the camera and any solid: the near plane (0.1 m) plus head room. */
const CLEARANCE = 0.3;
const WALL_X = 16.5;
const WALL_Z = 9.5;

interface Box {
  name: string;
  min: Vec3;
  max: Vec3;
}

const box = (name: string, min: [number, number, number], max: [number, number, number]): Box => ({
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

const SOLIDS: Box[] = [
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
function hit(p: Vec3, solids: readonly Box[] = SOLIDS): string | null {
  for (const b of solids) {
    const inside = (k: 'x' | 'y' | 'z') => p[k] > b.min[k] - CLEARANCE && p[k] < b.max[k] + CLEARANCE;
    if (inside('x') && inside('y') && inside('z')) return b.name;
  }
  return null;
}

describe.each([false, true])('camera clearance (reducedMotion=%s)', (reducedMotion) => {
  it('the drop and the reveal, sampled every 1 ms, stay clear of every solid', () => {
    for (const [build, end] of [
      [buildFrontdoor, FRONTDOOR_BEATS.end],
      [buildReveal, REVEAL_BEATS.end],
    ] as const) {
      const { tl, state } = build(reducedMotion);
      for (let ms = 0; ms <= end * 1000; ms++) {
        tl.time(ms / 1000);
        const p = poseOf(state).position;
        expect(hit(p), `${build.name} at ${ms} ms (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`).toBeNull();
      }
    }
  });

  it('the damped camera of a full intro at 120 fps stays clear too', async () => {
    const r = await rig({ reducedMotion });
    void r.paths.playIntro();
    r.clock.run(5, 120);
    expect(r.scene.poses.length).toBeGreaterThan(500);
    for (const pose of r.scene.poses) expect(hit(pose.position)).toBeNull();
  });
});

// The Walk of Fame walk-in goes through the west wall's opening and down the corridor, so for it the
// mouth is open: jambs, lintel, corridor walls, ceiling and light strips instead. The corridor's far
// end is the only thing it passes through.
const CORRIDOR_END = -WALL_X - 8;
const WALK_COURT: Box[] = [
  ...SOLIDS.filter((b) => !['projects mouth and corridor', 'west wall', 'projects sill'].includes(b.name)),
  box('west wall north of the mouth', [-WALL_X - 1, 0, -WALL_Z], [-WALL_X, 12, -8]),
  box('west wall south of the mouth', [-WALL_X - 1, 0, -4], [-WALL_X, 12, WALL_Z]),
  box('west wall over the mouth', [-WALL_X - 1, 3.2, -8], [-WALL_X, 12, -4]),
  box('corridor north side', [CORRIDOR_END, 0, -9], [-WALL_X, 3.6, -7.86]),
  box('corridor south side', [CORRIDOR_END, 0, -4.14], [-WALL_X, 3.6, -3]),
  box('corridor ceiling', [CORRIDOR_END, 3.06, -8], [-WALL_X, 3.6, -4]),
  box('corridor floor', [CORRIDOR_END, -1, -8], [-WALL_X, 0.12, -4]),
];

/** The hall in world coordinates, from scene-dev's own layout. */
const HX = PLACE_ORIGIN.projects.x;
const WALK_HALL: Box[] = [
  ...HALL_COLUMN_Z.flatMap((z) => [-1, 1].map((s) => box(`column ${s} ${z}`, [HX + s * HALL_COLUMN_X - 0.6, 0, z - 0.6], [HX + s * HALL_COLUMN_X + 0.6, 12, z + 0.6]))),
  ...HALL_BANNER.z.flatMap((z) => [-1, 1].map((s) => box(`banner ${s} ${z}`, [HX + s * HALL_BANNER.x - 0.9, HALL_BANNER.bottom, z - 0.1], [HX + s * HALL_BANNER.x + 0.9, HALL_BANNER.top, z + 0.1]))),
  box('frames', [HX - 7, 0, -18], [HX + 7, 6, -17.2]),
  box('entry wall', [HX - 7, 0, 18], [HX + 7, 12, 19]),
  box('hall floor', [HX - 7, -1, -18], [HX + 7, 0, 18]),
  box('hall west wall', [HX - 8, 0, -18], [HX - 7, 12, 18]),
  box('hall east wall', [HX + 7, 0, -18], [HX + 8, 12, 18]),
];

describe.each([false, true])('walk-in clearance (reducedMotion=%s)', (reducedMotion) => {
  it.each([1280 / 800, 390 / 844])('the walk-in, played at 120 fps, stays clear of every solid on both sides (aspect %d)', async (aspect) => {
    const r = await rig({ reducedMotion, aspect });
    void r.paths.play('projects');
    r.clock.run(5, 120);
    await flush();
    r.clock.run(5, 120);
    await flush();
    expect(r.scene.poses.length).toBeGreaterThan(reducedMotion ? 200 : 900);
    r.scene.poses.forEach((pose, i) => {
      const p = pose.position;
      expect(hit(p, p.x < -40 ? WALK_HALL : WALK_COURT), `pose ${i} (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`).toBeNull();
    });
  });

  it('back to the court stays clear, on both sides', async () => {
    const r = await rig({ reducedMotion });
    void r.paths.back('projects');
    r.clock.run(0.5, 120);
    await flush();
    r.clock.run(1, 120);
    for (const pose of r.scene.poses) expect(hit(pose.position, pose.position.x < -40 ? WALK_HALL : SOLIDS)).toBeNull();
  });
});

describe('solids', () => {
  it('the clearance boxes are where the arena puts them (a camera inside one is caught)', () => {
    expect(hit({ x: 12.42, y: RIM_HEIGHT - 0.2, z: 0 })).toBe('hoop 1'); // in the net
    expect(hit({ x: -14.6, y: 1.6, z: 0 })).toBe('hoop -1'); // in the pole
    expect(hit({ x: 0, y: 1.6, z: 9.6 })).toBe('research mouth and corridor');
    expect(hit({ x: -17, y: 1.6, z: -6 })).toBe('projects mouth and corridor');
    expect(hit({ x: 2.2, y: 1.6, z: 9.1 })).toMatch(/^research pillar/);
    expect(hit({ x: -15, y: 1.6, z: 4 })).toBe('side stand -1');
    expect(hit({ x: 0, y: 1.6, z: 8.8 })).toBeNull(); // the end pose, in the Film room portal's opening
  });
});
