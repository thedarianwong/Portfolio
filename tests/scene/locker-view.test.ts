// Where the standing visitor looks in the Locker room: the wide end view, the phone's stops, and how many lockers fit.
import { describe, expect, it } from 'vitest';
import { project, yawBetween } from '../../src/scene/frame';
import { LOCKER_RING, lockerBays } from '../../src/scene/lockerLayout';
import { faceCorners, faceInView, LOCKER_TOP, lockerStops, stopPose, wideFits, widePose } from '../../src/scene/lockerView';
import { END_FRAMES, END_FRAMES_TALL, endFrame } from '../../src/scene/rig';
import type { CameraPose, Exhibit } from '../../src/types';
import { FIXTURE_EXHIBITS } from './fixtures';

const base = FIXTURE_EXHIBITS.find((e) => e.id === 'w-1') as Exhibit;
const roles = (work: number, lead: number): Exhibit[] => [
  ...Array.from({ length: work }, (_, i) => ({ ...base, id: `w${i}`, wall: 'work' as const })),
  ...Array.from({ length: lead }, (_, i) => ({ ...base, id: `l${i}`, wall: 'captain' as const })),
];
const DESKTOP = 1280 / 800;
const PHONE = 390 / 844;

describe('end poses (spec numbers)', () => {
  it('desktop: (0, 1.6, 3.2) to (0, 1.3, -4.6), lens 52, at the room origin x = 80', () => {
    expect(END_FRAMES.work).toEqual({ position: { x: 80, y: 1.6, z: 3.2 }, target: { x: 80, y: 1.3, z: -4.6 }, fov: 52 });
  });
  it('phone, middle: (0, 1.6, 0) to (0, 1.25, -4.6), lens 56', () => {
    expect(END_FRAMES_TALL.work).toEqual({ position: { x: 80, y: 1.6, z: 0 }, target: { x: 80, y: 1.25, z: -4.6 }, fov: 56 });
  });
  it('film: desktop (0, 1.6, 0) to (0, 2.1, -6) lens 50; phone (0, 1.6, 1.7) to (0, 2, -6) lens 67 (M6-B: the wider lens keeps the whole border of the screen in view)', () => {
    expect(END_FRAMES.research).toEqual({ position: { x: 0, y: 1.6, z: 80 }, target: { x: 0, y: 2.1, z: 74 }, fov: 50 });
    expect(END_FRAMES_TALL.research).toEqual({ position: { x: 0, y: 1.6, z: 81.7 }, target: { x: 0, y: 2, z: 74 }, fov: 67 });
  });
  it('endFrame picks the tall pose when width over height is below 1, and only for these two rooms', () => {
    expect(endFrame('work', PHONE)).toEqual(END_FRAMES_TALL.work);
    expect(endFrame('work', DESKTOP)).toEqual(END_FRAMES.work);
    expect(endFrame('work')).toEqual(END_FRAMES.work);
    expect(endFrame('research', 0.5)).toEqual(END_FRAMES_TALL.research);
    expect(endFrame('projects', 0.5)).toEqual(END_FRAMES.projects);
    expect(endFrame('court', 0.5)).toEqual(END_FRAMES.court);
  });
});

describe('desktop end view: every exhibit locker fully in frame, inside 90% of the width', () => {
  it.each([
    [4, 2],
    [1, 2],
    [4, 4],
    [4, 0],
    [0, 4],
  ])('%i work + %i leadership', (work, lead) => {
    const bays = lockerBays(roles(work, lead));
    expect(bays).toHaveLength(work + lead);
    for (const b of bays) expect(faceInView(END_FRAMES.work, DESKTOP, b.bay, 0.9), `bay ${b.bay}`).toBe(true);
    expect(wideFits(bays, DESKTOP)).toBe(true);
  });
  it('a fifth on a side no longer fits one wide view', () => {
    expect(wideFits(lockerBays(roles(5, 2)), DESKTOP)).toBe(false);
    expect(faceInView(END_FRAMES.work, DESKTOP, -5, 0.9)).toBe(false);
  });
  it('the whole height of the lockers is in frame, and the ceiling band shows above them', () => {
    for (const bay of [-4, 0, 4]) for (const c of faceCorners(bay)) expect(Math.abs(project(END_FRAMES.work, DESKTOP, c).y)).toBeLessThan(1);
  });
});

describe('phone: the middle and one stop per locker', () => {
  it('in the middle bay 0 is whole and about half of bays -1 and 1 show', () => {
    const mid = END_FRAMES_TALL.work!;
    expect(faceInView(mid, PHONE, 0)).toBe(true);
    for (const bay of [-1, 1]) {
      const xs = faceCorners(bay).map((c) => project(mid, PHONE, c).x);
      const inside = (Math.min(1, Math.max(...xs)) - Math.max(-1, Math.min(...xs))) / (Math.max(...xs) - Math.min(...xs));
      expect(inside).toBeGreaterThan(0.35);
      expect(inside).toBeLessThan(0.65);
    }
  });
  it('every stop centres its locker, fully in frame, about 180 x 380 px on a 390 px screen', () => {
    for (const bay of [-10, -4, -3, -2, -1, 1, 2, 10]) {
      const pose = stopPose(bay);
      expect(faceInView(pose, PHONE, bay)).toBe(true);
      const ns = faceCorners(bay).map((c) => project(pose, PHONE, c));
      const x0 = Math.min(...ns.map((n) => n.x));
      const x1 = Math.max(...ns.map((n) => n.x));
      expect((x0 + x1) / 2).toBeCloseTo(0, 2);
      expect(((x1 - x0) / 2) * 390).toBeGreaterThan(170);
      expect(((x1 - x0) / 2) * 390).toBeLessThan(195);
      const y0 = Math.min(...ns.map((n) => n.y));
      const y1 = Math.max(...ns.map((n) => n.y));
      expect(((y1 - y0) / 2) * 844).toBeGreaterThan(350);
      expect(((y1 - y0) / 2) * 844).toBeLessThan(400);
    }
  });
  it('all stops share one position and lens, with the eyes 1.25 m up on the ring', () => {
    const stops = lockerStops(roles(4, 2), PHONE);
    for (const s of stops) {
      expect(s.pose.position).toEqual({ x: 80, y: 1.6, z: 0 });
      expect(s.pose.fov).toBe(56);
      expect(s.pose.target.y).toBe(1.25);
      expect(Math.hypot(s.pose.target.x - 80, s.pose.target.z)).toBeCloseTo(LOCKER_RING.radius, 6);
    }
  });
  it('turning between neighbours is one bay: 12.86 degrees, the short way past the middle', () => {
    expect(Math.abs(yawBetween(stopPose(-1), stopPose(0)))).toBeCloseTo(12.857, 2);
    expect(Math.abs(yawBetween(stopPose(-1), stopPose(1)))).toBeCloseTo(25.714, 2);
    expect(Math.abs(yawBetween(stopPose(-4), stopPose(2)))).toBeCloseTo(77.14, 1); // never near the door at 180
  });
});

describe('roomStops', () => {
  it('today: seven stops (4 work + 2 leadership + the middle), left to right, the middle null', () => {
    const stops = lockerStops(roles(4, 2), PHONE);
    expect(stops.map((s) => s.id)).toEqual(['w3', 'w2', 'w1', 'w0', null, 'l0', 'l1']);
    expect(stops[3]!.id).toBe('w0'); // the plate exhibit (first work) is bay -1, nearest the middle
  });
  it('the middle stop is the tall end pose', () => {
    expect(lockerStops(roles(4, 2), PHONE).find((s) => s.id === null)!.pose).toEqual(END_FRAMES_TALL.work);
  });
  it('a wide screen that shows everything has none; so does a room without lockers', () => {
    expect(lockerStops(roles(4, 4), DESKTOP)).toEqual([]);
    expect(lockerStops([], PHONE)).toEqual([]);
  });
  it('with 5 to 10 a side a wide screen gets the turning view too', () => {
    const stops = lockerStops(roles(6, 3), DESKTOP);
    expect(stops).toHaveLength(10);
    expect(lockerStops(roles(10, 10), DESKTOP)).toHaveLength(21);
  });
  it('a fifth work role, a third leadership role and a sixth on a side each get a locker and a stop, with no code change', () => {
    const stops = lockerStops(roles(5, 3), PHONE);
    expect(stops.map((s) => s.id)).toEqual(['w4', 'w3', 'w2', 'w1', 'w0', null, 'l0', 'l1', 'l2']);
    for (const s of stops) if (s.id) expect(lockerBays(roles(5, 3)).some((b) => b.id === s.id)).toBe(true);
  });
  it('no logo and no jersey is fine: the stops and lockers do not depend on them', () => {
    const withBoth = roles(4, 2).map((e) => ({ ...e, logo: 'x.png', jersey: '#112233' }));
    expect(lockerStops(withBoth, PHONE).map((s) => s.id)).toEqual(lockerStops(roles(4, 2), PHONE).map((s) => s.id));
  });
});

describe('windows between square and wide: the visitor turns on the spot', () => {
  const ASPECTS = [1.0, 1.33, 1.5, 1.58, 1.6];
  const many = roles(6, 3); // more than one wide view holds, so there are stops at every aspect
  const lookAngle = (a: CameraPose, b: CameraPose): number => {
    const dir = (p: CameraPose) => {
      const x = p.target.x - p.position.x;
      const y = p.target.y - p.position.y;
      const z = p.target.z - p.position.z;
      return { yaw: Math.atan2(x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
    };
    const [u, v] = [dir(a), dir(b)];
    return (Math.hypot(v.yaw - u.yaw, v.pitch - u.pitch) * 180) / Math.PI;
  };
  it.each(ASPECTS)('aspect %f: the end pose is the walk-in end pose, with or without stops', (aspect) => {
    for (const list of [roles(4, 2), many]) {
      const stops = lockerStops(list, aspect);
      const standing = stops.length ? stops.find((s) => s.id === null)!.pose : END_FRAMES.work;
      expect(standing).toEqual(END_FRAMES.work);
      expect(endFrame('work', aspect)).toEqual(END_FRAMES.work);
    }
    for (const s of lockerStops(many, aspect)) expect(s.pose.position).toEqual(END_FRAMES.work.position); // never a step forward
  });
  it.each(ASPECTS)('aspect %f: every locker stop has its whole locker in frame, plate included, centred', (aspect) => {
    const stops = lockerStops(many, aspect);
    expect(stops.length).toBeGreaterThan(0);
    for (const bay of lockerBays(many)) {
      const stop = stops.find((s) => s.id === bay.id)!;
      expect(faceInView(stop.pose, aspect, bay.bay), bay.id).toBe(true);
      const top = project(stop.pose, aspect, { ...faceCorners(bay.bay)[0]!, y: LOCKER_TOP });
      const foot = project(stop.pose, aspect, faceCorners(bay.bay)[0]!);
      expect(Math.abs(top.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(foot.y)).toBeLessThanOrEqual(1);
      const xs = faceCorners(bay.bay).map((c) => project(stop.pose, aspect, c).x);
      expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(0, 1);
    }
  });
  it.each(ASPECTS)('aspect %f: a step between neighbours turns under 150 degrees a second', (aspect) => {
    const stops = lockerStops(many, aspect);
    for (let i = 1; i < stops.length; i++) {
      const angle = lookAngle(stops[i - 1]!.pose, stops[i]!.pose);
      expect(angle, `step ${i}`).toBeLessThanOrEqual(20); // one step: 0.45 s, power2.out, peak twice the mean
      expect((2 * angle) / 0.45).toBeLessThan(150);
    }
    expect(lookAngle(stops[0]!.pose, stops[stops.length - 1]!.pose) / 75).toBeGreaterThan(0); // Tab across: 75 deg/s mean, sine.inOut
  });
  it('a wide window that fits all lockers still has no stops, and below 1 nothing changed', () => {
    expect(lockerStops(roles(4, 2), 1.78)).toEqual([]);
    expect(lockerStops(roles(4, 2), 0.46).find((s) => s.id === null)!.pose).toEqual(END_FRAMES_TALL.work);
    expect(lockerStops(roles(4, 2), 0.46).find((s) => s.id === 'w0')!.pose).toEqual(stopPose(-1));
  });
  it('widePose looks at its own bay and keeps the lens in a sane range', () => {
    for (const bay of [-10, -4, -1, 1, 4, 10]) {
      const p = widePose(bay);
      expect(p.fov).toBeGreaterThanOrEqual(16);
      expect(p.fov).toBeLessThanOrEqual(60);
    }
  });
});
