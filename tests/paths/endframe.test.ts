// What the visitor sees standing on the court (docs/specs/m5-c-round-court.md, section 2 and the notes on the
// rough version): the first view and the four tunnel stops at both sizes, clear of the controls. The arena's
// sizes are scene-dev's (src/scene/courtLayout.ts).
import { describe, expect, it } from 'vitest';
import { BALL, COURT_POSE, COURT_STOPS, DROP_LAND, DROP_TOP, PLACE_POSES } from '../../src/paths/poses';
import { WORK_LIGHT } from '../../src/paths/track';
import { REVEAL_TUNING } from '../../src/paths/tuning';
import { HOOP, JERSEY_ROWS, JERSEY_Y, JUMBO, LABEL, PORTAL, RIM_HEIGHT } from '../../src/scene/courtLayout';
import { COURT_LOOK } from '../../src/scene/look';
import type { CameraPose, RoomStop, Vec3 } from '../../src/types';
import { inTunnel, type Tunnel } from './solids';
import { inFrame, ndc, pitchDeg } from './support';

/** Width and height in CSS px, and the band between the controls at the top and the bottom. */
const SCREENS = [
  ['1280x800', 1280, 800, 68, 696],
  ['390x844', 390, 844, 68, 700],
] as const;

const slab = (width: number, y: readonly [number, number], z: number): Vec3[] => [-width / 2, width / 2].flatMap((x) => y.map((at) => ({ x, y: at, z })));
const JUMBOTRON = slab(JUMBO.w, [JUMBO.y - JUMBO.h / 2, JUMBO.y + JUMBO.h / 2], JUMBO.z + JUMBO.d / 2);
/** The board and its frame: 1.86 x 1.14, its middle 0.3 above the rim. */
const BOARD = slab(1.86, [RIM_HEIGHT - 0.27, RIM_HEIGHT + 0.87], -HOOP.board);
const RIM = slab(0.46, [RIM_HEIGHT, RIM_HEIGHT], -HOOP.rim);
const JERSEYS = JERSEY_ROWS.flatMap((z) => slab(1, [JERSEY_Y - 0.75, JERSEY_Y + 0.75], z));
/** The middle of a row of heads, either side of the hoop's line. */
const seats = (radius: number, y: number): Vec3[] => [-14, 14].map((deg) => ({ x: radius * Math.sin((deg * Math.PI) / 180), y, z: -radius * Math.cos((deg * Math.PI) / 180) }));

const labelOf = (room: Tunnel): Vec3[] => [-LABEL.w / 2, LABEL.w / 2].flatMap((x) => [-LABEL.h / 2, LABEL.h / 2].map((y) => inTunnel(room, x, LABEL.y + y, -PORTAL.frameDepth)));
const openingOf = (room: Tunnel): Vec3[] => [-PORTAL.openW / 2, PORTAL.openW / 2].flatMap((x) => [0, PORTAL.openH].map((y) => inTunnel(room, x, y, 0)));
const frameOf = (room: Tunnel): Vec3[] => [-PORTAL.frameW / 2, PORTAL.frameW / 2].flatMap((x) => [0, PORTAL.frameH].map((y) => inTunnel(room, x, y, -PORTAL.frameDepth)));

const px = (pose: CameraPose, w: number, h: number, p: Vec3): { x: number; y: number } => {
  const q = ndc(pose, w / h, p);
  expect(q.depth).toBeGreaterThan(0);
  return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h };
};

describe('work light', () => {
  it("WORK_LIGHT is COURT_LOOK's 0.1 off point, so banks are fully off in the dark", () => {
    expect(WORK_LIGHT).toBe(COURT_LOOK.workLight);
  });
});

describe.each(SCREENS)('the first view, %s', (_name, w, h, top, bottom) => {
  it('holds the jerseys, the jumbotron, the backboard, the rim, the ball and both crowd tiers, clear of every control', () => {
    for (const p of [...JERSEYS, ...JUMBOTRON, ...BOARD, ...RIM, BALL, ...seats(20.5, 3), ...seats(27, 9)]) {
      const at = px(COURT_POSE, w, h, p);
      expect(at.x).toBeGreaterThan(0);
      expect(at.x).toBeLessThan(w);
      expect(at.y).toBeGreaterThan(top);
      expect(at.y).toBeLessThan(bottom);
    }
  });

  it('leaves at least 15 px between the hoop, the jumbotron and the jerseys, and holds them level in the free band', () => {
    const ys = (points: Vec3[]): number[] => points.map((p) => px(COURT_POSE, w, h, p).y);
    expect(Math.min(...ys(JUMBOTRON)) - Math.max(...ys(JERSEYS))).toBeGreaterThan(15);
    expect(Math.min(...ys(BOARD)) - Math.max(...ys(JUMBOTRON))).toBeGreaterThan(15);
    // Space over the jerseys and under the ball: neither edge is crowded.
    expect(Math.min(...ys(JERSEYS)) - top).toBeGreaterThan(50);
    expect(bottom - px(COURT_POSE, w, h, BALL).y).toBeGreaterThan(50);
  });
});

describe('the first view', () => {
  it('1280x800: both front tunnels are whole, frame and label; on a phone their labels are out of view', () => {
    for (const room of ['projects', 'work'] as const) {
      expect(inFrame(COURT_POSE, 1280 / 800, [...openingOf(room), ...frameOf(room), ...labelOf(room)]), room).toBe(true);
      expect(labelOf(room).some((p) => inFrame(COURT_POSE, 390 / 844, [p])), room).toBe(false);
    }
  });

  it('stands at eye height on the one spot, looking 12 deg up through a 75 deg lens', () => {
    expect(COURT_POSE.position).toEqual({ x: 0, y: 1.6, z: 2 });
    expect(pitchDeg(COURT_POSE)).toBeCloseTo(12, 1);
    expect(COURT_POSE.fov).toBe(75);
  });
});

const TUNNEL_STOPS = COURT_STOPS.filter((stop): stop is RoomStop & { id: Tunnel } => stop.id !== null);
describe.each(SCREENS)('facing a tunnel, %s', (_name, w, h, top, bottom) => {
  it.each(TUNNEL_STOPS.map((stop) => [stop.id, stop.pose] as const))('%s: its mouth is centred, the whole portal and its label are in frame, clear of every control', (room, pose) => {
    expect(px(pose, w, h, inTunnel(room, 0, 1.6, 0)).x).toBeCloseTo(w / 2, 6);
    for (const p of [...openingOf(room), ...frameOf(room), ...labelOf(room)]) {
      const at = px(pose, w, h, p);
      expect(at.x).toBeGreaterThan(0);
      expect(at.x).toBeLessThan(w);
      expect(at.y).toBeGreaterThan(top);
      expect(at.y).toBeLessThan(bottom);
    }
    expect(pitchDeg(pose)).toBeGreaterThan(2.5);
    expect(pitchDeg(pose)).toBeLessThan(4);
  });
});

describe('the intro moved 6.8 m with the ball', () => {
  it('drop, landing and backpedal keep their distances; it lands at the top of the key and backs to centre court', () => {
    expect(BALL).toEqual({ x: 0, y: 0.12, z: -6.8 });
    // As approved in M3-L, with the ball on the centre spot: 1.976 m south of it, standing 8.8 m south.
    expect(DROP_TOP.position).toEqual({ x: -0.53, y: 2.314, z: expect.closeTo(1.976 - 6.8, 9) as number });
    expect(DROP_LAND.position.z).toBeCloseTo(1.976 - 6.8, 9);
    expect(COURT_POSE.position.z).toBeCloseTo(8.8 - 6.8, 9);
    expect(REVEAL_TUNING.reveal.lookUp.target.z).toBeCloseTo(-8.6 - 6.8, 9);
  });

  it('the rafters and the shoot-around moved with it', () => {
    expect(PLACE_POSES.education).toEqual({ position: { x: 0, y: 1.6, z: -2.8 }, target: { x: 0, y: 9, z: -12.8 }, fov: 70 });
    expect(PLACE_POSES.personal).toEqual({ position: { x: -5, y: 1.6, z: -1.3 }, target: { x: 0, y: 0.5, z: -6.8 }, fov: 60 });
  });
});
