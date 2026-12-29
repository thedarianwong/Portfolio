// Shoot Around (docs/specs/m5-b2-press-and-shoot-around.md, B): beats from every facing, the walk to the line, the
// ball from the floor through the hands and the rim, the signs along its arc at both sizes, skip, back, reduced
// motion, and that nothing else touches the shot.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildPersonal, PERSONAL_LIT, personalBeats } from '../../src/paths/personal';
import { BALL, COURT_POSE, COURT_STOPS, PLACE_POSES, TALL_POSES } from '../../src/paths/poses';
import { arcAt, ballInFlight, ballInPlay, DROP_SECONDS, passAt, PLAY, RIM_LEVEL, SHOOT_STAND, SHOT, signAt, signFlash, signLevel, SIGNS, SLOW_SECONDS, type SignSpot } from '../../src/paths/roomSets';
import { LEVEL_CHANNELS, LEVELS, LIT, makeState, poseOf, SHOOT_CHANNELS, type PathState } from '../../src/paths/track';
import { WALK_TUNING } from '../../src/paths/tuning';
import { BALL_AT, HOOP, RIM_HEIGHT } from '../../src/scene/courtLayout';
import * as sceneRig from '../../src/scene/rig';
import type { CameraPose, RoomStop, ShootLevel, Vec3 } from '../../src/types';
import { hit } from './solids';
import { distance, flush, ndc, rig, viewAngleDeg, type Rig } from './support';

const T = WALK_TUNING.personal;
const LABELS = ['alone', 'dribble', 'stepback', 'release', 'flight', 'swish', 'end'];
const SCREENS = [['1280x800', 1280, 800, false], ['390x844', 390, 844, true]] as const;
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

const facing = (id: string | null): CameraPose => (COURT_STOPS.find((s) => s.id === id) as RoomStop).pose;
const stop = (k: number): CameraPose => (COURT_STOPS[((k % 5) + 5) % 5] as RoomStop).pose;
const levelsOf = (s: PathState): Record<string, number> => Object.fromEntries(LEVELS.map((l) => [l, s[LEVEL_CHANNELS[l]]]));
const COURT_LEVELS = levelsOf(makeState(COURT_POSE, LIT));
const END_LEVELS = levelsOf(makeState(COURT_POSE, PERSONAL_LIT));
const SHOOT = Object.keys(SHOOT_CHANNELS) as ShootLevel[];

/** The ball as the scene draws it. */
const ballOf = (pose: CameraPose, levels: Record<string, number>): Vec3 =>
  (levels['shoot:play'] ?? 0) < 1 ? ballInPlay(levels['shoot:play'] ?? 0, pose.position, BALL_AT) : ballInFlight(levels['shoot:flight'] ?? 0);
const px = (pose: CameraPose, w: number, h: number, p: Vec3): { x: number; y: number } => {
  const q = ndc(pose, w / h, p);
  expect(q.depth).toBeGreaterThan(0);
  return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h };
};

interface Frame {
  t: number;
  pose: CameraPose;
  levels: Record<string, number>;
}
/** The moment as played, frame by frame. */
async function play(r: Rig, seconds: number, fps = FPS): Promise<Frame[]> {
  const frames: Frame[] = [];
  for (let i = 1; i <= Math.round(seconds * fps); i++) {
    r.clock.frame(1 / fps);
    await Promise.resolve();
    await Promise.resolve();
    if (r.scene.poses.length > 0) frames.push({ t: i / fps, pose: r.scene.last(), levels: { ...r.scene.levels } });
  }
  await flush();
  return frames;
}

describe('beats', () => {
  it('from the hoop: the times of the spec, 8.5 s', async () => {
    expect(personalBeats()).toEqual({ alone: 0, dribble: 1.2, stepback: 2.4, release: 3.2, flight: 3.7, swish: 7.2, end: 8.5 });
    const r = await rig();
    expect(r.paths.labels('personal')).toEqual(LABELS);
    void r.paths.play('personal');
    await flush();
    await play(r, 8.7);
    expect(r.beats.map((b) => b.label)).toEqual(LABELS);
    expect(r.beats.every((b) => !b.skipped)).toBe(true);
    expect(r.scene.last()).toEqual(PLACE_POSES.personal);
    expect(r.scene.levels).toEqual(END_LEVELS);
    // It never leaves the court.
    expect(r.scene.shown).toEqual([]);
  });

  it('under 9 s from any angle (the short way round, so 180 at most); a far turn takes it out of the slow motion, never out of the drop', () => {
    for (let a = 0; a <= 180; a += 5) {
      const b = personalBeats(a);
      expect(b.end).toBeLessThan(9);
      expect(b.end - b.swish).toBeCloseTo(T.swish.duration, 9);
      expect(b.swish - b.flight).toBeGreaterThan(3);
    }
    expect(T.swish.duration).toBeGreaterThanOrEqual(DROP_SECONDS);
  });
});

describe('the camera', () => {
  const calm = (poses: CameraPose[], name: string): void => {
    for (let i = 1; i < poses.length; i++) {
      const [a, b] = [poses[i - 1] as CameraPose, poses[i] as CameraPose];
      expect(viewAngleDeg(a, b) * FPS, `${name}, head, frame ${i}`).toBeLessThan(150);
      expect(distance(a, b) * FPS, `${name}, feet, frame ${i}`).toBeLessThan(15);
    }
  };

  it.each(SCREENS)('%s, from every facing: calm, moving within 0.3 s, clear of everything, and exactly on the end view', async (_name, w, h) => {
    for (const s of COURT_STOPS) {
      const r = await rig({ aspect: w / h });
      void r.paths.play('personal', s.pose);
      await flush();
      const frames = await play(r, 9.1);
      const poses = frames.map((f) => f.pose);
      calm([s.pose, ...poses], String(s.id));
      const first = frames.findIndex((f, i) => i > 0 && distance((frames[i - 1] as Frame).pose, f.pose) * FPS > 0.3);
      expect((frames[first] as Frame).t).toBeLessThan(0.3);
      for (const { position: p } of poses) expect(hit(p), `${String(s.id)} (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`).toBeNull();
      expect(r.scene.last()).toEqual(r.paths.endPose('personal'));
    }
  });

  it('from a turn still running, either way round: no jump, no stop, no whip', async () => {
    for (const way of [1, -1] as const) {
      for (const from of [0, 1, 2, 3, 4]) {
        for (const ms of [80, 300, 600]) {
          const r = await rig();
          void r.paths.turnTo(stop(from + way), stop(from), way);
          r.clock.run(ms / 1000, FPS);
          const before = r.scene.last();
          void r.paths.play('personal', stop(from + way));
          await flush();
          const frames = await play(r, 9.1);
          calm([before, ...frames.map((f) => f.pose)], `${from} ${way} ${ms}`);
          expect(r.scene.last()).toEqual(PLACE_POSES.personal);
        }
      }
    }
  });

  it('takes the first dribble on the move, leans into the second, goes back and up, and drifts to the side as the ball flies', () => {
    const w = buildPersonal(false);
    const at = (t: number): Vec3 => poseOf(w.sample(t, 'after')).position;
    expect(at(1.2).z).toBeGreaterThan(SHOOT_STAND.line.z + 1);
    expect(at(2.1)).toMatchObject({ z: SHOOT_STAND.line.z });
    expect(at(2.35).y).toBeCloseTo(1.5, 9);
    expect(at(3.2)).toMatchObject({ y: SHOOT_STAND.stepback.y, z: SHOOT_STAND.stepback.z });
    expect(at(3.7).x).toBe(0);
    expect(at(5.2)).toEqual(SHOOT_STAND.end);
    expect(poseOf(buildPersonal(false, true).sample(5.2, 'after')).position).toEqual(SHOOT_STAND.endTall);
  });
});

describe('the ball', () => {
  it('goes from the floor through the hands, up the arc, through the rim and to rest under the hoop, without a jump', async () => {
    const r = await rig();
    void r.paths.play('personal');
    await flush();
    const frames = await play(r, 8.7);
    let last: Vec3 = BALL_AT;
    let bounces = 0;
    let falling = false;
    for (const { t, pose, levels } of frames) {
      const b = ballOf(pose, levels);
      expect(Math.hypot(b.x - last.x, b.y - last.y, b.z - last.z) * FPS, `t ${t.toFixed(2)}`).toBeLessThan(16);
      expect(b.y).toBeGreaterThanOrEqual(0.12 - 1e-9);
      if (t < 3 && falling && b.y > last.y) bounces++;
      falling = b.y < last.y;
      last = b;
    }
    expect(bounces).toBe(2);
    expect(last).toEqual({ x: 0, y: expect.closeTo(0.12, 9) as number, z: SHOT.rim.z });
    expect(ballInPlay(0, { x: 0, z: 2 }, BALL_AT)).toEqual(BALL_AT);
    expect(BALL_AT).toEqual(BALL);
  });

  it('leaves the hand where the hand is, and the arc is a real one through the middle of the front rim', () => {
    const hand = ballInPlay(1, SHOOT_STAND.stepback, BALL_AT);
    const away = ballInFlight(0);
    for (const k of ['x', 'y', 'z'] as const) {
      expect(hand[k]).toBeCloseTo(SHOT.release[k], 9);
      expect(away[k]).toBeCloseTo(SHOT.release[k], 9);
      expect(ballInFlight(RIM_LEVEL)[k]).toBeCloseTo(SHOT.rim[k], 9);
    }
    expect(SHOT.rim).toEqual({ x: 0, y: RIM_HEIGHT, z: expect.closeTo(-HOOP.rim, 6) as number });
    const top = Math.max(...Array.from({ length: 801 }, (_, i) => ballInFlight(i / 1000).y));
    expect(top).toBeCloseTo(SHOT.apex, 3);
  });

  it('its clock is even: dribbles, slow motion, and the drop at its real speed', () => {
    const w = buildPersonal(false);
    const s = (t: number): PathState => w.sample(t, 'after');
    expect([s(1.2).shootPlay, s(2.4).shootPlay, s(3.2).shootPlay, s(3.7).shootPlay]).toEqual([PLAY.caught, PLAY.dribbled, PLAY.steppedBack, 1].map((v) => expect.closeTo(v, 6) as number));
    expect(s(3.7).shootFlight).toBe(0);
    expect(s(3.7 + SLOW_SECONDS / 2).shootFlight).toBeCloseTo(RIM_LEVEL / 2, 6);
    expect(s(7.2).shootFlight).toBeCloseTo(RIM_LEVEL, 6);
    expect(s(7.2 + DROP_SECONDS / 2).shootFlight).toBeCloseTo((1 + RIM_LEVEL) / 2, 6);
    expect(s(7.2 + DROP_SECONDS + 0.01).shootFlight).toBe(1);
  });

  it('meets the floor further ahead than the hand, so the eyes can keep it and the hoop in view', () => {
    const touch = ballInPlay((3 * PLAY.caught + PLAY.dribbled) / 4, { x: 0, z: 0 }, BALL_AT);
    expect(touch.y).toBeCloseTo(0.12, 9);
    expect(-touch.z).toBeCloseTo(1.8, 9);
    expect(-ballInPlay(PLAY.caught, { x: 0, z: 0 }, BALL_AT).z).toBeCloseTo(1.2, 9);
  });
});

/** A sign on screen from any view, `grow` times its size: the plane the scene draws (Euler YXZ: turn, then tilt). */
function signBox(pose: CameraPose, w: number, h: number, s: SignSpot, grow = 1): { left: number; right: number; top: number; bottom: number } {
  const [sy, cy, sx, cx] = [Math.sin(s.turn), Math.cos(s.turn), Math.sin(s.tilt), Math.cos(s.tilt)];
  const at = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
    const [x, y] = [((a as number) * grow * s.width) / 2, ((b as number) * grow * s.height) / 2];
    return px(pose, w, h, { x: s.x + x * cy + y * sx * sy, y: s.y + y * cx, z: s.z - x * sy + y * sx * cy });
  });
  const [xs, ys] = [at.map((p) => p.x), at.map((p) => p.y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe.each(SCREENS)('the whole moment on screen, %s', (_name, w, h, tall) => {
  const header = tall ? 104 : 68;
  const N = SIGNS.most;

  it('every frame: the ball whole until it is through the net, clear of the header in the shot; the hoop always; each sign whole from its flash on', async () => {
    const r = await rig({ aspect: w / h });
    void r.paths.play('personal');
    await flush();
    const frames = await play(r, 8.7);
    for (const { t, pose, levels } of frames) {
      const at = `t ${t.toFixed(2)}`;
      const flight = levels['shoot:flight'] as number;
      const scale = h / 2 / Math.tan((pose.fov * Math.PI) / 360);
      const ball = ballOf(pose, levels);
      if (flight <= RIM_LEVEL) {
        const b = px(pose, w, h, ball);
        const radius = (0.12 / ndc(pose, w / h, ball).depth) * scale * 1.05;
        const inShot = t >= 2.4 && flight <= RIM_LEVEL / 3;
        expect(b.x - radius, at).toBeGreaterThan(0);
        expect(b.x + radius, at).toBeLessThan(w);
        expect(b.y - radius, at).toBeGreaterThan(inShot ? header : 0);
        expect(b.y + radius, at).toBeLessThan(h);
      }
      const rim = px(pose, w, h, SHOT.rim);
      expect(rim.x, at).toBeGreaterThan(20);
      expect(rim.x, at).toBeLessThan(w - 20);
      expect(rim.y, at).toBeGreaterThan(20);
      expect(rim.y, at).toBeLessThan(h - 90);
      // The backboard, 1.83 x 1.07 m, behind it.
      for (const x of [-0.9, 0.9]) for (const y of [2.9, 3.95]) {
        const corner = px(pose, w, h, { x, y, z: SHOT.rim.z - 0.38 });
        expect(corner.x > 0 && corner.x < w && corner.y > 0 && corner.y < h, `board, ${at}`).toBe(true);
      }
      for (let i = 0; i < N; i++) {
        const s = signAt(i, N, tall);
        const flash = signFlash(i, N, flight);
        if (flash <= 0) continue;
        const b = signBox(pose, w, h, s, flash < 1 ? SIGNS.flash.scale : 1);
        expect(b.left > 0 && b.right < w && b.top > header && b.bottom < h, `sign ${i}, ${at}: ${JSON.stringify(b)}`).toBe(true);
      }
    }
  });

  it('at the release the ball is in the upper middle, with the hoop below it', async () => {
    const r = await rig({ aspect: w / h });
    void r.paths.play('personal');
    await flush();
    const { pose, levels } = (await play(r, personalBeats().flight)).at(-1) as Frame;
    const [b, rim] = [px(pose, w, h, ballOf(pose, levels)), px(pose, w, h, SHOT.rim)];
    expect(Math.abs(b.x - w / 2)).toBeLessThan(w * 0.15);
    expect(b.y).toBeLessThan(h * 0.45);
    expect(rim.y).toBeGreaterThan(b.y + 60);
  });
});

describe.each(SCREENS)('the end view, %s', (_name, w, h, tall) => {
  const end = (tall ? TALL_POSES.personal : PLACE_POSES.personal) as CameraPose;

  it('the arc is a curve: up from the lower left, over the top, down into the rim on the right', () => {
    const arc = Array.from({ length: 101 }, (_, i) => px(end, w, h, arcAt(i / 100)));
    const top = arc.reduce((a, b) => (b.y < a.y ? b : a));
    const [hand, rim] = [arc[0], arc[100]] as [typeof top, typeof top];
    expect(rim.x - hand.x).toBeGreaterThan(tall ? 100 : 350);
    for (const foot of [hand, rim]) expect(foot.y - top.y).toBeGreaterThan(tall ? 180 : 250);
    expect((top.x - hand.x) / (rim.x - hand.x)).toBeGreaterThan(0.3);
    expect((top.x - hand.x) / (rim.x - hand.x)).toBeLessThan(0.75);
    // Always to the right: no hook.
    for (let i = 1; i < arc.length; i++) expect((arc[i] as typeof top).x).toBeGreaterThan((arc[i - 1] as typeof top).x);
  });

  it.each([5, 6, 7])('%d signs: whole, clear of the controls, of each other and of the rim, flash included, wide enough for names of 12 px', (n) => {
    const each = Array.from({ length: n }, (_, i) => signAt(i, n, tall));
    const rim = px(end, w, h, SHOT.rim);
    const button = { right: 142, top: tall ? 780 : 735 };
    each.forEach((s, i) => {
      const [still, flash] = [signBox(end, w, h, s), signBox(end, w, h, s, SIGNS.flash.scale)];
      expect(flash.left, `sign ${i}`).toBeGreaterThan(4);
      expect(flash.right, `sign ${i}`).toBeLessThan(w - 4);
      expect(flash.top, `sign ${i}`).toBeGreaterThan(tall ? 106 : 68);
      expect(flash.bottom, `sign ${i}`).toBeLessThan(flash.left < button.right ? button.top : h);
      // "Building Projects" in bold is 8.2 times its size, on 94% of the sign.
      expect((0.94 * (still.right - still.left)) / 8.2).toBeGreaterThan(12);
      expect(rim.x + 4 < still.left || rim.x - 4 > still.right || rim.y < still.top || rim.y > still.bottom, `rim on ${i}`).toBe(true);
      each.forEach((other, k) => {
        if (k === i) return;
        const o = signBox(end, w, h, other);
        expect(flash.right < o.left || flash.left > o.right || flash.bottom < o.top || flash.top > o.bottom, `${i} on ${k}`).toBe(true);
      });
    });
    // Up the left, over the top, down the right.
    const middle = each.map((s) => px(end, w, h, s));
    for (let i = 1; i < n; i++) {
      const [a, b] = [middle[i - 1], middle[i]] as [{ x: number; y: number }, { x: number; y: number }];
      if (Math.abs(a.x - b.x) < 5) expect(b.y < a.y).toBe(b.x < w / 2);
      else expect(b.x).toBeGreaterThan(a.x);
    }
  });
});

describe('the flash', () => {
  it('each sign has one, as the ball passes its point of the arc, about every 0.44 s and one at a time', () => {
    const n = SIGNS.most;
    const seconds = (level: number): number => (level / RIM_LEVEL) * SLOW_SECONDS;
    for (let i = 0; i < n; i++) {
      const s = signAt(i, n);
      expect(s.flight).toBe(passAt(i, n));
      for (const k of ['x', 'y', 'z'] as const) expect(ballInFlight(s.flight)[k]).toBeCloseTo(s.on[k], 9);
      expect(seconds(s.flight)).toBeCloseTo(0.4375 * (i + 1), 9);
      expect(signLevel(i, n, s.flight, 1)).toBe(0);
      expect(signFlash(i, n, passAt(i + 1, n))).toBe(1);
      expect(signLevel(i, n, passAt(i + 1, n), 1)).toBe(1);
    }
  });
});

describe('skip, back and reduced motion', () => {
  it('skip lands at once on the standing view, from every beat', async () => {
    for (const t of [0.05, 0.6, 1.5, 2.8, 3.5, 5, 7.4]) {
      const r = await rig();
      const done = r.paths.play('personal', facing('work'));
      await flush();
      await play(r, t);
      r.paths.skipToEnd();
      await done;
      expect(r.scene.last()).toEqual(PLACE_POSES.personal);
      expect(r.scene.levels).toEqual(END_LEVELS);
      expect(r.beats.at(-1)).toMatchObject({ label: 'end' });
      expect(r.clock.listeners()).toBe(0);
    }
  });

  it.each([null, 2, 5])('back, also from the middle of it (%s s): out from the frame on screen, the ball put away in the black, the court as it was', async (after) => {
    const r = await rig();
    if (after !== null) {
      void r.paths.play('personal');
      await flush();
      await play(r, after);
    }
    const seen = after === null ? PLACE_POSES.personal : r.scene.last();
    void r.paths.back('personal', undefined, facing('projects'));
    const frames = await play(r, 1.3);
    expect(distance(seen, (frames[0] as Frame).pose)).toBeLessThan(0.1);
    const start = (frames[0] as Frame).levels;
    const away = frames.findIndex((f) => f.levels['shoot:play'] === 0);
    expect(away).toBeGreaterThan(0);
    // The ball and the arc change only while nothing is lit.
    for (const f of frames.slice(0, away)) for (const l of ['shoot:play', 'shoot:flight']) expect(f.levels[l]).toBeCloseTo(start[l] as number, 9);
    for (const l of LEVELS.filter((x) => !/^(retire|room:move)/.test(x) && !['shoot:play', 'shoot:flight'].includes(x))) expect((frames[away - 1] as Frame).levels[l], l).toBe(0);
    expect(r.scene.last()).toEqual(facing('projects'));
    expect(r.scene.levels).toEqual(COURT_LEVELS);
    expect(r.scene.shown).toEqual([]);
    expect(r.clock.listeners()).toBe(0);
  });

  it('a skip on the way back is black before the ball is put away', async () => {
    const r = await rig();
    void r.paths.back('personal');
    await play(r, 0.1);
    r.paths.skipToEnd();
    const frames = await play(r, 0.3);
    const away = frames.findIndex((f) => f.levels['shoot:play'] === 0);
    expect(away).toBeGreaterThan(0);
    for (const f of frames.slice(0, away)) expect(f.levels['shoot:key']).toBe(0);
    expect(r.scene.last()).toEqual(COURT_POSE);
    expect(r.scene.levels).toEqual(COURT_LEVELS);
  });

  it('reduced motion: one cut in the black, a ball that never moves, and the signs one after the other', async () => {
    const r = await rig({ reducedMotion: true });
    void r.paths.play('personal', facing('work'));
    await flush();
    const frames = await play(r, 2.6);
    const cut = frames.findIndex((f) => f.levels['shoot:flight'] === 1);
    expect(cut / FPS).toBeCloseTo(0.9, 1);
    for (const f of frames.slice(0, cut)) expect(f.pose).toEqual(facing('work'));
    for (const f of frames.slice(cut)) {
      expect(f.pose).toEqual(PLACE_POSES.personal);
      expect(f.levels).toMatchObject({ 'shoot:play': 1, 'shoot:flight': 1 });
    }
    for (const f of frames.slice(cut - 2, cut + 1)) for (const l of ['jumbotron', 'crowd', 'tunnel', 'shoot:key']) expect(f.levels[l], l).toBe(0);
    const n = SIGNS.most;
    const lit = Array.from({ length: n }, (_, i) => frames.findIndex((f) => signLevel(i, n, f.levels['shoot:flight'] ?? 0, f.levels['shoot:key'] ?? 0) > 0.5 && f.t > 0.9));
    for (let i = 1; i < n; i++) expect(lit[i]).toBeGreaterThan(lit[i - 1] as number);
    expect(r.scene.levels).toEqual(END_LEVELS);
    expect(r.beats.map((b) => b.label)).toEqual(LABELS);
    expect(r.scene.shown).toEqual([]);
  });
});

describe('the shot belongs to this moment', () => {
  it.each([false, true])('the intro, the other walk-ins and their ways back leave it at rest (reducedMotion=%s)', async (reducedMotion) => {
    const r = await rig({ reducedMotion });
    const set = r.scene.setLightLevel.bind(r.scene);
    r.scene.setLightLevel = (l, v) => {
      set(l, v);
      if (l.startsWith('shoot:')) expect(v, l).toBe(0);
    };
    void r.paths.playIntro();
    await play(r, 5, 60);
    for (const room of ['projects', 'work', 'research', 'press', 'education'] as const) {
      void r.paths.play(room);
      await play(r, 9.2, 60);
      void r.paths.back(room);
      await play(r, 1.3, 60);
    }
    expect(r.scene.levels).toEqual(COURT_LEVELS);
    for (const l of SHOOT) expect(r.scene.levels[l]).toBe(0);
  });
});

// Runs by itself once scene-dev's half (rig.ts) is merged: a deep link must look exactly like `end`.
const standing = (sceneRig as Record<string, unknown>).STANDING_LIGHT as { personal?: Record<string, number> } | undefined;
// Until rig.ts takes the phone's own standing spot (SHOOT_STAND.endTall), its copy is the first pass's.
const behind = sceneRig.END_FRAMES_TALL.personal?.position.x !== SHOOT_STAND.endTall.x;
describe.skipIf(standing?.personal === undefined || behind)("scene-dev's copy of the end", () => {
  it('END_FRAMES and STANDING_LIGHT are the pose and the light of `end`', () => {
    expect(sceneRig.endFrame('personal', 1280 / 800)).toEqual(PLACE_POSES.personal);
    expect(sceneRig.endFrame('personal', 390 / 844)).toEqual(TALL_POSES.personal);
    for (const [l, v] of Object.entries(standing?.personal ?? {})) expect(v, l).toBe(END_LEVELS[l]);
  });
});
