// Pure ballistic flights for the front door (FR-2, FR-3). Units are door metres, independent of
// the canvas: x right, y up, z away from the shooter toward the hoop. Constant gravity, no physics
// engine. A flight is a chain of parabolic segments joined at rim and floor contacts.
import type { ShotGesture, ShotOutcome } from '../types';
import { clampGesture, releaseError, SHOT_TUNING } from './outcome';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const DOOR = {
  gravity: 9.8,
  /** Ball centre at release: low in the frame, just ahead of the eyes. */
  release: { x: 0, y: 1.15, z: 0.65 },
  rim: { x: 0, y: 3.05, z: 4.2 },
  rimRadius: 0.23,
  ballRadius: 0.12,
  netDepth: 0.42,
  /** Backboard plane, its width, height and bottom edge. */
  boardZ: 4.58,
  boardWidth: 1.8,
  boardHeight: 1.05,
  boardBottom: 2.9,
  /** Seconds from release to the rim for a perfect release. */
  flightTime: 0.85,
  /** Rim-in hop from the contact point to the centre. */
  hopTime: 0.3,
  /** Bounce back to the shooter's hands after a miss. */
  returnTime: 0.85,
  /** Preview aim: lateral metres per radian, and depth metres per unit of power error. */
  aimSide: 3.2,
  aimDepth: 2.6,
  /** Share of the preview flight drawn as the dotted arc. */
  aimShare: 0.62,
} as const;

/** One parabola: p and v at time t0, valid until t1. */
export interface Segment {
  t0: number;
  t1: number;
  p: Vec3;
  v: Vec3;
}

export interface Flight {
  result: ShotOutcome['result'];
  segments: Segment[];
  /** Rim contact (rim-in, miss) or net contact (swish): the shot:landed frame. */
  landedAt: number;
  /** Ball centre reaches the bottom of the net. null on a miss. */
  madeAt: number | null;
  duration: number;
  /** Where the ball meets the rim or the net. */
  contact: Vec3;
}

/** Position on a segment at absolute time t. */
export function segmentAt(s: Segment, t: number): Vec3 {
  const dt = t - s.t0;
  return { x: s.p.x + s.v.x * dt, y: s.p.y + s.v.y * dt - 0.5 * DOOR.gravity * dt * dt, z: s.p.z + s.v.z * dt };
}

export function segmentVelocity(s: Segment, t: number): Vec3 {
  return { x: s.v.x, y: s.v.y - DOOR.gravity * (t - s.t0), z: s.v.z };
}

/** Launch velocity that carries a ball from `from` to `to` in `time` seconds. */
export function launch(from: Vec3, to: Vec3, time: number): Vec3 {
  return {
    x: (to.x - from.x) / time,
    y: (to.y - from.y + 0.5 * DOOR.gravity * time * time) / time,
    z: (to.z - from.z) / time,
  };
}

/** Later of the two times at which a segment's height equals y (falling side), or null. */
export function timeAtHeight(s: Segment, y: number): number | null {
  const a = -0.5 * DOOR.gravity;
  const b = s.v.y;
  const c = s.p.y - y;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  return s.t0 + (-b - Math.sqrt(disc)) / (2 * a);
}

/** Ball position at time t, clamped to the flight. */
export function flightAt(f: Flight, t: number): Vec3 {
  const time = Math.min(Math.max(t, 0), f.duration);
  for (const s of f.segments) if (time <= s.t1) return segmentAt(s, time);
  const last = f.segments[f.segments.length - 1] as Segment;
  return segmentAt(last, last.t1);
}

/** Horizontal unit direction from the rim centre toward where this release was heading. */
export function missDirection(g: Pick<ShotGesture, 'angle' | 'power'>): { x: number; z: number } {
  const e = releaseError(g);
  const len = Math.hypot(e.side, e.depth);
  if (len < 1e-6) return { x: 0, z: -1 }; // dead centre: the front rim
  return { x: e.side / len, z: e.depth / len };
}

/** Slightly longer flights for harder releases, so power reads in the motion. */
function shotTime(power: number): number {
  return DOOR.flightTime + (power - SHOT_TUNING.idealPower) * 0.2;
}

/** Where the raw gesture is aimed, at rim height (the dotted preview, the miss side). */
export function aimTarget(g: Pick<ShotGesture, 'angle' | 'power'>): Vec3 {
  const c = clampGesture(g);
  return {
    x: DOOR.rim.x + DOOR.aimSide * Math.tan(Math.max(-1.2, Math.min(1.2, c.angle))),
    y: DOOR.rim.y,
    z: DOOR.rim.z + DOOR.aimDepth * (c.power - SHOT_TUNING.idealPower),
  };
}

/** The dotted aim arc: the first part of the raw gesture's flight, `count` evenly timed points. */
export function aimArc(g: Pick<ShotGesture, 'angle' | 'power'>, count = 14): Vec3[] {
  const c = clampGesture(g);
  const time = shotTime(c.power);
  const s: Segment = { t0: 0, t1: time, p: DOOR.release, v: launch(DOOR.release, aimTarget(c), time) };
  const out: Vec3[] = [];
  for (let i = 1; i <= count; i++) out.push(segmentAt(s, (time * DOOR.aimShare * i) / count));
  return out;
}

/** A perfect swish, as `count` evenly timed points from the hands to the rim (the ghost arc). */
export function idealArc(count = 7): Vec3[] {
  const s: Segment = { t0: 0, t1: DOOR.flightTime, p: DOOR.release, v: launch(DOOR.release, DOOR.rim, DOOR.flightTime) };
  const out: Vec3[] = [];
  for (let i = 0; i < count; i++) out.push(segmentAt(s, (DOOR.flightTime * (i + 1)) / count));
  return out;
}

const NET_BOTTOM = DOOR.rim.y - DOOR.netDepth;
const FLOOR = DOOR.ballRadius;

/** Falls from a segment through the net to the floor; returns the made time and the end time. */
function dropThrough(s: Segment): { madeAt: number; end: number } {
  return { madeAt: timeAtHeight(s, NET_BOTTOM) as number, end: timeAtHeight(s, FLOOR) as number };
}

/**
 * The flight for a decided outcome. Makes pass through the rim centre; rim-ins touch the rim
 * first; misses clank off the rim on the side the release was heading, drop, and bounce back.
 */
export function buildFlight(g: Pick<ShotGesture, 'angle' | 'power'>, outcome: ShotOutcome): Flight {
  const c = clampGesture(g);
  const t1 = shotTime(c.power);
  const dir = missDirection(c);

  if (outcome.result === 'swish') {
    const s: Segment = { t0: 0, t1: 0, p: DOOR.release, v: launch(DOOR.release, DOOR.rim, t1) };
    const { madeAt, end } = dropThrough(s);
    s.t1 = end;
    return { result: 'swish', segments: [s], landedAt: t1, madeAt, duration: end, contact: { ...DOOR.rim } };
  }

  if (outcome.result === 'rim-in') {
    const r = DOOR.rimRadius * 0.9;
    const contact = { x: DOOR.rim.x + dir.x * r, y: DOOR.rim.y + DOOR.ballRadius * 0.7, z: DOOR.rim.z + dir.z * r };
    const a: Segment = { t0: 0, t1, p: DOOR.release, v: launch(DOOR.release, contact, t1) };
    const b: Segment = { t0: t1, t1: 0, p: contact, v: launch(contact, DOOR.rim, DOOR.hopTime) };
    const { madeAt, end } = dropThrough(b);
    b.t1 = end;
    return { result: 'rim-in', segments: [a, b], landedAt: t1, madeAt, duration: end, contact };
  }

  const r = DOOR.rimRadius + DOOR.ballRadius * 0.6;
  // Back-rim clanks stay clear of the backboard.
  const z = Math.min(DOOR.rim.z + dir.z * r, DOOR.boardZ - DOOR.ballRadius - 0.01);
  const contact = { x: DOOR.rim.x + dir.x * r, y: DOOR.rim.y + DOOR.ballRadius * 0.3, z };
  const a: Segment = { t0: 0, t1, p: DOOR.release, v: launch(DOOR.release, contact, t1) };
  // Off the rim: keep the side component, always kick back toward the shooter, pop up.
  const out: Vec3 = { x: dir.x * 1.5, y: 2.3, z: -1.9 - Math.max(0, -dir.z) * 0.6 };
  const b: Segment = { t0: t1, t1: 0, p: contact, v: out };
  b.t1 = timeAtHeight(b, FLOOR) as number;
  const floor = segmentAt(b, b.t1);
  const back: Segment = { t0: b.t1, t1: b.t1 + DOOR.returnTime, p: floor, v: launch(floor, DOOR.release, DOOR.returnTime) };
  return { result: 'miss', segments: [a, b, back], landedAt: t1, madeAt: null, duration: back.t1, contact };
}

/** Spin angle (radians) at time t: backspin, a touch faster on harder releases. */
export function spinAt(t: number, power: number): number {
  return -t * (9 + power * 6);
}
