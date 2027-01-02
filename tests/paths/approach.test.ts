// The shared walk-in pattern (src/paths/_template.ts). Each room's own part is exactly what Darian approved
// (two recordings), and the way over the round court works for all four tunnels from every facing: with the
// timings the rooms play, and with faster and slower ones as proof of the range.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildBack, buildWalkIn, type ApproachTiming, type Start, type WalkIn } from '../../src/paths/_template';
import { COURT_POSE, COURT_STOPS, headingTo, PLACE_POSES, TALL_POSES } from '../../src/paths/poses';
import { createDirector } from '../../src/paths/director';
import { buildProjects } from '../../src/paths/projects';
import { buildResearch } from '../../src/paths/research';
import { LIT, makeState, poseOf, type PathState, type SwapTimeline } from '../../src/paths/track';
import { WALK_ROUTES, WALK_TUNING } from '../../src/paths/tuning';
import { buildWork } from '../../src/paths/work';
import { PLACE_ORIGIN } from '../../src/scene/layout';
import type { CameraPose, RoomStop } from '../../src/types';
import { hit, inTunnel, openTo, TUNNELS, type Tunnel } from './solids';
import { distance, fakeClock, flush, inFrame, rig, viewAngleDeg, type Rig } from './support';

interface Recorded {
  swapAt: number;
  blackUntil: number;
  labels: Record<string, number>;
  /** Per channel: sample index, value, ... only where the value changes. */
  channels: Record<string, number[]>;
}
const RECORDED = JSON.parse(readFileSync(join(__dirname, 'walk-of-fame.recorded.json'), 'utf8')) as {
  step: number;
  walk: Record<'wide' | 'tall' | 'reducedWide' | 'reducedTall', Recorded>;
  back: Record<'full' | 'reduced', Recorded>;
};

/** The Locker and Film rooms, recorded before the round court (M5-C), moves included. */
const ROOMS = JSON.parse(readFileSync(join(__dirname, 'rooms.recorded.json'), 'utf8')) as Record<
  'work' | 'research',
  { walk: Record<'wide' | 'tall' | 'reducedWide' | 'reducedTall', Recorded>; back: Record<'full' | 'reduced' | 'fullTall' | 'reducedTall', Recorded> }
> & { step: number };

/** The room's own part, pose by pose and level by level: a walk-in from its swap to `end`, a way back up to its swap. */
function expectRecorded(w: SwapTimeline, was: Recorded, step: number, channels: number, lens: (was: number, t: number) => number = (v) => v): void {
  expect({ swapAt: w.swapAt, blackUntil: w.blackUntil, labels: w.tl.labels }).toEqual({ swapAt: was.swapAt, blackUntil: was.blackUntil, labels: was.labels });
  const side = w.to === 'court' ? 'before' : 'after';
  const end = was.labels.end as number;
  const next = Object.fromEntries(Object.keys(was.channels).map((c) => [c, 0]));
  const value: Record<string, number> = {};
  expect(Object.keys(was.channels)).toHaveLength(channels);
  let compared = 0;
  for (let i = 0; i <= Math.round(end / step); i++) {
    const t = Math.min(end, i * step);
    const own = side === 'before' ? t < w.swapAt : t >= w.swapAt;
    const s = own ? w.sample(t, side) : null;
    for (const [c, list] of Object.entries(was.channels)) {
      const n = next[c] as number;
      if (list[n] === i) {
        value[c] = list[n + 1] as number;
        next[c] = n + 2;
      }
      if (s === null) continue;
      compared++;
      const off = Math.abs(s[c as keyof PathState] - (c === 'fov' ? lens(value[c] as number, t) : (value[c] as number)));
      // The stretched lens stretches the recording's rounding too.
      if (off > (c === 'fov' ? 2e-6 : 1e-6)) expect.fail(`${c} at ${t.toFixed(2)} s is ${s[c as keyof PathState]}, was ${value[c]}`);
    }
  }
  expect(compared).toBeGreaterThanOrEqual(channels * (side === 'before' ? 7 : 20));
}

const facingStop = (id: string | null): Start => ({ pose: (COURT_STOPS.find((stop) => stop.id === id) as RoomStop).pose });

describe('the Walk of Fame is the one Darian approved: every pose and light level of its own part as recorded', () => {
  it.each([
    ['desktop', buildProjects(false), RECORDED.walk.wide],
    ['desktop, from the opposite tunnel', buildProjects(false, false, facingStop('research')), RECORDED.walk.wide],
    ['phone', buildProjects(false, true), RECORDED.walk.tall],
    ['desktop, reduced motion', buildProjects(true), RECORDED.walk.reducedWide],
    ['phone, reduced motion', buildProjects(true, true), RECORDED.walk.reducedTall],
    ['back', buildBack(false, 'projects'), RECORDED.back.full],
    ['back, reduced motion', buildBack(true, 'projects'), RECORDED.back.reduced],
  ])('%s', (_name, w, was) => expectRecorded(w, was, RECORDED.step, 26));
});

/**
 * M6-B (Darian approved 2027-01-01): on a phone the Film room stands at 67 degrees, was 62, so the screen's whole frame
 * shows. The recording stays; from the reveal (from the layup's 53 degrees) and on the way back its lens is stretched to the new end.
 */
const filmLens = (from: number) => (was: number, t: number): number => (t < from ? was : 53 + ((was - 53) * (67 - 53)) / (62 - 53));

describe.each([['work', buildWork, 'projects'], ['research', buildResearch, 'press']] as const)('%s is the one Darian approved, moves included', (room, build, elsewhere) => {
  const { walk, back } = ROOMS[room];
  const tall = makeState(TALL_POSES[room] as CameraPose, LIT);
  it.each([
    ['desktop', build(false), walk.wide],
    ['desktop, from another tunnel', build(false, false, facingStop(elsewhere)), walk.wide],
    ['phone', build(false, true), walk.tall],
    ['desktop, reduced motion', build(true), walk.reducedWide],
    ['phone, reduced motion', build(true, true), walk.reducedTall],
    ['back', buildBack(false, room), back.full],
    ['back, reduced motion', buildBack(true, room), back.reduced],
    ['back on a phone, facing its tunnel', buildBack(false, room, tall, facingStop(room).pose), back.fullTall],
    ['back on a phone, reduced motion', buildBack(true, room, tall, facingStop(room).pose), back.reducedTall],
  ])('%s', (name, w, was) => {
    const widened = room === 'research' && name.includes('phone');
    expectRecorded(w, was, ROOMS.step, 29, widened ? filmLens(w.to === 'court' ? 0 : name.includes('reduced') ? was.swapAt : (was.labels.reveal as number)) : undefined);
  });
});

const P = WALK_TUNING.projects;
const APPROVED: ApproachTiming = P;
/** The same moves with other lengths, on the Locker and Film rooms' curve; the turn's ease changes where the head has further to go. */
const timed = (turn: number, pull: number, ease: string = P.turn.ease, driftAt = 0.1): ApproachTiming => ({
  turn: { ...P.turn, duration: turn, ease, driftAt, strips: { ...P.turn.strips, duration: Math.min(0.8, turn + pull - P.tunnel.lead) } },
  pull: { ...P.pull, duration: pull, ease: WALK_TUNING.work.pull.ease },
  tunnel: P.tunnel,
  hold: P.hold,
});

/** A bare room, enough to run the pattern: one beat of light, straight to its standing pose. */
function bare(room: Tunnel, timing: ApproachTiming): WalkIn {
  const o = PLACE_ORIGIN[room];
  const { position, target, fov } = PLACE_POSES[room];
  const local = (v: typeof position): typeof position => ({ x: v.x - o.x, y: v.y, z: v.z - o.z });
  const shot = { ease: 'power2.out', lookHeight: target.y, look: { beat: 'hit', at: 0, duration: 1, ease: 'sine.inOut' } };
  return buildWalkIn({
    room,
    timing: { ...timing, beats: [['hit', 1.5]] },
    shots: { wide: shot, tall: shot },
    cues: (['room:key', 'room:fill', 'room:rise', 'room:drape', 'room:spot:1', 'room:spot:2', 'room:spot:3'] as const).map((light) => ({ light, beat: 'hit', at: 0, duration: 1, ease: 'sine.out' })),
    fromZ: local(position).z + 3,
    settle: { beat: 'hit', at: 1.3 },
    end: { position: local(position), target: local(target), lens: fov },
    reduced: { beats: { turn: 0, pull: 0.2, tunnel: 0.4, hold: 0.6, hit: 0.8, end: 2 }, swapAt: 0.7, out: { duration: 0.55, ease: 'sine.inOut' }, cues: [], still: [] },
  });
}

/** Seconds from the court to the room's first light. The fastest ones keep the flight at 15 m/s or less. */
const CASES: ReadonlyArray<readonly [Tunnel, string, ApproachTiming, number]> = [
  ['projects', 'as approved', APPROVED, 4.2],
  ['work', 'as approved', APPROVED, 4.2],
  ['press', 'as approved', APPROVED, 4.2],
  ['research', 'unhurried', timed(2.2, 1.3, 'sine.inOut'), 4.2],
  ['work', 'as played', WALK_TUNING.work, 3.5],
  ['research', 'as played', WALK_TUNING.research, 3.4],
  ['press', 'as played', WALK_TUNING.press, 3.5],
  ['projects', 'fastest', timed(1.1, 1.7), 3.5],
  ['work', 'fastest', timed(1.1, 1.7), 3.5],
  ['press', 'fastest', timed(0.6, 1.8), 3.1],
  ['research', 'fastest', timed(1.5, 0.9, 'sine.inOut'), 3.1],
];

/** From the hoop, and from every other stop. */
const FACINGS = COURT_STOPS.map((stop) => [stop.id ?? 'the hoop', stop.pose] as const);

describe.each(CASES)('the way to %s, %s', (room, _name, timing, hitAt) => {
  const walk = bare(room, timing);
  const w = walk.build(false);
  const from = FACINGS.map(([name, pose]) => [name, pose, walk.build(false, false, { pose })] as const);
  const solids = openTo(room);
  const steps = Math.floor(w.swapAt * 200);

  it(`takes ${hitAt} s to the room's first light and goes from the court to the room`, () => {
    expect(walk.beats.hit).toBeCloseTo(hitAt, 9);
    expect([w.from, w.to]).toEqual(['court', room]);
    expect(poseOf(w.sample(0, 'before'))).toEqual(COURT_POSE);
    expect(poseOf(w.sample(walk.beats.end as number, 'after'))).toEqual(PLACE_POSES[room]);
  });

  it.each(from)('from %s: starts on that view, stays 0.3 m clear of everything, at eye height', (_from, pose, w) => {
    expect(poseOf(w.sample(0, 'before'))).toEqual(pose);
    for (let i = 0; i <= steps; i++) {
      const { x, y, z } = poseOf(w.sample(i / 200, 'before')).position;
      expect(hit({ x, y, z }, solids), `${(i / 200).toFixed(2)} s (${x.toFixed(2)}, ${z.toFixed(2)})`).toBeNull();
      expect(y).toBe(1.6);
    }
  });

  it.each(from)('from %s: turns the head under 150 deg/s, only speeds up, and never passes 15 m/s', (_from, _pose, w) => {
    let before = 0;
    for (let i = 0; i < steps; i++) {
      const [a, b] = [poseOf(w.sample(i / 200, 'before')), poseOf(w.sample((i + 1) / 200, 'before'))];
      expect(viewAngleDeg(a, b) * 200, `${(i / 200).toFixed(2)} s`).toBeLessThan(150);
      const speed = distance(a, b) * 200;
      expect(speed, `${(i / 200).toFixed(2)} s`).toBeGreaterThan(before - 0.02);
      expect(speed).toBeLessThanOrEqual(15);
      before = speed;
    }
  });

  it.each(from)('from %s: is inside the mouth on the tunnel beat, looking straight down the corridor', (_from, _pose, w) => {
    const pose = poseOf(w.sample(walk.beats.tunnel as number, 'before'));
    expect(distance(pose, { ...pose, position: inTunnel(room, 0, 1.6, 0.1) })).toBeLessThan(0.01);
    expect(offLine(room, pose)).toBeLessThan(0.5);
    // And it was already there 0.7 s before the mouth: the eyes lead the feet.
    if (timing === WALK_TUNING[room as 'work']) expect(offLine(room, poseOf(w.sample((walk.beats.tunnel as number) - 0.69, 'before')))).toBeLessThan(0.5);
  });

  it('is fully black from hold through the swap to the first light, with only its own portal lit before', () => {
    // The jerseys and the shot keep their own levels (M5-B): the jerseys go dark with `rafters`, and a walk-in never touches them.
    const lights = (s: PathState): number[] => Object.entries(s).filter(([k]) => !/^(p|t)[xyz]$|^fov$|^door|^retire|^shoot/.test(k)).map(([, v]) => v as number);
    for (let t = walk.beats.hold as number; t <= w.swapAt; t += 0.01) expect(Math.max(...lights(w.sample(t, 'before')))).toBe(0);
    const room0 = w.sample(w.swapAt, 'after');
    expect([room0.roomKey, room0.roomFill, room0.roomRise, room0.roomDrape, room0.roomSpot1, room0.roomSpot2, room0.roomSpot3]).toEqual(Array(7).fill(0));
    const s = w.sample((walk.beats.tunnel as number) - 0.01, 'before');
    const signs = { projects: s.signProjects, work: s.signWork, press: s.signPress, research: s.signResearch };
    for (const [r, level] of Object.entries(signs)) {
      if (r === room) expect(level).toBe(1);
      else expect(level).toBeLessThan(0.02);
    }
  });
});

/** Degrees between where the eyes go and the way down a tunnel, on the floor plan. */
function offLine(room: Tunnel, { position: p, target: t }: CameraPose): number {
  const yaw = (Math.atan2(t.x - p.x, p.z - t.z) * 180) / Math.PI;
  return Math.abs(((yaw - headingTo(room) + 900) % 360) - 180);
}

const facing = (id: string | null): CameraPose => facingStop(id).pose;
/** Degrees round from the front hoop, + right. */
const yawOf = ({ position: p, target: t }: CameraPose): number => (Math.atan2(t.x - p.x, p.z - t.z) * 180) / Math.PI;

describe('from any facing', () => {
  it('each tunnel lies on the straight line from the standing spot', () => {
    for (const room of TUNNELS) {
      const { mouth } = WALK_ROUTES[room];
      expect(offLine(room, { ...COURT_POSE, target: { x: mouth.x, y: 1.6, z: mouth.z } }), room).toBeLessThan(0.01);
    }
  });

  it('the visitor who faces the tunnel keeps it in the middle of the frame, on a phone too', () => {
    for (const [room, build] of [['projects', buildProjects], ['work', buildWork], ['research', buildResearch]] as const) {
      const w = build(false, true, { pose: facing(room) });
      for (let t = 0; t < (w.tl.labels.tunnel as number) - 0.3; t += 0.05) {
        const pose = poseOf(w.sample(t, 'before'));
        expect(offLine(room, pose), `${room} ${t.toFixed(2)} s`).toBeLessThan(0.5);
        expect(inFrame(pose, 390 / 844, [inTunnel(room, 0, 1.6, 0)])).toBe(true);
      }
    }
  });

  it('is on foot, not a zoom: a sway of 1 to 2 cm, gone at the mouth', () => {
    const w = buildWork(false, false, { pose: facing('work') });
    const side = (t: number): number => {
      const { x, z } = poseOf(w.sample(t, 'before')).position;
      const h = (headingTo('work') * Math.PI) / 180;
      return x * Math.cos(h) + (z - 2) * Math.sin(h);
    };
    const all = Array.from({ length: 280 }, (_, i) => side(i / 100));
    expect(Math.max(...all)).toBeGreaterThan(0.01);
    expect(Math.min(...all)).toBeLessThan(-0.01);
    expect(Math.max(...all.map(Math.abs))).toBeLessThan(0.02);
    expect(Math.abs(side(2.8))).toBeLessThan(1e-9);
  });

  it.each(TUNNELS)('%s, already faced: the feet are moving within 0.3 s of the tap, and set off smoothly', (room) => {
    const w = bare(room, WALK_TUNING[room]).build(false, false, { pose: facing(room) });
    // The frames as played: the timeline through the camera's smoothing.
    const fps = 120;
    const clock = fakeClock();
    const director = createDirector({ frontDoor: null, doorLayer: null, clock });
    let t = 0;
    const show = (): void => director.setDesired(w.sample(t, 'before'));
    show();
    director.snapAndApply();
    director.run((dt) => {
      t += dt;
      show();
    });
    let last = director.actual();
    const speeds = [0];
    for (let i = 0; i < fps; i++) {
      clock.frame(1 / fps);
      const next = director.actual();
      speeds.push(distance(last, next) * fps);
      last = next;
    }
    expect(speeds.findIndex((v) => v >= 0.3) / fps).toBeLessThanOrEqual(0.3);
    // Up from a stand, frame by frame: never harder than the Locker walk-in Darian approved (7.6 m/s2).
    for (let i = 1; i < speeds.length; i++) expect(((speeds[i] as number) - (speeds[i - 1] as number)) * fps, `frame ${i}`).toBeLessThan(7.6);
  });

  it('goes the short way round: from the opposite tunnel past the front hoop, between the back pair behind the visitor', () => {
    const pass = (room: 'projects' | 'work' | 'research', from: string): number[] => {
      const build = { projects: buildProjects, work: buildWork, research: buildResearch }[room];
      const w = build(false, false, { pose: facing(from) });
      return Array.from({ length: 40 }, (_, i) => yawOf(poseOf(w.sample(i * 0.05, 'before'))));
    };
    for (const [room, from] of [['research', 'projects'], ['projects', 'research'], ['work', 'press']] as const) expect(Math.min(...pass(room, from).map(Math.abs)), `${from} to ${room}`).toBeLessThan(8);
    for (const yaw of pass('projects', 'press')) expect(yaw).toBeLessThan(-25);
    for (const yaw of pass('research', 'press')) expect(Math.abs(yaw)).toBeGreaterThan(148);
  });

  it('a visitor a step off the standing spot starts where they are and is on the line at the mouth', () => {
    const pose = { ...COURT_POSE, position: { x: 0.5, y: 1.6, z: 2.4 } };
    const w = buildWork(false, false, { pose });
    expect(poseOf(w.sample(0, 'before'))).toEqual(pose);
    expect(distance(poseOf(w.sample(2.8, 'before')), { ...pose, position: inTunnel('work', 0, 1.6, 0.1) })).toBeLessThan(0.01);
  });
});

describe('a walk-in picked during a turn', () => {
  const FPS = 120;
  const at = (k: number): CameraPose => (COURT_STOPS[((k % 5) + 5) % 5] as RoomStop).pose;
  /** Turns `way` by `presses` stops from stop `a`, then walks in after `ms`. Frames from two before the hand-over. */
  async function handOver(a: number, way: 1 | -1, presses: number, ms: number, room: Tunnel): Promise<{ r: Rig; poses: CameraPose[]; settled: boolean }> {
    const r = await rig();
    let settled = false;
    for (let p = 1; p <= presses; p++) {
      void r.paths.turnTo(at(a + way * p), at(a + way * (p - 1)), way).then(() => (settled = true));
      if (p < presses) r.clock.run(0.1, FPS);
    }
    r.clock.run(ms / 1000, FPS);
    const first = Math.max(0, r.scene.poses.length - 2);
    // The caller's idea of the view is the stop; the live one wins.
    void r.paths.play(room, at(a + way * presses));
    await flush();
    r.clock.run(3.05, FPS);
    return { r, poses: r.scene.poses.slice(first), settled };
  }

  it('starts on the frame on screen, keeps the speed of the head, and ends the turn', async () => {
    const { r, poses, settled } = await handOver(2, 1, 1, 300, 'work');
    expect(settled).toBe(true);
    const [before, last, first, second] = poses as [CameraPose, CameraPose, CameraPose, CameraPose];
    expect(first).toEqual(last);
    const speed = (viewAngleDeg(before, last) * FPS);
    expect(speed).toBeGreaterThan(60);
    expect(Math.abs(viewAngleDeg(first, second) * FPS - speed)).toBeLessThan(12);
    expect(r.beats[0]).toEqual({ id: 'work', label: 'turn', skipped: false });
    r.paths.seek('reveal', 'end');
  });

  // One case per room: 100 walk-ins each, too many for a single test on a busy machine.
  for (const room of TUNNELS) {
    it(`${room}, from anywhere in any turn: under 150 deg/s and 15 m/s, clear of everything`, async () => {
      const solids = openTo(room);
      for (const a of [0, 1, 2, 3, 4]) for (const way of [1, -1] as const) for (const presses of [1, 3]) for (const ms of [60, 240, 420, 700, 1280]) {
        const { r, poses } = await handOver(a, way, presses, ms, room);
        const name = `stop ${a}, ${presses} x ${way}, ${ms} ms`;
        for (let i = 1; i < poses.length; i++) {
          const [p, q] = [poses[i - 1] as CameraPose, poses[i] as CameraPose];
          if (viewAngleDeg(p, q) * FPS >= 150 || distance(p, q) * FPS > 15 || hit(q.position, solids) !== null) expect.fail(`${name}: frame ${i}, ${(viewAngleDeg(p, q) * FPS).toFixed(0)} deg/s`);
        }
        r.paths.seek('reveal', 'end');
      }
    }, 20_000);
  }

  it('reduced motion holds the view the visitor had', async () => {
    const r = await rig({ reducedMotion: true });
    await r.paths.turnTo(facing('work'), COURT_POSE, 1);
    void r.paths.play('research', facing('work'));
    await flush();
    r.clock.run(0.8, FPS);
    for (const pose of r.scene.poses) expect(pose).toEqual(facing('work'));
    r.paths.seek('reveal', 'end');
  });
});

describe('back lands on the stop facing the tunnel', () => {
  it.each(['projects', 'work', 'press', 'research'] as const)('%s: a step short towards it, then exactly on the stop, clear of everything', (room) => {
    const to = facing(room);
    const w = buildBack(false, room, undefined, to);
    const first = poseOf(w.sample(w.swapAt, 'after'));
    expect(distance(first, to)).toBeCloseTo(WALK_TUNING.every.back.arrive.distance, 6);
    expect(offLine(room, { ...to, target: first.position })).toBeLessThan(0.01);
    expect(viewAngleDeg(first, to)).toBeLessThan(0.01);
    for (let t = w.swapAt; t <= 0.9; t += 0.01) expect(hit(poseOf(w.sample(t, 'after')).position)).toBeNull();
    expect(poseOf(w.sample(0.9, 'after'))).toEqual(to);
  });

  it.each([false, true])('played, from a walk-in cut short and from a room (reducedMotion=%s)', async (reducedMotion) => {
    const r = await rig({ reducedMotion });
    void r.paths.play('work', facing('work'));
    await flush();
    r.clock.run(0.5, 60);
    const back = r.paths.back('work', undefined, facing('work'));
    await flush();
    r.clock.run(0.5, 60);
    await flush();
    r.clock.run(0.6, 60);
    await back;
    expect(r.scene.last()).toEqual(facing('work'));
    void r.paths.back('press', undefined, facing('press'));
    await flush();
    r.clock.run(0.5, 60);
    await flush();
    r.clock.run(0.6, 60);
    expect(r.scene.last()).toEqual(facing('press'));
    expect(r.clock.listeners()).toBe(0);
  });
});

describe('the pattern', () => {
  it('reduced motion holds still on both sides of the black, in every room', () => {
    for (const room of ['projects', 'work', 'press', 'research'] as const) {
      const w = bare(room, APPROVED).build(true);
      for (let t = 0; t < w.swapAt; t += 0.05) expect(poseOf(w.sample(t, 'before'))).toEqual(COURT_POSE);
      for (let t = w.swapAt; t <= 2; t += 0.05) expect(poseOf(w.sample(t, 'after'))).toEqual(PLACE_POSES[room]);
    }
  });

  it('back works from every room: dims from its standing pose, lands on the lit court', () => {
    for (const room of ['projects', 'work', 'press', 'research'] as const) {
      const w = buildBack(false, room);
      expect(poseOf(w.sample(0, 'before'))).toEqual(PLACE_POSES[room]);
      expect(poseOf(w.sample(0.9, 'after'))).toEqual(COURT_POSE);
      expect(w.sample(0.9, 'after').house1).toBe(1);
    }
  });

  it('a cue on a beat the room does not have is an error, not a silent miss', () => {
    const spec = bare('work', APPROVED);
    expect(spec.beats.crown).toBeUndefined();
    expect(() =>
      buildWalkIn({
        room: 'work',
        timing: { ...APPROVED, beats: [['hit', 1]] },
        shots: { wide: { ease: 'power2.out', lookHeight: 2, look: { beat: 'glide', at: 0, duration: 1, ease: 'sine.out' } }, tall: { ease: 'power2.out', lookHeight: 2, look: { beat: 'glide', at: 0, duration: 1, ease: 'sine.out' } } },
        cues: [],
        fromZ: 8,
        settle: { beat: 'hit', at: 0.8 },
        end: { position: { x: 0, y: 1.6, z: 5 }, target: { x: 0, y: 1.6, z: 0 }, lens: 60 },
        reduced: { beats: { end: 1 }, swapAt: 0.5, out: { duration: 0.4, ease: 'sine.inOut' }, cues: [], still: [] },
      }).build(false),
    ).toThrow(/no beat "glide"/);
  });
});
