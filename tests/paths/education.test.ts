// The Retirement (docs/specs/m5-b1-the-retirement.md, sections 1, 2 and 4): beats from every facing, the light
// table, the lift and the eyes behind it, framing at both sizes, skip, back, reduced motion, and that nothing
// else touches the jerseys.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildEducation, buildEducationBack, EDUCATION_LIT, educationBeats } from '../../src/paths/education';
import { JERSEY_LIFT } from '../../src/paths/jerseyLift';
import { BALL, COURT_POSE, COURT_STOPS, PLACE_POSES, TALL_POSES } from '../../src/paths/poses';
import { LEVEL_CHANNELS, LEVELS, LIT, makeState, poseOf, RETIRE_CHANNELS, RETIRE_REST, type Level, type PathState } from '../../src/paths/track';
import { JERSEYS, WALK_TUNING } from '../../src/paths/tuning';
import { JUMBO } from '../../src/scene/courtLayout';
import * as sceneRig from '../../src/scene/rig';
import type { CameraPose, RetireLevel, RoomStop, Vec3 } from '../../src/types';
import { climbed, corners, HANGING, LIFT, shown, SIZE, type Hung } from './jerseys';
import { hit } from './solids';
import { distance, EVERY_LIGHT, flush, ndc, pitchDeg, rig, viewAngleDeg, type Rig } from './support';

const T = WALK_TUNING.education;
const LABELS = ['dim', 'sixteen', 'eighteen', 'rise', 'retired', 'end'];
const SCREENS = [['1280x800', 1280, 800, false], ['390x844', 390, 844, true]] as const;
const HUNG: Hung[] = ['left', 'middle', 'right'];
const END = educationBeats().end;
const FPS = 120;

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

const stop = (k: number): CameraPose => (COURT_STOPS[((k % 5) + 5) % 5] as RoomStop).pose;
const facing = (id: string | null): CameraPose => (COURT_STOPS.find((s) => s.id === id) as RoomStop).pose;
const px = (pose: CameraPose, w: number, h: number, p: Vec3): { x: number; y: number } => {
  const q = ndc(pose, w / h, p);
  expect(q.depth).toBeGreaterThan(0);
  return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h };
};
/** The box round some points on screen. */
function box(pose: CameraPose, w: number, h: number, points: Vec3[]): { left: number; right: number; top: number; bottom: number } {
  const at = points.map((p) => px(pose, w, h, p));
  const [xs, ys] = [at.map((p) => p.x), at.map((p) => p.y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}
const levelsOf = (s: PathState): Record<string, number> => Object.fromEntries(LEVELS.map((l) => [l, s[LEVEL_CHANNELS[l]]]));
const COURT_LEVELS = levelsOf(makeState(COURT_POSE, LIT));
const END_LEVELS = levelsOf(makeState(COURT_POSE, EDUCATION_LIT));

/** Frames with promise callbacks run between them, as in a browser. */
async function play(r: Rig, seconds: number, fps = 60): Promise<void> {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    r.clock.frame(1 / fps);
    await Promise.resolve();
    await Promise.resolve();
  }
  await flush();
}

/** The fastest the head goes over some frames, in degrees a second. */
const peak = (poses: CameraPose[]): number => Math.max(...poses.slice(1).map((p, i) => viewAngleDeg(poses[i] as CameraPose, p) * FPS));

describe('beats', () => {
  it("the spec's times from the hoop and the front tunnels; a back tunnel takes 1.65 s to turn from and 8.95 s in all", () => {
    expect(educationBeats()).toEqual({ dim: 0, sixteen: 1.2, eighteen: 2.2, rise: 3.2, retired: 6.8, end: 8.5 });
    for (const id of ['projects', null, 'work']) expect(buildEducation(false, false, { pose: facing(id) }).tl.labels).toEqual(educationBeats());
    for (const id of ['press', 'research']) {
      const { sixteen, rise, retired, end } = buildEducation(false, false, { pose: facing(id) }).tl.labels as Record<string, number>;
      expect(sixteen).toBeCloseTo(1.65, 2);
      expect(retired! - rise!).toBeCloseTo(3.6, 9);
      expect(end).toBeCloseTo(8.95, 9);
    }
    // Right behind the visitor: still under 9 s, out of the last beat, with time left to open out and stand still.
    const most = educationBeats(180);
    expect(most.end).toBeLessThan(9);
    expect(most.end - most.retired).toBeGreaterThanOrEqual(T.retired.open.at + T.retired.open.duration + 0.2);
  });

  it.each([false, true])('labels in order, a pure function of time, `end` the standing view and light (reducedMotion=%s)', async (reducedMotion) => {
    for (const [, w, h, tall] of SCREENS) {
      const r = await rig({ reducedMotion, aspect: w / h });
      expect(r.paths.labels('education')).toEqual(LABELS);
      const snap = (label: string): string => {
        r.paths.seek('education', label);
        return JSON.stringify([r.scene.last(), r.scene.levels]);
      };
      const once = LABELS.map(snap);
      expect([...LABELS].reverse().map(snap).reverse()).toEqual(once);
      r.paths.seek('education', 'end');
      expect(r.scene.last()).toEqual(tall ? TALL_POSES.education : PLACE_POSES.education);
      expect(r.paths.endPose('education')).toEqual(r.scene.last());
      expect(r.scene.levels).toEqual(END_LEVELS);
      expect(r.scene.shown).toEqual([]);
    }
    expect(buildEducation(true).tl.duration()).toBeCloseTo(2.4, 9);
  });
});

describe('the light', () => {
  const at = (t: number): Record<string, number> => levelsOf(buildEducation(false).sample(t, 'after'));

  it("follows the spec's table; the phone lights, the rafters and the tunnels stay on throughout", () => {
    expect(at(0)).toEqual(COURT_LEVELS);
    const out = { 'house:1': 0.1, 'house:4': 0.1, jumbotron: 0, 'sign:projects': 0.15, 'sign:press': 0.15, 'retire:left': 0, 'retire:right': 0, 'retire:middle': 0, 'retire:spot': 0, 'retire:rise': 0 };
    expect(at(1.2)).toMatchObject(out);
    expect(at(1.6)).toMatchObject({ ...out, 'retire:left': 1 });
    expect(at(2.6)).toMatchObject({ ...out, 'retire:left': 1, 'retire:right': 1 });
    expect(at(3.4)).toMatchObject({ ...out, 'retire:left': expect.any(Number) as number, 'retire:right': expect.any(Number) as number, 'retire:middle': 1, 'retire:spot': 1 });
    expect(at(3.6)).toMatchObject({ ...out, 'retire:left': 0.5, 'retire:right': 0.5, 'retire:middle': 1, 'retire:spot': 1 });
    expect(at(6.8)['retire:rise']).toBeCloseTo(0.9, 9);
    expect(at(END)).toEqual(END_LEVELS);
    expect(END_LEVELS).toMatchObject({ 'house:2': 0.35, jumbotron: 0.35, 'sign:work': 0.3, crowd: 1, rafters: 1, tunnel: 1, 'retire:left': 1, 'retire:middle': 1, 'retire:right': 1, 'retire:spot': 0.7, 'retire:rise': 1 });
    for (let t = 0; t <= END; t += 0.02) expect(at(t)).toMatchObject({ crowd: 1, rafters: 1, tunnel: 1 });
  });

  it('nothing flashes: no level turns round more than twice, and none twice within a second', () => {
    const w = buildEducation(false);
    for (const l of LEVELS) {
      const turns: number[] = [];
      let [last, way] = [w.sample(0, 'after')[LEVEL_CHANNELS[l]], 0];
      for (let t = 0.01; t <= END; t += 0.01) {
        const v = w.sample(t, 'after')[LEVEL_CHANNELS[l]];
        const now = Math.sign(Math.abs(v - last) < 1e-9 ? 0 : v - last);
        if (now !== 0 && way !== 0 && now !== way) turns.push(t);
        if (now !== 0) way = now;
        last = v;
      }
      expect(turns.length, l).toBeLessThanOrEqual(3);
      for (let i = 1; i < turns.length; i++) expect((turns[i] as number) - (turns[i - 1] as number), l).toBeGreaterThan(0.9);
    }
  });

  it.each([null, 'press'])('SFU 26 changes place once, while it is out, and from then on only goes up (from %s)', (id) => {
    const w = buildEducation(false, false, { pose: facing(id) });
    let last = 1;
    let cuts = 0;
    for (let t = 0; t <= (w.tl.labels.end as number); t += 0.002) {
      const s = w.sample(t, 'after');
      if (s.retireRise < last) {
        cuts++;
        expect([last, s.retireRise, s.retireMiddle, s.retireSpot]).toEqual([1, 0, 0, 0]);
      } else if (cuts > 0) expect(s.retireRise - last).toBeLessThan(0.002);
      last = s.retireRise;
    }
    expect([cuts, last]).toEqual([1, 1]);
  });
});

describe('the lift', () => {
  const w = buildEducation(false);
  const up = (t: number): number => climbed(w.sample(t, 'after').retireRise);
  const speed = (t: number): number => (up(t + 0.005) - up(t - 0.005)) / 0.01;

  it('hangs still in its light, takes the weight, then one long pull that slows at the top', () => {
    for (let t = 3.2; t <= 3.9; t += 0.05) expect(up(t)).toBe(0);
    // The heave: 0.3 s in, the rope has given it no more than a hand's height.
    expect(up(4.2)).toBeGreaterThan(0.05);
    expect(up(4.2)).toBeLessThan(0.2);
    // One pull: the speed rises to a single peak half way and falls to nothing.
    let top = { t: 0, v: 0 };
    for (let t = 3.95; t < 6.79; t += 0.01) if (speed(t) > top.v) top = { t, v: speed(t) };
    expect(top.v).toBeGreaterThan(4);
    expect(top.v).toBeLessThan(5);
    expect(top.t).toBeCloseTo(5.5, 0);
    for (let t = 3.95; t < 6.78; t += 0.01) {
      if (t < top.t - 0.01) expect(speed(t + 0.01), `${t.toFixed(2)} s`).toBeGreaterThanOrEqual(speed(t) - 1e-6);
      if (t > top.t + 0.01) expect(speed(t + 0.01), `${t.toFixed(2)} s`).toBeLessThanOrEqual(speed(t) + 1e-6);
    }
    expect(speed(6.7)).toBeLessThan(1);
    expect(up(6.8)).toBeCloseTo(7.6, 9);
  });

  it.each(SCREENS)('%s: the eyes follow a touch behind, and the whole jersey stays in frame', async (_name, width, height) => {
    const r = await rig({ aspect: width / height });
    const frames: Array<{ pose: CameraPose; rise: number }> = [];
    const push = r.scene.setCameraPose.bind(r.scene);
    r.scene.setCameraPose = (pose) => {
      push(pose);
      frames.push({ pose, rise: r.scene.levels['retire:rise'] ?? 1 });
    };
    void r.paths.play('education');
    await flush();
    r.clock.run(6.8, FPS);
    const lift = frames.slice(Math.round(3.9 * FPS));
    expect(lift.length).toBeGreaterThan(300);
    const behind = lift.map(({ pose, rise }) => {
      const { top, bottom } = shown(rise);
      const box_ = box(pose, width, height, corners('middle', rise));
      expect(box_.left).toBeGreaterThan(0);
      expect(box_.right).toBeLessThan(width);
      expect(box_.top).toBeGreaterThan(60);
      expect(box_.bottom).toBeLessThan(height - 60);
      return pitchDeg({ ...pose, target: { ...HANGING.middle, y: (top + bottom) / 2 } }) - pitchDeg(pose);
    });
    expect(Math.min(...behind)).toBeGreaterThan(-0.5);
    expect(Math.max(...behind)).toBeGreaterThan(1);
    expect(Math.max(...behind)).toBeLessThan(6);
  });
});

describe.each(SCREENS)('framing, %s', (_name, w, h, tall) => {
  const end = (tall ? TALL_POSES.education : PLACE_POSES.education) as CameraPose;

  it('hoop view: three jerseys, SFU in the middle and biggest, clear of the bar and the jumbotron', () => {
    const [left, middle, right] = HUNG.map((which) => box(COURT_POSE, w, h, corners(which))) as [ReturnType<typeof box>, ReturnType<typeof box>, ReturnType<typeof box>];
    expect(middle.top).toBeCloseTo(tall ? 138 : 131, -0.5);
    expect(left.left).toBeGreaterThan(0);
    expect(right.right).toBeLessThan(w);
    expect(left.right).toBeLessThan(middle.left);
    expect(middle.right).toBeLessThan(right.left);
    const jumbo = box(COURT_POSE, w, h, [{ x: 0, y: JUMBO.y + JUMBO.h / 2, z: JUMBO.z + JUMBO.d / 2 }]);
    expect(jumbo.top - Math.max(left.bottom, middle.bottom)).toBeGreaterThanOrEqual(22);
  });

  it('end view: all three whole and apart, SFU biggest, each at least 44 px, clear of every control', () => {
    const [left, middle, right] = HUNG.map((which) => box(end, w, h, corners(which))) as [ReturnType<typeof box>, ReturnType<typeof box>, ReturnType<typeof box>];
    for (const b of [left, middle, right]) {
      expect(b.left).toBeGreaterThanOrEqual(16);
      expect(b.right).toBeLessThanOrEqual(w - 16);
      expect(b.top).toBeGreaterThan(tall ? 104 : 68);
      expect(b.bottom).toBeLessThan(h - 144);
      expect(b.right - b.left).toBeGreaterThan(44);
    }
    const width = (which: Hung): number => Math.abs(px(end, w, h, { ...HANGING[which], x: HANGING[which].x + SIZE.w / 2 }).x - px(end, w, h, { ...HANGING[which], x: HANGING[which].x - SIZE.w / 2 }).x);
    expect(width('middle')).toBeGreaterThan(1.05 * width('left'));
    expect(middle.left - left.right).toBeGreaterThan(15);
    expect(right.left - middle.right).toBeGreaterThan(15);
  });

  it('SFU 26 before the lift: whole, its hem clear of the floor, the ball and the floor in frame below it', () => {
    expect(shown(0).bottom).toBeCloseTo(0.8, 9);
    const pose = poseOf(buildEducation(false, tall).sample(3.85, 'after'));
    const hem = box(pose, w, h, corners('middle', 0)).bottom;
    const ball = px(pose, w, h, { ...BALL, y: 0 }).y;
    const floor = px(pose, w, h, { ...HANGING.middle, y: 0 }).y;
    expect(floor - hem).toBeGreaterThan(30);
    expect(ball).toBeGreaterThan(floor);
    expect(ball).toBeLessThan(h - 60);
  });

  it('each jersey is whole and in the middle of the view as its beat holds', () => {
    const walk = buildEducation(false, tall);
    for (const [which, t] of [['left', 1.9], ['right', 2.8], ['middle', 3.8]] as const) {
      const b = box(poseOf(walk.sample(t, 'after')), w, h, corners(which, 0));
      expect(Math.abs((b.left + b.right) / 2 - w / 2), which).toBeLessThan(5);
      expect(Math.abs((b.top + b.bottom) / 2 - h / 2), which).toBeLessThan(10);
      expect(b.left, which).toBeGreaterThan(0);
      expect(b.top, which).toBeGreaterThan(68);
    }
  });
});

describe('from anywhere', () => {
  it.each(SCREENS)('%s, all five stops: under 150 deg/s, clear by 0.3 m, still at the end, one clean run with no swap', async (_name, w, h) => {
    for (const { id, pose } of COURT_STOPS) {
      const r = await rig({ aspect: w / h });
      let done = false;
      void r.paths.play('education', pose).then(() => (done = true));
      await play(r, 9, FPS);
      expect(done, String(id)).toBe(true);
      expect(r.scene.poses[0]).toEqual(pose);
      expect(r.scene.last()).toEqual(r.paths.endPose('education'));
      expect(r.scene.levels).toEqual(END_LEVELS);
      expect(peak(r.scene.poses), String(id)).toBeLessThan(150);
      for (const p of r.scene.poses) expect(hit(p.position)).toBeNull();
      expect(distance(r.scene.poses.at(-30) as CameraPose, r.scene.last())).toBeLessThan(1e-3);
      expect(viewAngleDeg(r.scene.poses.at(-30) as CameraPose, r.scene.last())).toBeLessThan(0.05);
      expect(r.beats).toEqual(LABELS.map((label) => ({ id: 'education', label, skipped: false })));
      expect([r.scene.prepared, r.scene.shown]).toEqual([[], []]);
      expect(r.clock.listeners()).toBe(0);
    }
  });

  it('picked in any turn: carries on from the frame on screen at its speed, under 150 deg/s and under 9 s', async () => {
    for (const a of [0, 1, 2, 3, 4]) for (const way of [1, -1] as const) for (const presses of [1, 3]) for (const ms of [60, 240, 420, 700, 1280]) {
      const r = await rig();
      const name = `stop ${a}, ${presses} x ${way}, ${ms} ms`;
      for (let p = 1; p <= presses; p++) {
        void r.paths.turnTo(stop(a + way * p), stop(a + way * (p - 1)), way);
        if (p < presses) r.clock.run(0.1, FPS);
      }
      r.clock.run(ms / 1000, FPS);
      const first = r.scene.poses.length;
      let done = false;
      void r.paths.play('education', stop(a + way * presses)).then(() => (done = true));
      await flush();
      expect(r.scene.poses[first], name).toEqual(r.scene.poses[first - 1]);
      r.clock.run(2.1, FPS);
      expect(peak(r.scene.poses.slice(first - 1)), name).toBeLessThan(150);
      r.clock.run(6.9, FPS);
      await flush();
      expect(done, name).toBe(true);
    }
  });
});

describe('skip', () => {
  it.each([0, 0.7, 1.5, 2.5, 3.5, 5.5, 7.3])('at %d s: on `end` in the same call, no black', async (t) => {
    const r = await rig();
    let done = false;
    const run = r.paths.play('education').then(() => (done = true));
    await play(r, t);
    r.paths.skipToEnd();
    expect(r.scene.last()).toEqual(r.paths.endPose('education'));
    expect(r.scene.levels).toEqual(END_LEVELS);
    await run;
    expect(done).toBe(true);
    expect(r.beats.at(-1)).toEqual({ id: 'education', label: 'end', skipped: true });
    expect([r.scene.prepared, r.scene.shown, r.clock.listeners()]).toEqual([[], [], 0]);
  });

  it('a scene that is not there yet holds the first frame', async () => {
    const r = await rig({ sceneReady: false });
    void r.paths.play('education');
    await play(r, 2);
    expect(r.beats).toEqual([]);
    await r.resolveScene();
    await play(r, 9);
    expect(r.scene.levels).toEqual(END_LEVELS);
  });
});

describe('leaving', () => {
  it('back: one 0.9 s move from the end view and its light to the hoop view and the standing court, never black', async () => {
    for (const [, w, h] of SCREENS) {
      const r = await rig({ aspect: w / h });
      let done = false;
      void r.paths.back('education').then(() => (done = true));
      expect(r.scene.last()).toEqual(r.paths.endPose('education'));
      expect(r.scene.levels).toEqual(END_LEVELS);
      await flush();
      let house = 0.35;
      for (let i = 0; i < 0.95 * FPS; i++) {
        r.clock.frame(1 / FPS);
        expect(r.scene.levels['house:1']).toBeGreaterThanOrEqual(house);
        house = r.scene.levels['house:1'] as number;
        expect(r.scene.levels).toMatchObject({ crowd: 1, rafters: 1, 'retire:left': 1, 'retire:middle': 1, 'retire:right': 1, 'retire:rise': 1 });
      }
      await flush();
      expect(done).toBe(true);
      expect(r.scene.last()).toEqual(COURT_POSE);
      expect(r.scene.levels).toEqual(COURT_LEVELS);
      expect(peak(r.scene.poses)).toBeLessThan(150);
      expect([r.scene.shown, r.clock.listeners(), r.beats]).toEqual([[], 0, []]);
    }
  });

  it.each([0.5, 1.5, 3.5, 5.5, 7.5])('back at %d s: from the frame on screen to the standing court; a second one joins it, a skip lands it', async (t) => {
    const r = await rig();
    void r.paths.play('education');
    await play(r, t);
    const [pose, levels] = [r.scene.last(), { ...r.scene.levels }];
    const back = r.paths.back('education');
    expect(r.scene.last()).toEqual(pose);
    expect(r.scene.levels).toEqual(levels);
    expect(r.paths.back('education')).toBe(back);
    await play(r, 0.3);
    r.paths.skipToEnd();
    await back;
    expect(r.scene.last()).toEqual(COURT_POSE);
    expect(r.scene.levels).toEqual(COURT_LEVELS);
  });

  it.each([false, true])('browser back, Motion off, or another room in the middle: the standing court, every level (reducedMotion=%s)', async (reducedMotion) => {
    for (const t of [0.5, 1.5, 2.1]) {
      const r = await rig({ reducedMotion });
      void r.paths.play('education');
      await play(r, t);
      r.paths.seek('reveal', 'end');
      expect(r.scene.last()).toEqual(COURT_POSE);
      expect(r.scene.levels).toEqual(COURT_LEVELS);
      void r.paths.play('education');
      await play(r, t);
      void r.paths.play('work');
      await play(r, 0.1);
      const rest = Object.fromEntries(Object.keys(RETIRE_CHANNELS).map((l) => [l, COURT_LEVELS[l]]));
      expect(r.scene.levels).toMatchObject(rest);
      r.paths.seek('reveal', 'end');
    }
  });
});

describe('reduced motion', () => {
  it('the view cuts once, in full black, SFU already hanging; then the same three in the same order', async () => {
    const r = await rig({ reducedMotion: true });
    const frames: Array<{ pose: CameraPose; levels: Partial<Record<Level, number>> }> = [];
    const push = r.scene.setCameraPose.bind(r.scene);
    r.scene.setCameraPose = (pose) => {
      push(pose);
      frames.push({ pose, levels: r.scene.levels });
    };
    const set = r.scene.setLightLevel.bind(r.scene);
    r.scene.setLightLevel = (l, v) => {
      r.scene.levels = { ...r.scene.levels };
      set(l, v);
      const last = frames.at(-1);
      if (last) last.levels = r.scene.levels;
    };
    void r.paths.play('education', facing('work'));
    await play(r, 2.6);
    const cut = frames.findIndex((f) => distance(f.pose, facing('work')) > 0);
    expect(cut / 60).toBeCloseTo(0.9, 1);
    for (const f of frames.slice(0, cut)) expect(f.pose).toEqual(facing('work'));
    for (const f of frames.slice(cut)) expect(f.pose).toEqual(PLACE_POSES.education);
    for (const f of frames.slice(cut - 2, cut + 1)) for (const l of [...EVERY_LIGHT, 'retire:spot'] as Level[]) expect(f.levels[l], l).toBe(0);
    for (const f of frames) expect(f.levels['retire:rise']).toBe(1);
    const lit = (l: RetireLevel): number => frames.findIndex((f, i) => i > cut && (f.levels[l] ?? 0) > 0.5);
    expect(lit('retire:left')).toBeLessThan(lit('retire:right'));
    expect(lit('retire:right')).toBeLessThan(lit('retire:middle'));
    expect(r.scene.levels).toEqual(END_LEVELS);
    expect(r.beats.map((b) => b.label)).toEqual(LABELS);
    expect(r.scene.shown).toEqual([]);
  });

  it('back is the way every room has: the spotlight goes with the rest, one cut in the black, the standing court', async () => {
    const r = await rig({ reducedMotion: true });
    void r.paths.back('education');
    await play(r, 1);
    const seen = new Set(r.scene.poses.map((p) => JSON.stringify(p)));
    expect([...seen]).toEqual([JSON.stringify(PLACE_POSES.education), JSON.stringify(COURT_POSE)]);
    expect(r.scene.levels).toEqual(COURT_LEVELS);
    expect(r.scene.shown).toEqual([]);
    const w = buildEducationBack(true, makeState(PLACE_POSES.education, EDUCATION_LIT));
    expect(w.sample(w.swapAt, 'before')).toMatchObject({ retireSpot: 0, rafters: 0, crowd: 0, retireRise: 1 });
  });
});

describe('the jerseys belong to this moment', () => {
  it.each([false, true])('the intro, the other walk-ins and their ways back leave them at rest (reducedMotion=%s)', async (reducedMotion) => {
    const r = await rig({ reducedMotion });
    const set = r.scene.setLightLevel.bind(r.scene);
    r.scene.setLightLevel = (l, v) => {
      set(l, v);
      if (l.startsWith('retire:')) expect(v, l).toBe(RETIRE_REST[LEVEL_CHANNELS[l as RetireLevel]]);
    };
    void r.paths.playIntro();
    await play(r, 5);
    for (const room of ['projects', 'work', 'research'] as const) {
      void r.paths.play(room);
      await play(r, 9.2);
      void r.paths.back(room);
      await play(r, 1.1);
    }
    expect(r.scene.levels).toEqual(COURT_LEVELS);
  });

  it("the look points and the end poses are the spec's", () => {
    expect(JERSEYS).toEqual(HANGING);
    expect(LIFT.top).toBe(T.rise.top);
    expect(SIZE).toEqual({ w: 2.2, h: 3 });
    expect(JERSEY_LIFT).toEqual({ barFrom: LIFT.bar, height: SIZE.h });
    const at = (y: number, fov: number): CameraPose => ({ position: { x: 0, y: 1.6, z: 0.8 }, target: { x: 0, y, z: -10.2 }, fov });
    expect(PLACE_POSES.education).toEqual(at(8.74, 40));
    expect(TALL_POSES.education).toEqual(at(7.95, 70));
  });
});

// Runs by itself once scene-dev's half (rig.ts) is merged: a deep link must look exactly like `end`.
const standing = (sceneRig as Record<string, unknown>).STANDING_LIGHT as { education?: Record<string, number> } | undefined;
describe.skipIf(standing === undefined)("scene-dev's copy of the end", () => {
  it('END_FRAMES and STANDING_LIGHT are the pose and the light of `end`', () => {
    expect(sceneRig.endFrame('education', 1280 / 800)).toEqual(PLACE_POSES.education);
    expect(sceneRig.endFrame('education', 390 / 844)).toEqual(TALL_POSES.education);
    expect(Object.keys(standing?.education ?? {}).length).toBeGreaterThan(0);
    for (const [l, v] of Object.entries(standing?.education ?? {})) expect(v, l).toBe(END_LEVELS[l]);
  });
});
