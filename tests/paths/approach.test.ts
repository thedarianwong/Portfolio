// The shared walk-in pattern (src/paths/_template.ts). The Walk of Fame on it is exactly what Darian
// approved, and the way over the court works for all four tunnels: with the timings the rooms play, and
// with faster and slower ones as proof of the range.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildBack, buildWalkIn, type ApproachTiming, type WalkIn } from '../../src/paths/_template';
import { COURT_POSE, PLACE_POSES } from '../../src/paths/poses';
import { buildProjects } from '../../src/paths/projects';
import { poseOf, type PathState, type SwapTimeline } from '../../src/paths/track';
import { WALK_TUNING } from '../../src/paths/tuning';
import { PLACE_ORIGIN } from '../../src/scene/layout';
import { hit, openTo, type Tunnel } from './solids';
import { distance, rig, viewAngleDeg } from './support';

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

const now = (w: SwapTimeline, t: number): PathState => w.sample(t, t < w.swapAt ? 'before' : 'after');

describe('the Walk of Fame is the one Darian approved: every pose and light level as recorded', () => {
  it.each([
    ['desktop', buildProjects(false), RECORDED.walk.wide],
    ['phone', buildProjects(false, true), RECORDED.walk.tall],
    ['desktop, reduced motion', buildProjects(true), RECORDED.walk.reducedWide],
    ['phone, reduced motion', buildProjects(true, true), RECORDED.walk.reducedTall],
    ['back', buildBack(false, 'projects'), RECORDED.back.full],
    ['back, reduced motion', buildBack(true, 'projects'), RECORDED.back.reduced],
  ])('%s', (_name, w, was) => {
    expect({ swapAt: w.swapAt, blackUntil: w.blackUntil, labels: w.tl.labels }).toEqual({ swapAt: was.swapAt, blackUntil: was.blackUntil, labels: was.labels });
    const end = was.labels.end as number;
    const next = Object.fromEntries(Object.keys(was.channels).map((c) => [c, 0]));
    const value: Record<string, number> = {};
    expect(Object.keys(was.channels)).toHaveLength(26);
    for (let i = 0; i <= Math.round(end / RECORDED.step); i++) {
      const t = Math.min(end, i * RECORDED.step);
      const s = now(w, t);
      for (const [c, list] of Object.entries(was.channels)) {
        const n = next[c] as number;
        if (list[n] === i) {
          value[c] = list[n + 1] as number;
          next[c] = n + 2;
        }
        const off = Math.abs(s[c as keyof PathState] - (value[c] as number));
        if (off > 1e-6) expect.fail(`${c} at ${t.toFixed(2)} s is ${s[c as keyof PathState]}, was ${value[c]}`);
      }
    }
  });
});

const P = WALK_TUNING.projects;
const APPROVED: ApproachTiming = P;
/** The same moves with other lengths; the turn's ease changes where the head has further to go. */
const timed = (turn: number, pull: number, ease: string = P.turn.ease, driftAt = 0.1): ApproachTiming => ({
  turn: { ...P.turn, duration: turn, ease, driftAt, strips: { ...P.turn.strips, duration: Math.min(0.8, turn + pull - P.tunnel.lead) } },
  pull: { ...P.pull, duration: pull },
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

const HEADING = { projects: -90, work: 90, press: 0, research: 180 } as const;
/** Seconds from the court to the room's first light. The fastest ones keep the flight at 15 m/s or less. */
const CASES: ReadonlyArray<readonly [Tunnel, string, ApproachTiming, number]> = [
  ['projects', 'as approved', APPROVED, 4.2],
  ['work', 'as approved', APPROVED, 4.2],
  ['press', 'as approved', APPROVED, 4.2],
  ['research', 'unhurried', timed(2.2, 1.3, 'sine.inOut'), 4.2],
  ['work', 'as played', WALK_TUNING.work, 3.5],
  ['research', 'as played', WALK_TUNING.research, 3.4],
  ['projects', 'fastest', timed(1.1, 1.7), 3.5],
  ['work', 'fastest', timed(1.1, 1.7), 3.5],
  ['press', 'fastest', timed(0.6, 1.7), 3.0],
  ['research', 'fastest', timed(1.5, 0.6, 'sine.inOut'), 2.8],
];

describe.each(CASES)('the way to %s, %s', (room, _name, timing, hitAt) => {
  const walk = bare(room, timing);
  const w = walk.build(false);
  const solids = openTo(room);
  const steps = Math.floor(w.swapAt * 200);

  it(`takes ${hitAt} s to the room's first light and goes from the court to the room`, () => {
    expect(walk.beats.hit).toBeCloseTo(hitAt, 9);
    expect([w.from, w.to]).toEqual(['court', room]);
    expect(poseOf(w.sample(0, 'before'))).toEqual(COURT_POSE);
    expect(poseOf(w.sample(walk.beats.end as number, 'after'))).toEqual(PLACE_POSES[room]);
  });

  it('stays 0.3 m clear of everything, at eye height', () => {
    for (let i = 0; i <= steps; i++) {
      const { x, y, z } = poseOf(w.sample(i / 200, 'before')).position;
      expect(hit({ x, y, z }, solids), `${(i / 200).toFixed(2)} s (${x.toFixed(2)}, ${z.toFixed(2)})`).toBeNull();
      expect(y).toBe(1.6);
    }
  });

  it('turns the head under 150 deg/s, only speeds up, and never passes 15 m/s', () => {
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

  it('is inside the mouth on the tunnel beat, looking straight down the corridor', () => {
    const { position: p, target: t } = poseOf(w.sample(walk.beats.tunnel as number, 'before'));
    expect(distance({ ...COURT_POSE, position: p }, { ...COURT_POSE, position: mouthOf(room, 0.1) })).toBeLessThan(0.01);
    const yaw = (Math.atan2(t.x - p.x, -(t.z - p.z)) * 180) / Math.PI;
    expect(Math.abs(((yaw - HEADING[room] + 540) % 360) - 180)).toBeLessThan(0.5);
  });

  it('is fully black from hold through the swap to the first light, with only its own portal lit before', () => {
    const lights = (s: PathState): number[] => Object.entries(s).filter(([k]) => !/^(p|t)[xyz]$|^fov$|^door/.test(k)).map(([, v]) => v as number);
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

/** Floor point `inside` metres into a tunnel, at eye height. */
function mouthOf(room: Tunnel, inside: number): { x: number; y: number; z: number } {
  return {
    projects: { x: -16.5 - inside, y: 1.6, z: -6 },
    work: { x: 16.5 + inside, y: 1.6, z: -6 },
    press: { x: 0, y: 1.6, z: -9.5 - inside },
    research: { x: 0, y: 1.6, z: 9.5 + inside },
  }[room];
}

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

  it('three rooms have a walk-in; the press room not yet', async () => {
    const { paths } = await rig();
    expect(paths.labels('projects')).toHaveLength(8);
    expect(paths.labels('work')).toHaveLength(8);
    expect(paths.labels('research')).toHaveLength(10);
    expect(paths.labels('press')).toEqual(['end']);
  });
});
