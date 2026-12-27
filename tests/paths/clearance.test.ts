// The drop and the reveal never put the camera inside the hoops (poles, arms, boards, nets), the
// tunnel portals or their corridors, the walls, the floor or the ball. Geometry from src/scene/arena.ts
// (M3-L round 2); each solid is an axis-aligned box grown by CLEARANCE, so the 0.1 m near plane
// never clips into it either.
import { describe, expect, it } from 'vitest';
import { buildFrontdoor, FRONTDOOR_BEATS } from '../../src/paths/frontdoor';
import { buildReveal, REVEAL_BEATS } from '../../src/paths/reveal';
import { poseOf } from '../../src/paths/track';
import { RIM_HEIGHT } from '../../src/scene/arena';
import { HALL_BANNER, HALL_COLUMN_X, HALL_COLUMN_Z, PLACE_ORIGIN } from '../../src/scene/layout';
import { box, hit, openTo, SOLIDS, type Box } from './solids';
import { flush, rig } from './support';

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
      expect(hit(p, p.x < -40 ? WALK_HALL : openTo('projects')), `pose ${i} (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`).toBeNull();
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
