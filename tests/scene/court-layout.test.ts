// M5-C round court: the numbers of the spec's section 1, the five stops and the first view's screen positions (section 2),
// the cut under the seats, picking of mouth, frame and label, and the painted words.
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOORS } from '../../src/data/doors';
import { PALETTES } from '../../src/data/palettes';
import { buildArena } from '../../src/scene/arena';
import { alongAtWall, bowlGeometry } from '../../src/scene/courtBowl';
import {
  angleDiff, BALL_AT, BEAM_Y, inGap, inTunnel, ovalRadius, ovalValue, OVAL_LONGER, bowlOuterR, bowlTop, courtStops, FASCIA, FLOOR, HOOP, HOOP_FOV, hoopPose, JERSEY_ROWS, JERSEY_Y, JUMBO, LOWER, PORTAL, SIGN, FACE,
  rowIsCut, rowCutLimit, RIM_HEIGHT, STAND, TUNNEL_FOV, TUNNELS, tunnelRotY, UPPER, walkwayLength, WALKWAY, CUT,
} from '../../src/scene/courtLayout';
import { JUMBO_CELLS, LABEL_CELL, LABEL_GUTTER, LABEL_INSET, paintJumbotron, paintLabels } from '../../src/scene/courtPaint';
import { jerseySlots } from '../../src/scene/layout';
import { clusterLayout } from '../../src/scene/look';
import { pickTargetOf } from '../../src/scene/picking';
import { endFrame } from '../../src/scene/rig';
import type { CameraPose } from '../../src/types';
import { FIXTURE_EXHIBITS, ROOM_NAMES_FIXTURE } from './fixtures';

const SIZES = { desk: [1280, 800], phone: [390, 844] } as const;
const deg = (r: number): number => (r * 180) / Math.PI;

function camera(pose: CameraPose, aspect: number): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(pose.fov, aspect, 0.1, 160);
  c.position.set(pose.position.x, pose.position.y, pose.position.z);
  c.lookAt(pose.target.x, pose.target.y, pose.target.z);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  return c;
}

/** Pixel position of a world point, y down. */
function px(cam: THREE.PerspectiveCamera, [w, h]: readonly [number, number], x: number, y: number, z: number): { x: number; y: number; ndc: THREE.Vector3 } {
  const v = new THREE.Vector3(x, y, z).project(cam);
  return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, ndc: v };
}

/** The vertical and horizontal pixel extent of some points. */
function extent(cam: THREE.PerspectiveCamera, size: readonly [number, number], pts: Array<[number, number, number]>): { y0: number; y1: number; x0: number; x1: number } {
  const p = pts.map(([x, y, z]) => px(cam, size, x, y, z));
  return { y0: Math.min(...p.map((q) => q.y)), y1: Math.max(...p.map((q) => q.y)), x0: Math.min(...p.map((q) => q.x)), x1: Math.max(...p.map((q) => q.x)) };
}

const near = (got: number, want: number, tol: number, what: string): void => {
  expect(Math.abs(got - want), `${what}: got ${got.toFixed(1)}, want ${want}`).toBeLessThanOrEqual(tol);
};

describe('section 1: the arena numbers', () => {
  it('floor 15 x 28, turned: the hoops are at z = +-12.42; the ball rests at the top of the key', () => {
    expect(FLOOR).toEqual({ width: 15, length: 28 });
    expect(HOOP.rim).toBeCloseTo(12.42, 2);
    expect(BALL_AT).toEqual({ x: 0, y: 0.12, z: -6.8 });
    expect(STAND).toEqual({ x: 0, y: 1.6, z: 2 });
  });

  it('bowl: lower 17.5 to 23.5 and 4.4 high (4.36 from 8 rows of 0.42), upper wall at 24 from 4.4 to 6.5 and rows out to 30.4 at 12.1', () => {
    expect(LOWER).toMatchObject({ r0: 17.5, y0: 1, rows: 8, depth: 0.75, rise: 0.42 });
    expect(bowlOuterR(LOWER)).toBeCloseTo(23.5, 9);
    near(bowlTop(LOWER), 4.4, 0.05, 'lower top');
    expect(UPPER).toMatchObject({ r0: 24, y0: 6.5, rows: 8, depth: 0.8, rise: 0.7 });
    expect(FASCIA).toMatchObject({ r: 24, to: 6.5 });
    near(FASCIA.from, 4.4, 0.05, 'fascia from');
    expect(bowlOuterR(UPPER)).toBeCloseTo(30.4, 9);
    expect(bowlTop(UPPER)).toBeCloseTo(12.1, 9);
  });

  it('tunnel mouths stand at the corners: (-+9.6, -17.9) front, (-+9.6, 17.9) back, on the diagonals through the floor corners, at the first row', () => {
    expect(TUNNELS.map((t) => [t.room, t.x, t.z, t.heading])).toEqual([
      ['press', -9.6, 17.9, -148.9], ['projects', -9.6, -17.9, -25.8], ['work', 9.6, -17.9, 25.8], ['research', 9.6, 17.9, 148.9],
    ]);
    for (const t of TUNNELS) {
      const dx = t.x - STAND.x;
      const dz = t.z - STAND.z;
      near(deg(Math.atan2(dx, -dz)), t.heading, 0.1, `${t.room} heading from the visitor`);
      near(Math.hypot(dx, dz), t.pair === 'front' ? 22.1 : 18.6, 0.05, `${t.room} distance`);
      // 28.2 degrees off the hoop line, as the floor's corners are.
      near(Math.abs(deg(Math.atan2(t.x, Math.abs(t.z)))), 28.2, 0.05, `${t.room} off the hoop line`);
      // The mouth plane is on the first row's front edge (a hair outside it).
      const outside = ovalValue(LOWER.r0, t.x, t.z) * LOWER.r0;
      expect(outside, `${t.room} against the first row`).toBeGreaterThan(0);
      expect(outside).toBeLessThan(0.6);
    }
    expect(TUNNELS.map((t) => [t.room, Math.sign(t.x)])).toEqual([['press', -1], ['projects', -1], ['work', 1], ['research', 1]]);
  });

  it('the bowl is an oval: 17.5 m from the centre at the sides, 21 at the ends', () => {
    expect(OVAL_LONGER).toBe(3.5);
    near(ovalRadius(LOWER.r0, 90), 17.5, 1e-9, 'side');
    near(ovalRadius(LOWER.r0, 0), 21, 1e-9, 'end');
    near(ovalRadius(LOWER.r0, 180), 21, 1e-9, 'far end');
  });

  it('clearances: floor corner to front wall, hoop pole to front wall, frame to floor', () => {
    near(ovalRadius(LOWER.r0, 28.2) - Math.hypot(FLOOR.width / 2, FLOOR.length / 2), 4.15, 0.1, 'corner');
    near(LOWER.r0 + OVAL_LONGER - (HOOP.baseline + 0.25), 6.15, 0.01, 'pole');
    for (const t of TUNNELS) {
      // The frame's footprint: 4.8 wide, 0.8 deep toward the court, in the group's frame.
      const rot = tunnelRotY(t);
      let least = Infinity;
      for (let u = -2.4; u <= 2.4; u += 0.1)
        for (let v = 0; v <= 0.8; v += 0.1) {
          const x = t.x + u * Math.cos(rot) + v * Math.sin(rot);
          const z = t.z - u * Math.sin(rot) + v * Math.cos(rot);
          const dx = Math.max(Math.abs(x) - FLOOR.width / 2, 0);
          const dz = Math.max(Math.abs(z) - FLOOR.length / 2, 0);
          least = Math.min(least, Math.hypot(dx, dz));
        }
      near(least, 3.6, 0.2, `${t.room} frame to floor`);
    }
  });

  it('the sign is 4.6 x 0.85, 3.7 high, on the wall over the opening, between it and the top of the face; the walkway ends 10 m from the centre', () => {
    expect(SIGN).toMatchObject({ w: 4.6, h: 0.85, y: 3.7 });
    expect(SIGN.y - SIGN.h / 2 - SIGN.bezel).toBeGreaterThanOrEqual(PORTAL.openH);
    expect(SIGN.y + SIGN.h / 2 + SIGN.bezel).toBeLessThanOrEqual(FACE.h);
    expect(SIGN.w + 2 * SIGN.bezel).toBeLessThanOrEqual(FACE.w);
    for (const t of TUNNELS) {
      const len = walkwayLength(t);
      expect(len).toBeGreaterThan(5);
      expect(len).toBeLessThan(11);
      const d = { x: Math.sin((t.heading * Math.PI) / 180), z: -Math.cos((t.heading * Math.PI) / 180) };
      near(Math.hypot(t.x - d.x * len, t.z - d.z * len), WALKWAY.endR, 0.01, `${t.room} walkway end`);
    }
    expect(WALKWAY.w).toBe(4.8);
  });

  it('jumbotron 6.4 x 3.0 x 2.4 at (0, 7.0, -14.3): 1.6 clear above the front backboard, clear of the jerseys, the front wall and the truss', () => {
    expect(JUMBO).toMatchObject({ w: 6.4, h: 3, d: 2.4, x: 0, y: 7, z: -14.3 });
    const bottom = JUMBO.y - JUMBO.h / 2;
    const boardTop = RIM_HEIGHT + 0.3 + 0.525;
    expect(bottom - boardTop).toBeGreaterThanOrEqual(1.6 - 0.03);
    expect(JUMBO.y + JUMBO.h / 2).toBeLessThan(JERSEY_Y - 0.82);
    expect(Math.hypot(JUMBO.w / 2 / LOWER.r0, (JUMBO.z - JUMBO.d / 2) / (LOWER.r0 + OVAL_LONGER))).toBeLessThan(1);
    // Under the truss (y 12, 0.28 thick) and the beams stand between.
    expect(JUMBO.y + JUMBO.h / 2).toBeLessThan(BEAM_Y - 1);
  });

  it('jerseys: rows at z = -11.3 and -12.9 at 10.0, 2.6 apart, three of them from the fixtures', () => {
    const s = jerseySlots(FIXTURE_EXHIBITS);
    expect(JERSEY_ROWS).toEqual([-11.3, -12.9]);
    expect(s.map((j) => j.z)).toEqual([-11.3, -12.9, -11.3]);
    expect(s.map((j) => j.y)).toEqual([10, 10, 10]);
    expect(s[1]!.x - s[0]!.x).toBeCloseTo(2.6, 9);
  });

  it('truss: 12 clusters on a ring of radius 14 at height 12, 3 per quarter, in the banks front left, front right, back right, back left', () => {
    const all = clusterLayout();
    expect(all).toHaveLength(12);
    const quarter = (c: (typeof all)[number]): number => (c.pos[2] < 0 ? (c.pos[0] < 0 ? 1 : 2) : c.pos[0] > 0 ? 3 : 4);
    for (const c of all) expect(quarter(c)).toBe(c.bank);
    for (const b of [1, 2, 3, 4]) expect(all.filter((c) => c.bank === b)).toHaveLength(3);
  });
});

describe('the gap in the seats', () => {
  it('rows below 4.2 m open in a straight-sided cut along each tunnel: 4.8 m wide, from 3 m in front of the mouth plane to the face 4.3 m behind it', () => {
    const cutRows = [...Array(LOWER.rows).keys()].filter((i) => rowIsCut(LOWER, i));
    expect(cutRows).toEqual([0, 1, 2, 3, 4, 5, 6]);
    // Rows 0 to 5 are cut all the way back (they would stand in the corridor); row 6 only in front of the face, and runs on over the tunnel.
    expect(cutRows.map((i) => rowCutLimit(LOWER, i))).toEqual([Infinity, Infinity, Infinity, Infinity, Infinity, Infinity, CUT.face]);
    expect(rowCutLimit(LOWER, 7)).toBe(-Infinity);
    expect(Array.from({ length: UPPER.rows }, (_, i) => rowIsCut(UPPER, i))).not.toContain(true);
    expect(CUT).toMatchObject({ halfW: 2.4, front: 3, face: 4.3 });
    const t = TUNNELS[2]!;
    const at = (across: number, along: number): boolean => {
      const d = { x: Math.sin((t.heading * Math.PI) / 180), z: -Math.cos((t.heading * Math.PI) / 180) };
      return inGap(t.x + d.z * -across + d.x * along, t.z + d.x * across + d.z * along);
    };
    expect(at(0, 0)).toBe(true);
    expect(at(2.5, -2.9)).toBe(true); // the walls are 0.2 thick: the seats end at 2.6
    expect(at(2.7, 0)).toBe(false);
    expect(at(0, -3.1)).toBe(false);
    expect(at(0, 4.2)).toBe(true);
    expect(at(0, 4.4)).toBe(false);
    expect(inTunnel(t, t.x, t.z)).toEqual({ across: 0, along: 0 });
  });

  it('the walls of the gap meet the first row in front of the panel, within the gap, on both sides', () => {
    for (const t of TUNNELS)
      for (const side of [-1, 1] as const) {
        const a = alongAtWall(t, side, LOWER.r0);
        expect(a, `${t.room} ${side}`).toBeGreaterThan(-CUT.front);
        expect(a).toBeLessThan(0.1);
      }
  });

  it('the bowl mesh has no seat vertex inside a gap, and none in a tunnel corridor', () => {
    const g = bowlGeometry();
    const pos = g.getAttribute('position');
    const part = g.getAttribute('aPart');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (part.getX(i) === 0 && y < 3.51 && ovalValue(LOWER.r0 + 6, x, z) < 0)
        for (const t of TUNNELS) {
          const q = inTunnel(t, x, z);
          expect(Math.abs(q.across) < CUT.halfW - 0.01 && q.along > -CUT.front + 0.01, `vertex ${i} in the ${t.room} gap`).toBe(false);
        }
      for (const t of TUNNELS) {
        // In the corridor's own frame: local x across, local -z along.
        const rot = tunnelRotY(t);
        const dx = x - t.x;
        const dz = z - t.z;
        const lx = dx * Math.cos(rot) - dz * Math.sin(rot);
        const lz = dx * Math.sin(rot) + dz * Math.cos(rot);
        const inside = Math.abs(lx) < PORTAL.openW / 2 - 0.01 && lz < -0.01 && lz > -PORTAL.depth + 0.01 && y > 0.01 && y < PORTAL.openH - 0.01;
        expect(inside, `vertex ${i} in the ${t.room} corridor`).toBe(false);
      }
    }
    g.dispose();
  });

  it('is a handful of draws: one mesh, under 8k triangles', () => {
    const g = bowlGeometry();
    expect((g.index?.count ?? 0) / 3).toBeLessThan(8000);
    g.dispose();
  });
});

describe('section 2: five stops', () => {
  it('press, projects, hoop, work, research, with the poses of the table', () => {
    const stops = courtStops();
    expect(stops.map((s) => s.id)).toEqual(['press', 'projects', null, 'work', 'research']);
    const heads = stops.map((s) => {
      const d = new THREE.Vector3(s.pose.target.x - s.pose.position.x, 0, s.pose.target.z - s.pose.position.z);
      return deg(Math.atan2(d.x, -d.z));
    });
    heads.forEach((h, i) => near(h, [-148.9, -25.8, 0, 25.8, 148.9][i]!, 0.1, `stop ${i} heading`));
    for (const s of stops) expect(s.pose.position).toEqual(STAND);
    stops.forEach((s, i) => {
      const up = deg(Math.atan2(s.pose.target.y - s.pose.position.y, Math.hypot(s.pose.target.x - s.pose.position.x, s.pose.target.z - s.pose.position.z)));
      if (i === 2) near(up, 12, 0.1, 'hoop elevation');
      else {
        expect(up).toBeGreaterThanOrEqual(2);
        expect(up).toBeLessThanOrEqual(4);
        expect(s.pose.fov).toBe(TUNNEL_FOV);
        const t = TUNNELS.find((x) => x.room === s.id)!;
        expect(s.pose.target).toEqual({ x: t.x, y: 2.6, z: t.z });
      }
    });
    expect(stops[2]!.pose).toEqual(hoopPose());
    expect(hoopPose().fov).toBe(HOOP_FOV);
    expect(hoopPose().target).toEqual({ x: 0, y: 5.2, z: -15 });
  });

  it('the stops are 123.1, 25.8, 25.8, 123.1 and 62.2 degrees apart round the ring', () => {
    const heads = courtStops().map((s) => deg(Math.atan2(s.pose.target.x - s.pose.position.x, -(s.pose.target.z - s.pose.position.z))));
    const gaps = heads.map((h, i) => Math.abs(angleDiff(heads[(i + 1) % heads.length]!, h)));
    gaps.forEach((g, i) => near(g, [123.1, 25.8, 25.8, 123.1, 62.2][i]!, 0.2, `gap ${i}`));
  });

  it('endFrame(court) is the hoop view, on every screen shape', () => {
    expect(endFrame('court', 1280 / 800)).toEqual(hoopPose());
    expect(endFrame('court', 390 / 844)).toEqual(hoopPose());
  });
});

describe('section 2: what the first view shows (the table, within 6 px)', () => {
  const rows: Array<[keyof typeof SIZES, number, number]> = [['desk', 696, 0], ['phone', 700, 0]];
  const want = {
    desk: { jerseys: [179, 258], jumbo: [283, 377], jumboW: 214, board: [429, 466], rim: 457, lower: [434, 528], upper: [331, 412], ball: 605 },
    phone: { jerseys: [189, 273], jumbo: [299, 398], jumboW: 226, board: [453, 492], rim: 482, lower: [458, 557], upper: [350, 434], ball: 639 },
  } as const;

  for (const [name, clearBottom] of rows) {
    const size = SIZES[name];
    const w = want[name];
    it(`${name}: jerseys, jumbotron, backboard, rim, ball and both crowd tiers, clear of the controls (68 to ${clearBottom})`, () => {
      const cam = camera(hoopPose(), size[0] / size[1]);
      const pts = (xs: number[], ys: number[], zs: number[]): Array<[number, number, number]> => xs.flatMap((x) => ys.flatMap((y) => zs.map((z) => [x, y, z] as [number, number, number])));
      const slots = jerseySlots([...FIXTURE_EXHIBITS, ...FIXTURE_EXHIBITS.map((e) => ({ ...e, id: `${e.id}b` }))]);
      const jerseys = extent(cam, size, slots.flatMap((s) => pts([s.x - 0.55, s.x + 0.55], [JERSEY_Y - 0.82, JERSEY_Y + 0.82], [s.z])));
      near(jerseys.y0, w.jerseys[0], 6, 'jerseys top');
      near(jerseys.y1, w.jerseys[1], 6, 'jerseys bottom');
      const jumbo = extent(cam, size, pts([-3.2, 3.2], [JUMBO.y - 1.5, JUMBO.y + 1.5], [JUMBO.z + 1.2]));
      near(jumbo.y0, w.jumbo[0], 6, 'jumbotron top');
      near(jumbo.y1, w.jumbo[1], 6, 'jumbotron bottom');
      near(jumbo.x1 - jumbo.x0, w.jumboW, 6, 'jumbotron width');
      const board = extent(cam, size, pts([-0.9, 0.9], [2.825, 3.875], [-HOOP.board]));
      near(board.y0, w.board[0], 6, 'board top');
      near(board.y1, w.board[1], 6, 'board bottom');
      near(board.x1 - board.x0, name === 'desk' ? 64 : 67, 5, 'board width');
      // Visible space between the jerseys, the jumbotron and the hoop (at least 22 px), and room above and below.
      expect(jumbo.y0 - jerseys.y1, 'jerseys to jumbotron').toBeGreaterThanOrEqual(22);
      expect(board.y0 - jumbo.y1, 'jumbotron to hoop').toBeGreaterThanOrEqual(22);
      near(px(cam, size, 0, RIM_HEIGHT, -HOOP.rim).y, w.rim, 6, 'rim');
      near(px(cam, size, BALL_AT.x, BALL_AT.y, BALL_AT.z).y, w.ball, 6, 'ball');
      // Crowd either side of the jumbotron (upper) and of the hoop (lower), at 20 degrees round the bowl.
      const at = (r: number, a: number, y: number): [number, number, number] => [r * Math.sin((a * Math.PI) / 180), y, -r * Math.cos((a * Math.PI) / 180)];
      const lower = extent(cam, size, [at(LOWER.r0, 18, 1.4), at(bowlOuterR(LOWER), 18, 4.4), at(LOWER.r0, -18, 1.4), at(bowlOuterR(LOWER), -18, 4.4)]);
      const upper = extent(cam, size, [at(UPPER.r0, 18, 6.5), at(bowlOuterR(UPPER), 18, 12.1), at(UPPER.r0, -18, 6.5), at(bowlOuterR(UPPER), -18, 12.1)]);
      expect(lower.y1).toBeGreaterThan(w.lower[0]);
      expect(upper.y0).toBeLessThan(w.upper[1]);
      for (const [what, y] of [['jerseys', jerseys.y0], ['jumbotron', jumbo.y0], ['board', board.y0], ['ball', px(cam, size, 0, BALL_AT.y, BALL_AT.z).y], ['jerseys bottom', jerseys.y1]] as const) {
        expect(y, what).toBeGreaterThanOrEqual(68);
        expect(y, what).toBeLessThanOrEqual(clearBottom);
      }
    });
  }

  it('desktop: both front tunnels are whole in the first view at 1280x800, labels and frames; on a phone they sit just outside it', () => {
    for (const room of ['projects', 'work'] as const) {
      const t = TUNNELS.find((x) => x.room === room)!;
      const rot = tunnelRotY(t);
      const at = (lx: number, y: number, lz: number): [number, number, number] => [t.x + lx * Math.cos(rot) + lz * Math.sin(rot), y, t.z - lx * Math.sin(rot) + lz * Math.cos(rot)];
      const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => at((sx * SIGN.w) / 2, SIGN.y + (sy * SIGN.h) / 2, -CUT.face + SIGN.proud)));
      const frame = [-2.4, 2.4].flatMap((lx) => [0, FACE.h].map((y) => at(lx, y, -CUT.face)));
      const cam = camera(hoopPose(), 1280 / 800);
      for (const pts of [corners, frame]) {
        const e = extent(cam, SIZES.desk, pts);
        expect(e.x0, `${room} left`).toBeGreaterThanOrEqual(0);
        expect(e.x1, `${room} right`).toBeLessThanOrEqual(1280);
        expect(e.y0, `${room} top`).toBeGreaterThanOrEqual(68);
        expect(e.y1, `${room} bottom`).toBeLessThanOrEqual(696);
      }
      // The cut is just outside or at the edge of a phone's first view (390 wide), which is why the light reaches in from the sides.
      const phone = extent(camera(hoopPose(), 390 / 844), SIZES.phone, frame);
      expect(room === 'projects' ? phone.x1 : 390 - phone.x0, `${room} at the phone view's edge`).toBeLessThan(60);
    }
  });
});

describe('section 2: faced tunnels', () => {
  const stops = courtStops().filter((s) => s.id !== null);
  for (const [name, size] of Object.entries(SIZES) as Array<[string, readonly [number, number]]>) {
    for (const stop of stops) {
      it(`${name}, ${stop.id}: mouth centred, whole portal and label in frame, letters at least 12 px`, () => {
        const t = TUNNELS.find((x) => x.room === stop.id)!;
        const cam = camera(stop.pose, size[0] / size[1]);
        const rot = tunnelRotY(t);
        const world = (lx: number, y: number, lz: number): [number, number, number] => [t.x + lx * Math.cos(rot) + lz * Math.sin(rot), y, t.z - lx * Math.sin(rot) + lz * Math.cos(rot)];
        const mouth = px(cam, size, ...world(0, 2.6, 0));
        near(mouth.x, size[0] / 2, 1, 'mouth centre x');
        // The opening in the face, 4.3 m behind the mouth on the same line, is centred too.
        near(px(cam, size, ...world(0, 1.6, -CUT.face)).x, size[0] / 2, 1, 'opening centre x');
        const outline = [-2.4, 2.4].flatMap((lx) => [0, FACE.h].map((y) => world(lx, y, -CUT.face)));
        const label = [-SIGN.w / 2, SIGN.w / 2].flatMap((lx) => [SIGN.y - SIGN.h / 2, SIGN.y + SIGN.h / 2].map((y) => world(lx, y, -CUT.face + SIGN.proud)));
        for (const [x, y, z] of [...outline, ...label]) {
          const v = px(cam, size, x, y, z).ndc;
          expect(Math.abs(v.x)).toBeLessThanOrEqual(1);
          expect(Math.abs(v.y)).toBeLessThanOrEqual(1);
        }
        const l = extent(cam, size, label);
        // Cap height is about 0.46 of the plate: the font fills 0.64 of its height.
        const letters = (l.y1 - l.y0) * 0.64 * 0.72;
        if (name === 'phone') expect(letters).toBeGreaterThanOrEqual(12);
        // The cut is 4.8 m wide at the face, 4.3 m behind the mouth.
        const portal = extent(cam, size, [-2.4, 2.4].flatMap((lx) => [0, FACE.h].map((y) => world(lx, y, -CUT.face))));
        if (name === 'phone') near(portal.x1 - portal.x0, t.pair === 'front' ? 156 : 183, 12, 'cut width');
      });
    }
  }
});

describe('picking: mouth, frame and label of each tunnel all enter that room', () => {
  const set = buildArena({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.court, palettes: PALETTES });
  set.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const eye = new THREE.Vector3(STAND.x, STAND.y, STAND.z);
  const hit = (p: THREE.Vector3): ReturnType<typeof pickTargetOf> => {
    ray.set(eye, p.clone().sub(eye).normalize());
    for (const h of ray.intersectObjects(set.pickables, false)) {
      const target = pickTargetOf(h.object.userData);
      if (target) return target;
    }
    return null;
  };
  for (const t of TUNNELS) {
    it(`${t.room}`, () => {
      const rot = tunnelRotY(t);
      const world = (lx: number, y: number, lz: number): THREE.Vector3 => new THREE.Vector3(t.x + lx * Math.cos(rot) + lz * Math.sin(rot), y, t.z - lx * Math.sin(rot) + lz * Math.cos(rot));
      // The cut (between its walls), the opening at its end and the sign over it all enter the room; lz is minus the distance behind the mouth.
      expect(hit(world(0, 1.6, -0.2))).toEqual({ kind: 'room', room: t.room });
      expect(hit(world(-2.2, 1.8, -1.7))).toEqual({ kind: 'room', room: t.room });
      expect(hit(world(2.2, 1.0, -2.2))).toEqual({ kind: 'room', room: t.room });
      expect(hit(world(0, 2.4, -CUT.face + 0.02))).toEqual({ kind: 'room', room: t.room });
      expect(hit(world(0, SIGN.y, -CUT.face + 0.02))).toEqual({ kind: 'room', room: t.room });
      expect(hit(world(1.5, SIGN.y + 0.2, -CUT.face + 0.02))).toEqual({ kind: 'room', room: t.room });
    });
  }
  it('a jersey and the ball are still pickable', () => {
    expect(set.pickables.filter((m) => m.userData.pick?.kind === 'jersey')).toHaveLength(3);
    expect(hit(new THREE.Vector3(BALL_AT.x, 0.3, BALL_AT.z))).toEqual({ kind: 'spot', id: 'ball' });
  });
  it('the hoops stand at z = +-12.42 and the ball at the top of the key', () => {
    const rims: number[] = [];
    set.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry?.type === 'TorusGeometry') rims.push(new THREE.Vector3().setFromMatrixPosition(m.matrixWorld).z);
    });
    expect(rims.map((z) => Math.round(z * 100) / 100).sort((a, b) => a - b)).toEqual([-12.42, 12.42]);
    const balls = set.pickables.filter((m) => !m.userData.pickProxy && m.userData.pick?.id === 'ball');
    expect(new THREE.Vector3().setFromMatrixPosition(balls[0]!.matrixWorld).z).toBeCloseTo(-6.8, 9);
  });
});

describe('budgets of the rough court, drawn without culling (the worst case)', () => {
  const limit = { low: [54, 25_000], medium: [62, 32_000], high: [70, 40_000] } as const;
  for (const tier of ['low', 'medium', 'high'] as const) {
    it(`${tier}: calls and triangles within ${limit[tier][0]} / ${limit[tier][1]}`, () => {
      const set = buildArena({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.court, palettes: PALETTES });
      set.onTier!(tier);
      let calls = 0;
      let tris = 0;
      set.group.traverseVisible((o) => {
        const m = o as THREE.InstancedMesh;
        if (!m.isMesh || (m.isInstancedMesh && m.count === 0)) return;
        calls++;
        const g = m.geometry;
        tris += ((g.index ? g.index.count : g.getAttribute('position').count) / 3) * (m.isInstancedMesh ? m.count : 1);
      });
      expect(calls).toBeLessThanOrEqual(limit[tier][0]);
      expect(tris).toBeLessThanOrEqual(limit[tier][1]);
    });
  }
});

describe('painted words', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A document whose canvases record the text they are asked to draw, with a plain width model. */
  function stubDocument(): { texts: Array<{ text: string; px: number; x: number }> } {
    const texts: Array<{ text: string; px: number; x: number }> = [];
    vi.stubGlobal('document', {
      createElement: () => {
        const ctx = {
          font: '', fillStyle: '', strokeStyle: '', lineWidth: 0, shadowColor: '', shadowBlur: 0, textAlign: '', textBaseline: '',
          fillRect() {}, strokeRect() {},
          measureText(t: string) { return { width: t.length * parseFloat(/(\d+)px/.exec(ctx.font)![1]!) * 0.62 }; },
          fillText(t: string, x: number) { texts.push({ text: t, px: parseFloat(/(\d+)px/.exec(ctx.font)![1]!), x }); },
          strokeText() {}, // the letters get a hard edge under the fill (M6-B): the test only counts the filled text
        };
        return { width: 0, height: 0, getContext: () => ctx };
      },
    });
    return { texts };
  }

  it('without a document nothing is painted and the boards stay plain', () => {
    expect(paintLabels([{ key: 'work', text: 'Locker room', plate: '#000', rim: '#fff' }])).toBeNull();
    expect(paintJumbotron('Darian Wong')).toBeNull();
    const set = buildArena({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.court, palettes: PALETTES, roomNames: ROOM_NAMES_FIXTURE, hallOf: 'DARIAN WONG' });
    expect(set.group.children.length).toBeGreaterThan(10);
  });

  it('every label is the room name as the page spells it, with at least 5% padding either side', () => {
    const { texts } = stubDocument();
    const atlas = paintLabels(TUNNELS.map((t) => ({ key: t.room, text: ROOM_NAMES_FIXTURE[t.room], ...DOORS[t.room] })));
    expect(atlas).not.toBeNull();
    expect(texts.map((t) => t.text)).toEqual(TUNNELS.map((t) => ROOM_NAMES_FIXTURE[t.room]));
    for (const t of texts) {
      const width = t.text.length * t.px * 0.62;
      expect(width / LABEL_CELL.w, t.text).toBeLessThanOrEqual(0.9);
      expect(t.x).toBe(LABEL_CELL.w / 2);
    }
    expect(Object.keys(atlas!.rects)).toEqual(TUNNELS.map((t) => t.room));
  });

  it('label cells never touch: a gutter of dark between them and UVs inset from each cell, so no edge samples a neighbour\'s rim', () => {
    stubDocument();
    const atlas = paintLabels(TUNNELS.map((t) => ({ key: t.room, text: ROOM_NAMES_FIXTURE[t.room], ...DOORS[t.room] })))!;
    const H = (LABEL_CELL.h + LABEL_GUTTER) * TUNNELS.length;
    const px = TUNNELS.map((t) => {
      const [, v0, , v1] = atlas.rects[t.room]!;
      return { top: (1 - v1) * H, bottom: (1 - v0) * H };
    });
    px.forEach((r, i) => {
      expect(r.bottom - r.top).toBeCloseTo(LABEL_CELL.h - 2 * LABEL_INSET, 5);
      if (i > 0) expect(r.top - px[i - 1]!.bottom).toBeGreaterThanOrEqual(LABEL_GUTTER);
    });
  });

  it('the jumbotron says DARIAN WONG on one line for the long faces and on two for the ends', () => {
    const { texts } = stubDocument();
    const atlas = paintJumbotron('Darian Wong');
    expect(atlas).not.toBeNull();
    expect(texts.map((t) => t.text)).toEqual(['DARIAN WONG', 'DARIAN', 'WONG']);
    expect(JUMBO_CELLS.wide.w / JUMBO_CELLS.wide.h).toBeCloseTo(JUMBO.w / JUMBO.h, 1);
    expect(JUMBO_CELLS.tall.w / JUMBO_CELLS.tall.h).toBeCloseTo(JUMBO.d / JUMBO.h, 1);
  });
});
