// The drop and the reveal never put the camera inside the hoops (poles, arms, boards, nets), the
// tunnel portals or their corridors, the bowl, the floor or the ball (solids.ts). Each solid is grown by
// CLEARANCE, so the 0.1 m near plane never clips into it either.
import { describe, expect, it } from 'vitest';
import { buildFrontdoor, FRONTDOOR_BEATS } from '../../src/paths/frontdoor';
import { COURT_POSE } from '../../src/paths/poses';
import { buildReveal, REVEAL_BEATS } from '../../src/paths/reveal';
import { HOOP, JUMBO, RIM_HEIGHT } from '../../src/scene/courtLayout';
import { poseOf } from '../../src/paths/track';
import { HALL_BANNER, HALL_COLUMN_X, HALL_COLUMN_Z, PLACE_ORIGIN } from '../../src/scene/layout';
import type { CameraPose } from '../../src/types';
import { box, hit, inTunnel, openTo, SOLIDS, TUNNELS, type Box } from './solids';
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

/** The Locker room and its hallway (docs/specs/m5-a-locker-film.md): the open door, the ring as one box per bay. */
const LX = PLACE_ORIGIN.work.x;
const LOCKER_ROOM: Box[] = [
  ...Array.from({ length: 28 }, (_, i) => i).filter((i) => i < 13 || i > 15).map((i) => {
    const a = (i * 2 * Math.PI) / 28;
    const [x, z] = [LX + 5.1 * Math.sin(a), -5.1 * Math.cos(a)];
    return box(`bay ${i}`, [x - 0.5, 0, z - 0.5], [x + 0.5, 3, z + 0.5]);
  }),
  box('wall left of the door', [LX - 2, 0, 4.24], [LX - 0.6, 3, 4.44]),
  box('wall right of the door', [LX + 0.6, 0, 4.24], [LX + 2, 3, 4.44]),
  box('wall over the door', [LX - 0.6, 2.2, 4.24], [LX + 0.6, 3, 4.44]),
  box('open door leaf', [LX - 0.65, 0, 3.14], [LX - 0.6, 2.2, 4.34]),
  box('hallway left', [LX - 1.4, 0, 4.34], [LX - 1.2, 2.7, 12]),
  box('hallway right', [LX + 1.2, 0, 4.34], [LX + 1.4, 2.7, 12]),
  box('hallway ceiling', [LX - 1.2, 2.7, 4.34], [LX + 1.2, 3, 12]),
  box('locker floor', [LX - 5, -1, -5], [LX + 5, 0, 12]),
];
const SHUT_DOOR = [box('shut door', [LX - 0.6, 0, 4.29], [LX + 0.6, 2.2, 4.39])];

/** The Film room, for the camera that has left the tape: the screen's wall and the shelf in front of it. */
const FZ = PLACE_ORIGIN.research.z;
const FILM_ROOM: Box[] = [
  box('screen wall', [-4, 0, FZ - 6.2], [4, 4.2, FZ - 6]),
  box('shelf', [-1.6, 0, FZ - 5.1], [1.6, 1.45, FZ - 4.5]),
  box('film floor', [-4, -1, FZ - 6], [4, 0, FZ + 4]),
];

describe.each([false, true])('the Locker and Film rooms (reducedMotion=%s)', (reducedMotion) => {
  it.each([1280 / 800, 390 / 844])('both walk-ins, played at 120 fps, stay clear on both sides (aspect %d)', async (aspect) => {
    for (const room of ['work', 'research'] as const) {
      const r = await rig({ reducedMotion, aspect });
      const push = r.scene.setCameraPose.bind(r.scene);
      const at: Array<{ pose: CameraPose; door: number; flat: number }> = [];
      r.scene.setCameraPose = (pose) => {
        push(pose);
        at.push({ pose, door: r.scene.levels['room:move:2'] ?? 0, flat: r.scene.levels['room:move:3'] ?? 0 });
      };
      void r.paths.play(room);
      // The scene arrives, the court side plays up to the swap, then the room.
      await flush();
      r.clock.run(5, 120);
      await flush();
      r.clock.run(9, 120);
      await flush();
      expect(at.length).toBeGreaterThan(reducedMotion ? 200 : 900);
      expect(r.scene.last()).toEqual(r.paths.endPose(room));
      for (const { pose, door, flat } of at) {
        const p = pose.position;
        const solids = p.x > 40 ? [...LOCKER_ROOM, ...(door < 1 ? SHUT_DOOR : [])] : p.z > 40 ? (flat > 0.5 ? FILM_ROOM : []) : openTo(room);
        expect(hit(p, solids), `${room} (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`).toBeNull();
      }
    }
  });

  it.each([1280 / 800, 390 / 844])('back stays clear on both sides (aspect %d)', async (aspect) => {
    for (const room of ['work', 'research'] as const) {
      const r = await rig({ reducedMotion, aspect });
      void r.paths.back(room);
      r.clock.run(0.5, 120);
      await flush();
      r.clock.run(1, 120);
      for (const { position: p } of r.scene.poses) expect(hit(p, p.x > 40 ? LOCKER_ROOM : p.z > 40 ? FILM_ROOM : SOLIDS)).toBeNull();
    }
  });
});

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
  it('the clearance solids are where the spec puts them (a camera inside one is caught)', () => {
    expect(hit({ x: 0, y: RIM_HEIGHT - 0.2, z: -HOOP.rim })).toBe('hoop -1'); // in the net
    expect(hit({ x: 0, y: 1.6, z: 14.6 })).toBe('hoop 1'); // in the pole
    for (const room of TUNNELS) {
      expect(hit(inTunnel(room, 0, 1.6, 0.5))).toBe(`${room} mouth and corridor`);
      expect(hit(inTunnel(room, 2.2, 1.6, -0.4))).toBe(`${room} pillar R`);
      expect(hit(inTunnel(room, -2.2, 1.6, -0.4))).toBe(`${room} pillar L`);
      expect(hit(inTunnel(room, 0, 1.6, 4), openTo(room))).toBeNull();
      expect(hit(inTunnel(room, 1.6, 1.6, 4), openTo(room))).toBe(`${room} corridor right side`);
    }
    // The oval: 17.5 m from the centre at the sides, 21 at the ends.
    expect(hit({ x: -17.6, y: 0.5, z: 0 })).toBe('lower row 1');
    expect(hit({ x: 0, y: 0.5, z: -21.1 })).toBe('lower row 1');
    expect(hit({ x: 0, y: 0.5, z: -20 })).toBeNull();
    expect(hit({ x: -25, y: 6, z: 0 })).toBe('upper row 1');
    expect(hit({ x: 0, y: JUMBO.y, z: JUMBO.z })).toBe('jumbotron');
    expect(hit(COURT_POSE.position)).toBeNull();
  });
});
