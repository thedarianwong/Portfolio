// The Locker room and Film room walk-ins (docs/specs/m5-a-locker-film.md): beats, one hidden swap, moves
// that stay finished, the camera's turning and framing at both sizes, skip, back and reduced motion.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildWalkIn, type CameraKey } from '../../src/paths/_template';
import { COURT_POSE } from '../../src/paths/poses';
import { buildResearch, RESEARCH_BEATS } from '../../src/paths/research';
import { poseOf, type PathState, type SwapTimeline } from '../../src/paths/track';
import { WALK_TUNING } from '../../src/paths/tuning';
import { buildWork, WORK_BEATS } from '../../src/paths/work';
import { PLACE_ORIGIN } from '../../src/scene/layout';
import type { CameraPose, RoomMove, Vec3 } from '../../src/types';
import { distance, EVERY_LIGHT, flush, inFrame, ndc, rig, viewAngleDeg, type Rig } from './support';

const WIDE = 1280 / 800;
const TALL = 390 / 844;
const SCREENS = [['desktop', WIDE, false], ['phone', TALL, true]] as const;
const MOVES: RoomMove[] = ['room:move:1', 'room:move:2', 'room:move:3'];
const ROOMS = {
  work: { build: buildWork, beats: WORK_BEATS as Record<string, number>, times: { turn: 0, pull: 1.1, tunnel: 2.8, hold: 3.2, buzz: 3.5, door: 5.0, locker: 6.5, end: 8.4 }, swap: 3.27 },
  research: { build: buildResearch, beats: RESEARCH_BEATS as Record<string, number>, times: { turn: 0, pull: 1.8, tunnel: 2.7, hold: 3.1, sprint: 3.4, pin: 5.2, freeze: 5.8, reveal: 6.4, end: 8.2 }, swap: 3.17 },
} as const;
const EACH = [['work'], ['research']] as const;

let unhandled: unknown[] = [];
const onUnhandled = (e: unknown): void => void unhandled.push(e);
beforeEach(() => {
  unhandled = [];
  process.on('unhandledRejection', onUnhandled);
});
afterEach(async () => {
  await flush();
  process.off('unhandledRejection', onUnhandled);
  expect(unhandled).toEqual([]);
});

const lit = (r: Rig): void => {
  for (const l of [...EVERY_LIGHT, ...MOVES]) expect(r.scene.levels[l], l).toBe(1);
};
const at = (w: SwapTimeline, t: number): PathState => w.sample(t, t < w.swapAt ? 'before' : 'after');

/** Frames with promise callbacks run between them, as in a browser. */
async function play(r: Rig, seconds: number, fps = 60): Promise<void> {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    r.clock.frame(1 / fps);
    await Promise.resolve();
    await Promise.resolve();
  }
  await flush();
}

const inWork = (x: number, y: number, z: number): Vec3 => ({ x: PLACE_ORIGIN.work.x + x, y, z });
const inFilm = (x: number, y: number, z: number): Vec3 => ({ x, y, z: PLACE_ORIGIN.research.z + z });
/** The four corners of a locker's face: bay 0 straight ahead, negative to the left. */
function bay(n: number, height = 2.2): Vec3[] {
  const a = (n * 2 * Math.PI) / 28;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [-0.52, 0.52].flatMap((w) => [0, height].map((y) => inWork(4.6 * s + w * c, y, -4.6 * c + w * s)));
}

describe.each(EACH)('%s', (room) => {
  const { build, beats, times, swap } = ROOMS[room];
  const labels = Object.keys(times);

  it("the beats are the spec's, under 9 s; reduced motion has the same ones in 2.4 s", () => {
    expect(beats).toEqual(times);
    expect(build(false).swapAt).toBe(swap);
    expect(beats.end).toBeLessThan(9);
    for (const reduced of [false, true]) {
      const { tl } = build(reduced);
      expect(Object.entries(tl.labels).sort((a, b) => a[1] - b[1]).map(([l]) => l)).toEqual(labels);
      if (reduced) expect(tl.duration()).toBeCloseTo(2.4, 9);
    }
  });

  it.each(SCREENS)('%s: black from hold to the first beat, and 0.5 s or less in all', (_name, _aspect, tall) => {
    const w = build(false, tall);
    const first = w.blackUntil;
    for (let t = beats.hold as number; t < first; t += 0.01) {
      const s = at(w, t);
      const on = Object.entries(s).filter(([k]) => /^room|^tunnel$/.test(k) && !(t >= w.swapAt && k === 'tunnel'));
      for (const [k, v] of on) expect(v, `${k} at ${t.toFixed(2)} s`).toBe(0);
    }
    const light = (t: number): number => Math.max(w.sample(t, 'after').roomSpot1, w.sample(t, 'after').roomKey);
    let lightAt = first;
    while (light(lightAt) < 0.05) lightAt += 0.005;
    expect(lightAt - ((beats.tunnel as number) + 0.3)).toBeLessThanOrEqual(0.5);
  });

  it.each(SCREENS)('%s: the head turns under 150 deg/s from the first frame to the last', async (_name, aspect, tall) => {
    const w = build(false, tall);
    const [dt, from] = [0.005, room === 'research' ? RESEARCH_BEATS.reveal : w.swapAt];
    for (let t = 0; t < (beats.end as number) - dt; t += dt) {
      if (t + dt >= w.swapAt && t < from) continue;
      expect(viewAngleDeg(poseOf(at(w, t)), poseOf(at(w, t + dt))) / dt, `${t.toFixed(3)} s`).toBeLessThan(150);
    }
    // And as the smoothed camera plays it, the tape's shake included.
    const r = await rig({ aspect });
    void r.paths.play(room);
    await play(r, (beats.end as number) + 0.1, 120);
    const poses = r.scene.poses;
    for (let i = 1; i < poses.length; i++) {
      const [a, b] = [poses[i - 1] as CameraPose, poses[i] as CameraPose];
      if (distance(a, b) < 20) expect(viewAngleDeg(a, b) * 120, `frame ${i}`).toBeLessThan(150);
    }
  });

  it.each(SCREENS)('%s: still at the end, exactly on the end pose; seeks repeat in any order', async (_name, aspect, tall) => {
    const w = build(false, tall);
    const r = await rig({ aspect });
    for (let t = (beats.end as number) - 0.1; t <= (beats.end as number); t += 0.02) expect(poseOf(w.sample(t, 'after'))).toEqual(r.paths.endPose(room));
    const snap = (l: string): string => {
      r.paths.seek(room, l);
      return JSON.stringify([r.scene.last(), r.scene.levels, r.scene.shown.at(-1)!.place]);
    };
    const once = labels.map(snap);
    expect([...labels].reverse().map(snap).reverse()).toEqual(once);
    r.paths.seek(room, 'end');
    lit(r);
  });

  it('on a phone the tunnel mouth is in the middle half of the screen at pull', () => {
    const mouth = room === 'work' ? { x: 16.5, y: 1.6, z: -6 } : { x: 0, y: 1.6, z: 9.5 };
    const q = ndc(poseOf(at(build(false, true), beats.pull as number)), TALL, mouth);
    expect(q.depth).toBeGreaterThan(0);
    expect(Math.abs(q.x)).toBeLessThan(0.5);
    expect(Math.abs(q.y)).toBeLessThan(0.5);
  });

  describe.each([false, true])('played (reducedMotion=%s)', (reducedMotion) => {
    it('every beat once, one swap in full black, ends lit with every move finished, then idle', async () => {
      const r = await rig({ reducedMotion });
      let done = false;
      void r.paths.play(room).then(() => (done = true));
      await play(r, reducedMotion ? 2.45 : (beats.end as number) + 0.1);
      expect(done).toBe(true);
      expect(r.beats).toEqual(labels.map((label) => ({ id: room, label, skipped: false })));
      expect(r.scene.shown.map((s) => s.place)).toEqual([room]);
      for (const l of EVERY_LIGHT) expect(r.scene.shown[0]!.levels[l], l).toBe(0);
      expect(r.scene.last()).toEqual(r.paths.endPose(room));
      lit(r);
      expect(r.clock.listeners()).toBe(0);
    });

    it.each(labels.slice(0, -1))('skip in %s lands on end, moves included, through one black swap', async (label) => {
      const r = await rig({ reducedMotion, aspect: TALL });
      void r.paths.play(room);
      await play(r, (build(reducedMotion).tl.labels[label] as number) + 0.05, 120);
      r.paths.skipToEnd();
      await play(r, 0.1);
      expect(r.scene.shown.map((s) => s.place)).toEqual([room]);
      for (const l of EVERY_LIGHT) expect(r.scene.shown[0]!.levels[l], l).toBe(0);
      expect(r.scene.last()).toEqual(r.paths.endPose(room));
      lit(r);
      expect(r.beats.at(-1)).toEqual({ id: room, label: 'end', skipped: true });
      expect(r.clock.listeners()).toBe(0);
    });

    it('back dims the room and leaves every move where it is', async () => {
      const r = await rig({ reducedMotion });
      r.paths.seek(room, 'end');
      const moved = new Set<number>();
      const push = r.scene.setLightLevel.bind(r.scene);
      r.scene.setLightLevel = (l, v) => {
        push(l, v);
        if (l.startsWith('room:move')) moved.add(v);
      };
      void r.paths.back(room);
      await play(r, 0.98);
      expect([...moved]).toEqual([1]);
      for (const l of EVERY_LIGHT) expect(r.scene.shown.at(-1)!.levels[l], l).toBe(0);
      expect(r.scene.last()).toEqual(COURT_POSE);
      lit(r);
    });
  });

  it('interrupted in every beat: the lit court, moves finished', async () => {
    for (const label of labels.slice(0, -1)) {
      const r = await rig();
      void r.paths.play(room);
      await play(r, (beats[label] as number) + 0.1);
      r.paths.seek('reveal', 'end');
      expect(r.scene.last()).toEqual(COURT_POSE);
      lit(r);
    }
  });

  it('reduced motion: the moves are finished from the swap, and the camera only cuts, in the black', () => {
    for (const tall of [false, true]) {
      const w = build(true, tall);
      const end = poseOf(w.sample(2.4, 'after'));
      for (let t = w.swapAt; t <= 2.4; t += 0.05) {
        const s = w.sample(t, 'after');
        expect([s.move1, s.move2, s.move3]).toEqual([1, 1, 1]);
        expect(poseOf(s)).toEqual(end);
      }
      for (let t = 0; t < w.swapAt; t += 0.05) expect(poseOf(w.sample(t, 'before'))).toEqual(COURT_POSE);
    }
  });
});

describe.each(SCREENS)('Got Traded, %s', (_name, aspect, tall) => {
  const w = buildWork(false, tall);
  const s = (t: number): PathState => w.sample(t, 'after');
  const pose = (t: number): CameraPose => poseOf(s(t));

  it('the phone is up and still to be read, then away before the door moves', () => {
    for (let t = 4.4; t < 5; t += 0.05) expect(s(t).move1).toBe(0.5);
    expect(s(5.5).move1).toBe(1);
    expect(s(5.7).move2).toBe(0);
    expect(s(6.3).move2).toBe(1);
  });

  it('holds at the door: the camera stands still from 5.6 to 6.0 s with the light under the door in view', () => {
    const stop = pose(5.6).position;
    for (let t = 5.6; t <= 6; t += 0.05) expect(pose(t).position).toEqual(stop);
    for (let t = 5.5; t <= 5.7; t += 0.05) {
      expect(s(t).roomRise).toBeCloseTo(0.35, 6);
      expect(inFrame(pose(t), aspect, [inWork(0, 0, 4.34)], 0.05), `${t.toFixed(2)} s`).toBe(true);
    }
    // Nothing of the room is lit until the door is on its way.
    expect([s(5.7).roomFill, s(5.7).roomKey, s(5.7).roomSpot2, s(5.7).roomSpot3]).toEqual([0, 0, 0, 0]);
  });

  it('the plate lands at 7.5 s as the payoff: on its own, centred and close, its jersey after it, the others last', () => {
    expect(s(7.2).move3).toBe(0);
    expect(s(7.5).move3).toBe(1);
    expect([s(7.5).roomKey, s(7.5).roomSpot3, s(7.5).roomSpot2]).toEqual([1, 0, 0]);
    expect(s(7.5).roomFill).toBeLessThanOrEqual(0.5);
    expect(s(7.8).roomSpot3).toBe(1);
    expect(s(7.8).roomSpot2).toBeLessThan(0.7);
    for (let t = 7.1; t <= 7.6; t += 0.1) {
      expect(pose(t).fov).toBe(36);
      expect(inFrame(pose(t), aspect, bay(-1), 0.02), `${t.toFixed(1)} s`).toBe(true);
    }
    // At least 100 px across for a plate 0.7 m wide.
    const [w0, w1] = [-0.35, 0.35].map((dx) => ndc(pose(7.5), aspect, inWork(-1.02 + dx, 0.6, -4.48)).x) as [number, number];
    expect(((w1 - w0) / 2) * (tall ? 390 : 1280)).toBeGreaterThan(100);
  });

  it('end: a desktop sees bays -4 to 4 inside 90% of the width; a phone the middle one and part of both sides', () => {
    if (!tall) {
      for (let n = -4; n <= 4; n++) expect(inFrame(pose(8.4), aspect, bay(n), 0.1), `bay ${n}`).toBe(true);
      return;
    }
    expect(inFrame(pose(8.4), aspect, bay(0))).toBe(true);
    for (const side of [-1, 1]) {
      const seen = bay(side).filter((p) => inFrame(pose(8.4), aspect, [p]));
      expect(seen).toHaveLength(2);
    }
  });
});

describe.each(SCREENS)('The Chase-down, %s', (_name, aspect, tall) => {
  const w = buildResearch(false, tall);
  const s = (t: number): PathState => w.sample(t, 'after');
  const pose = (t: number): CameraPose => poseOf(s(t));

  it('sprints 2.1 m up on the tape and pins the ball 3.5 m up, level, with one flash and one shake', () => {
    for (let t = 3.4; t < 4.8; t += 0.05) expect(Math.abs(pose(t).position.y + 0.85 - 2.1)).toBeLessThan(0.03);
    expect(s(5.3).move1).toBe(1);
    expect(s(5.55).move2).toBe(1);
    expect(s(5.54).roomSpot1).toBe(0);
    expect(s(5.75).roomSpot1).toBe(1);
    const shaken = distance(pose(5.6), pose(5.8));
    expect(shaken).toBeGreaterThan(0.01);
    expect(shaken).toBeLessThan(0.07);
  });

  it("stands exactly on the tape's eye, level, from 5.8 s until the pull-back, with the frame inside the screen", () => {
    for (let t = 5.8; t <= 6.4; t += 0.05) {
      expect(pose(t).position).toEqual(inFilm(0, 2.65, -3.9));
      expect(pose(t).target).toEqual(inFilm(0, 2.65, -6));
      expect(pose(t).fov).toBe(53);
    }
    // The screen, 4.0 x 2.25 round that eye's height, covers the whole view before the switch.
    const corner = ndc(pose(6.2), aspect, inFilm(2, 2.65 + 1.125, -6));
    expect(corner.x).toBeGreaterThan(1);
    expect(corner.y).toBeGreaterThan(1);
  });

  it('the played camera has settled there before the tape goes flat at 6.2 s', async () => {
    const r = await rig({ aspect });
    void r.paths.play('research');
    let before = 0;
    const eye = inFilm(0, 2.65, -3.9);
    for (let i = 0; i < 6.5 * 120; i++) {
      await play(r, 1 / 120, 120);
      const flat = r.scene.levels['room:move:3'] ?? 1;
      if (r.scene.shown.length > 0 && before < 0.5 && flat >= 0.5 && flat < 1) {
        const p = r.scene.last().position;
        expect(Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z)).toBeLessThan(0.002);
      }
      before = flat;
    }
    expect(s(6.199).move3).toBeLessThan(0.5);
    expect(s(6.201).move3).toBeGreaterThan(0.5);
  });

  it('end: the whole screen and all four tapes', () => {
    const corners = [-2, 2].flatMap((x) => [2.65 - 1.125, 2.65 + 1.125].map((y) => inFilm(x, y, -6)));
    const tapes = [-1.45, 1.45].flatMap((x) => [0.35, 1.4].map((y) => inFilm(x, y, -4.8)));
    expect(inFrame(pose(8.2), aspect, [...corners, ...tapes])).toBe(true);
  });
});

describe('keys', () => {
  const T = WALK_TUNING.work;
  const from = { position: { x: 0, y: 1.6, z: 8 }, target: { x: 0, y: 1.3, z: -4.6 }, lens: 52 };
  const make = (keys: CameraKey[]) =>
    buildWalkIn({
      room: 'work',
      timing: { ...T, beats: [['buzz', 1]] },
      keyed: { wide: { from, keys }, tall: { from, keys } },
      cues: [],
      end: T.end,
      reduced: { beats: { end: 1 }, swapAt: 0.5, out: { duration: 0.4, ease: 'sine.inOut' }, cues: [], still: [] },
    });

  it('that do not land on the end pose are an error', () => {
    expect(() => make([{ beat: 'buzz', at: 0, duration: 0.5, ease: 'sine.out', position: { z: 3 } }]).build(false)).toThrow(/leave camZ at 3, the end pose is 3.2/);
    expect(() => make([{ beat: 'buzz', at: 0, duration: 0.5, ease: 'sine.out', position: { z: 3.2 } }]).build(false)).not.toThrow();
  });

  it('a move no cue names is finished from the swap on', () => {
    const w = make([{ beat: 'buzz', at: 0, duration: 0.5, ease: 'sine.out', position: { z: 3.2 } }]).build(false);
    const s = w.sample(w.swapAt, 'after');
    expect([s.move1, s.move2, s.move3]).toEqual([1, 1, 1]);
  });
});
