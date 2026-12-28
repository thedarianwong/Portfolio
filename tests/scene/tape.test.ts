// The Film room's tape as maths: from the eye nothing changes, and the layup is a real arc under gravity.
import { describe, expect, it } from 'vitest';
import { project } from '../../src/scene/frame';
import { FLAT_Z, flattenPoint, HOOP, isAhead, LAYUP, layupPose, m2Seconds, ramp, RIM_CENTRE, TAPE } from '../../src/scene/tape';

const eyePose = { position: TAPE.eye, target: { x: 0, y: TAPE.eye.y, z: TAPE.eye.z - 10 }, fov: 53 };
const atEye = (v: { x: number; y: number; z: number }) => ({ x: v.x + TAPE.eye.x, y: v.y + TAPE.eye.y, z: v.z + TAPE.eye.z });

// The walk-in's own curves for room:move:2 (src/paths/tuning.ts, research.layup): 0 to 0.375 over 5.0 to 5.6 on power1.in,
// then to 1 at 6.6 on power1.out. The test drives the level from these times, as the table does.
const move2At = (sec: number): number => {
  if (sec <= 5) return 0;
  if (sec <= 5.6) return 0.375 * ((sec - 5) / 0.6) ** 2;
  if (sec >= 6.6) return 1;
  const p = sec - 5.6;
  return 0.375 + 0.625 * (1 - (1 - p) ** 2);
};
const poseAt = (sec: number) => layupPose(1, move2At(sec), atEye);

describe('tape flattening', () => {
  it('puts every point on the plane just behind the screen, along its own line of sight from the eye', () => {
    for (const p of [{ x: 0, y: 2.65, z: -5.4 }, { x: -3, y: -0.25, z: -9 }, { x: 4, y: 3, z: -40 }, { x: 0.2, y: 2, z: -4.1 }]) {
      const f = flattenPoint(p);
      expect(f.z).toBeCloseTo(FLAT_Z, 9);
      const a = { x: p.x - TAPE.eye.x, y: p.y - TAPE.eye.y, z: p.z - TAPE.eye.z };
      const b = { x: f.x - TAPE.eye.x, y: f.y - TAPE.eye.y, z: f.z - TAPE.eye.z };
      expect(a.y * b.z - a.z * b.y).toBeCloseTo(0, 9);
      expect(a.z * b.x - a.x * b.z).toBeCloseTo(0, 9);
    }
  });
  it('lands on the same screen pixel from the eye, at both screen shapes', () => {
    for (const aspect of [1280 / 800, 390 / 844]) {
      for (const p of [{ x: 0.5, y: 2.2, z: -5.5 }, { x: -1.2, y: 0, z: -8 }, { x: 0, y: 2.55, z: -5.1 }]) {
        const a = project(eyePose, aspect, p);
        const b = project(eyePose, aspect, flattenPoint(p));
        expect(b.x).toBeCloseTo(a.x, 9);
        expect(b.y).toBeCloseTo(a.y, 9);
      }
    }
  });
  it('the eye is level at 2.65 (2.9 m on the tape), the tape floor is 0.25 m below the room and the screen is 4.0 x 2.25', () => {
    expect(TAPE.eye).toEqual({ x: 0, y: 2.65, z: -3.9 });
    expect(TAPE.floorDrop).toBe(0.25);
    expect(TAPE.eye.y + TAPE.floorDrop).toBeCloseTo(2.9, 9);
    expect(TAPE.screen).toMatchObject({ z: -6, width: 4, height: 2.25 });
  });
  it('geometry must start 0.2 m in front of the eye; ramp eases from 0 to 1', () => {
    expect(isAhead({ x: 0, y: 0, z: -4.1 })).toBe(true);
    expect(isAhead({ x: 0, y: 0, z: -4.0 })).toBe(false);
    expect(ramp(0.2, 0.5, 1)).toBe(0);
    expect(ramp(0.75, 0.5, 1)).toBeCloseTo(0.5, 9);
  });
});

describe('the hoop in the frozen frame (from the eye at both screen shapes)', () => {
  it('the glass is 1.6 m ahead and the rim is at 3.05 m on the tape', () => {
    expect(TAPE.eye.z - HOOP.glassZ).toBeCloseTo(1.6, 9);
    expect(HOOP.rimY + TAPE.floorDrop).toBeCloseTo(3.05, 9);
    expect(RIM_CENTRE.z).toBeCloseTo(HOOP.glassZ + HOOP.rimOut + HOOP.rimRadius, 9);
  });
  it('rim, net bottom and the ball at rest are inside the screen at both shapes', () => {
    const end = poseAt(6.6).ball;
    for (const aspect of [1280 / 800, 390 / 844]) {
      for (const p of [RIM_CENTRE, { ...RIM_CENTRE, x: RIM_CENTRE.x - HOOP.rimRadius }, { ...RIM_CENTRE, x: RIM_CENTRE.x + HOOP.rimRadius }, { ...RIM_CENTRE, y: RIM_CENTRE.y - HOOP.netLength }, end]) {
        const q = project({ ...eyePose, fov: 53 }, aspect, p);
        // Inside the screen opening: 4.0 x 2.25 at 2.1 m ahead of the eye.
        const sx = (q.x * Math.tan((53 * Math.PI) / 360) * aspect * 2.1);
        const sy = q.y * Math.tan((53 * Math.PI) / 360) * 2.1;
        expect(Math.abs(sy)).toBeLessThan(TAPE.screen.height / 2);
        if (aspect > 1) expect(Math.abs(sx)).toBeLessThan(TAPE.screen.width / 2);
      }
    }
  });
});

describe('the layup', () => {
  it('maps the level to seconds through the walk-in curves: release at 0.375, rest at 1', () => {
    expect(m2Seconds(0)).toBe(0);
    expect(m2Seconds(0.375)).toBeCloseTo(LAYUP.release, 9);
    expect(m2Seconds(1)).toBeCloseTo(LAYUP.duration, 9);
    for (const sec of [5.1, 5.3, 5.5, 5.7, 6.0, 6.3, 6.5]) expect(m2Seconds(move2At(sec)) + 5).toBeCloseTo(sec, 6);
  });
  it('starts the dribble in the hand, and the ball is in the hand until the release at 5.6 s', () => {
    const a = layupPose(0, 0, atEye);
    const rest = atEye(LAYUP.rest);
    expect(a.ball.y).toBeCloseTo(rest.y, 9); // the peak of a dribble is the hand
    for (const sec of [5.2, 5.4, 5.59]) {
      const p = poseAt(sec);
      expect(p.hand).toEqual(p.ball);
    }
  });
  it('dribbles: two bounces on the floor between the hand at 0, 0.5 and 1', () => {
    const floor = -TAPE.floorDrop + HOOP.ballRadius;
    expect(layupPose(0.25, 0, atEye).ball.y).toBeCloseTo(floor, 9);
    expect(layupPose(0.75, 0, atEye).ball.y).toBeCloseTo(floor, 9);
    expect(layupPose(0.5, 0, atEye).ball.y).toBeCloseTo(atEye(LAYUP.rest).y, 9);
    expect(layupPose(1, 0, atEye).ball.y).toBeCloseTo(atEye(LAYUP.rest).y, 9);
    for (let m = 0; m <= 1; m += 0.01) expect(layupPose(m, 0, atEye).ball.y).toBeGreaterThanOrEqual(floor - 1e-9);
  });
  it('after the release the ball is under plain gravity: constant sideways speed and 9.8 m/s^2 down, per leg', () => {
    const dt = 0.01;
    const legs: [number, number][] = [[5.62, 5.88], [5.93, 6.15]];
    for (const [a, b] of legs) {
      for (let s = a; s + 2 * dt <= b; s += dt) {
        const p0 = poseAt(s).ball;
        const p1 = poseAt(s + dt).ball;
        const p2 = poseAt(s + 2 * dt).ball;
        expect((p2.y - 2 * p1.y + p0.y) / (dt * dt)).toBeCloseTo(-LAYUP.gravity, 3);
        expect(p2.x - 2 * p1.x + p0.x).toBeCloseTo(0, 9);
        expect(p2.z - 2 * p1.z + p0.z).toBeCloseTo(0, 9);
      }
    }
  });
  it('kisses the glass at 5.9 s, falls through the middle of the rim at 6.18 s and stops just under it', () => {
    const glass = poseAt(5.9).ball;
    expect(glass.z).toBeCloseTo(HOOP.glassZ + HOOP.ballRadius, 3);
    expect(glass.y).toBeGreaterThan(HOOP.boardBottom);
    expect(glass.y).toBeLessThan(HOOP.boardBottom + HOOP.boardHeight);
    const rim = poseAt(6.18).ball;
    expect(rim.x).toBeCloseTo(RIM_CENTRE.x, 2);
    expect(rim.z).toBeCloseTo(RIM_CENTRE.z, 2);
    expect(rim.y).toBeCloseTo(RIM_CENTRE.y, 2);
    const end = poseAt(6.6).ball;
    expect(RIM_CENTRE.y - end.y).toBeGreaterThan(0.2);
    expect(RIM_CENTRE.y - end.y).toBeLessThan(0.3);
    expect(Math.hypot(end.x - RIM_CENTRE.x, end.z - RIM_CENTRE.z)).toBeLessThan(0.06);
  });
  it('clears the rim ring on the way down: inside the ring by the ball radius whenever it is level with the rim', () => {
    for (let s = 6.0; s < 6.3; s += 0.002) {
      const b = poseAt(s).ball;
      if (Math.abs(b.y - RIM_CENTRE.y) < HOOP.ballRadius * 0.3) expect(Math.hypot(b.x - RIM_CENTRE.x, b.z - RIM_CENTRE.z)).toBeLessThan(HOOP.rimRadius - HOOP.ballRadius);
    }
  });
  it('never moves backward through the glass or leaves the room, and falls monotonically into the net', () => {
    let last = Infinity;
    for (let s = 5.0; s <= 6.6; s += 0.01) {
      const b = poseAt(s).ball;
      expect(b.z).toBeGreaterThanOrEqual(HOOP.glassZ + HOOP.ballRadius - 1e-6);
    }
    for (let s = 6.2; s <= 6.6; s += 0.01) {
      const y = poseAt(s).ball.y;
      expect(y).toBeLessThanOrEqual(last + 1e-9);
      last = y;
    }
  });
  it('the net is pushed while the ball is in it, and sways after', () => {
    expect(poseAt(5.7).netBall).toBe(9);
    expect(poseAt(6.4).netBall).toBeGreaterThan(0.1);
    expect(poseAt(6.4).netBall).toBeLessThan(0.3);
    expect(Math.max(...[6.2, 6.25, 6.3, 6.35, 6.4].map((s) => Math.abs(poseAt(s).netSway)))).toBeGreaterThan(0.005);
    expect(poseAt(5.7).netSway).toBe(0);
  });
  it('the hand is at the ball until the release, lets go, and is down and away by 6.6 s', () => {
    const away = atEye(LAYUP.away);
    const end = poseAt(6.6).hand;
    expect(end.x).toBeCloseTo(away.x, 6);
    expect(end.y).toBeCloseTo(away.y, 6);
    // Far below the screen's lower edge from the eye.
    expect(end.y).toBeLessThan(TAPE.eye.y - 1.0);
    expect(poseAt(5.7).hand).not.toEqual(poseAt(5.7).ball);
  });
  it('the hand and ball keep clear of the eye by the flatten minimum', () => {
    for (let s = 5.0; s <= 6.6; s += 0.05) {
      const p = poseAt(s);
      expect(TAPE.eye.z - p.ball.z).toBeGreaterThan(TAPE.minAhead);
      expect(TAPE.eye.z - p.hand.z).toBeGreaterThan(TAPE.minAhead);
    }
  });
});
