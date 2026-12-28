// The Walk of Fame walk-in (docs/specs/m4-walk-of-fame.md, M4-1): beats and total time, one unbroken
// move with a hidden swap, skip, back, a late or failing room, interruptions, reduced motion, framing.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COURT_POSE, PLACE_POSES } from '../../src/paths/poses';
import { buildBack } from '../../src/paths/_template';
import { buildProjects, WALK_BEATS, WALK_SWAP } from '../../src/paths/projects';
import { poseOf, type PathState, type SwapTimeline } from '../../src/paths/track';
import { WALK_TUNING } from '../../src/paths/tuning';
import { frameSlots, HALL_BANNER, PLACE_ORIGIN } from '../../src/scene/layout';
import { stripLit } from '../../src/scene/walk';
import type { CameraPose, Vec3 } from '../../src/types';
import { inTunnel } from './solids';
import { distance, EVERY_LIGHT, flush, inFrame, ndc, pitchDeg, rig, viewAngleDeg, type Rig } from './support';

const LABELS = ['turn', 'pull', 'tunnel', 'hold', 'hit', 'glide', 'crown', 'end'] as const;
const T = WALK_TUNING.projects;
/** Long enough for the whole walk-in when nothing is late. */
const FULL = WALK_BEATS.end + 0.1;
const WIDE = 1280 / 800;
const TALL = 390 / 844;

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

const at = (w: SwapTimeline, t: number): PathState => w.sample(t, t < w.swapAt ? 'before' : 'after');
const speed = (w: SwapTimeline, t: number, side: 'before' | 'after', dt = 0.01): number =>
  distance(poseOf(w.sample(t + dt, side)), poseOf(w.sample(t, side))) / dt;
const SCREENS = [['desktop', WIDE, false], ['phone', TALL, true]] as const;
const dark = (r: Rig): boolean => EVERY_LIGHT.every((l) => r.scene.levels[l] === 0);
const lit = (r: Rig): void => {
  for (const l of EVERY_LIGHT) expect(r.scene.levels[l], l).toBe(1);
};

/** Frames with promise callbacks run between them, as in a browser. */
async function play(r: Rig, seconds: number, fps = 60): Promise<void> {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    r.clock.frame(1 / fps);
    await Promise.resolve();
    await Promise.resolve();
  }
  await flush();
}

/** Follows a promise without leaving it unhandled. */
function track(p: Promise<void>): { state: 'pending' | 'done' | 'failed'; error?: unknown } {
  const t: { state: 'pending' | 'done' | 'failed'; error?: unknown } = { state: 'pending' };
  p.then(() => (t.state = 'done'), (error: unknown) => Object.assign(t, { state: 'failed', error }));
  return t;
}

describe('beats', () => {
  it('labels in order, under 9 s; reduced motion 2.4 s', () => {
    for (const [reduced, max] of [[false, 9], [true, 2.4]] as const) {
      const { tl } = buildProjects(reduced);
      const times = LABELS.map((l) => tl.labels[l] as number);
      expect(Object.keys(tl.labels).sort()).toEqual([...LABELS].sort());
      expect(times[0]).toBe(0);
      for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1] as number);
      expect(tl.duration()).toBeCloseTo(times.at(-1) as number, 9);
      expect(tl.duration()).toBeLessThanOrEqual(max);
    }
    expect(WALK_BEATS.end).toBeLessThan(9);
  });

  it('seek is deterministic in any order, shows the right place, and its end is the standing pose, all lit', async () => {
    const r = await rig();
    const snap = (l: string): string => {
      r.paths.seek('projects', l);
      return JSON.stringify([r.scene.last(), EVERY_LIGHT.map((x) => r.scene.levels[x]), r.scene.shown.at(-1)!.place]);
    };
    const first = LABELS.map(snap);
    expect([...LABELS].reverse().map(snap).reverse()).toEqual(first);
    expect(r.scene.shown.slice(0, 8).map((s) => s.place)).toEqual([...Array<string>(4).fill('court'), ...Array<string>(4).fill('projects')]);
    r.paths.seek('projects', 'end');
    expect(r.scene.last()).toEqual(r.paths.endPose('projects'));
    lit(r);
    r.paths.seek('projects', 'turn');
    expect(r.scene.last()).toEqual(COURT_POSE);
    r.paths.seek('projects', 'hold');
    expect(dark(r)).toBe(true);
  });
});

describe.each(SCREENS)('one move, %s', (_name, _aspect, tall) => {
  const w = buildProjects(false, tall);

  it('only speeds up on the court and only slows down in the hall', () => {
    let prev = 0;
    for (let t = 0; t < w.swapAt - 0.01; t += 0.01) {
      const v = speed(w, t, 'before');
      expect(v, `${t.toFixed(2)} s`).toBeGreaterThanOrEqual(prev - 0.01);
      prev = v;
    }
    prev = Infinity;
    for (let t = w.swapAt; t < WALK_BEATS.end - 0.01; t += 0.01) {
      const v = speed(w, t, 'after');
      expect(v, `${t.toFixed(2)} s`).toBeLessThanOrEqual(prev + 0.01);
      prev = v;
    }
    // Still moving through hit, glide and into crown.
    for (const [beat, min] of [['hit', 7], ['glide', 4], ['crown', 0.3]] as const) expect(speed(w, WALK_BEATS[beat], 'after')).toBeGreaterThan(min);
  });

  it('the speed either side of the swap differs by 15% or less, straight ahead on both', () => {
    const out = speed(w, w.swapAt - 0.01, 'before');
    const into = speed(w, w.swapAt, 'after');
    expect(Math.abs(out - into) / Math.max(out, into)).toBeLessThanOrEqual(0.15);
    for (const [t, side] of [[w.swapAt - 0.01, 'before'], [w.swapAt, 'after']] as const) {
      const [a, b] = [poseOf(w.sample(t, side)), poseOf(w.sample(t + 0.005, side))];
      const step = { x: b.position.x - a.position.x, z: b.position.z - a.position.z };
      const look = { x: a.target.x - a.position.x, z: a.target.z - a.position.z };
      const cos = (step.x * look.x + step.z * look.z) / (Math.hypot(step.x, step.z) * Math.hypot(look.x, look.z));
      expect(cos).toBeGreaterThan(0.999);
    }
  });

  it('the head turns under 150 deg/s, and stays at eye height', () => {
    const dt = 0.005;
    for (let t = 0; t < WALK_BEATS.end - dt; t += dt) {
      const pose = poseOf(at(w, t));
      expect(pose.position.y).toBeCloseTo(1.6, 9);
      if (t < w.swapAt && t + dt >= w.swapAt) continue;
      expect(viewAngleDeg(pose, poseOf(at(w, t + dt))) / dt, `${t.toFixed(3)} s`).toBeLessThan(150);
    }
  });

  it('reaches the mouth on the tunnel beat and is still in the corridor when its lights go', () => {
    const mouth = inTunnel('projects', 0, 1.6, 0);
    /** Metres past the mouth, down the corridor. */
    const inside = (t: number): number => {
      const { position: p } = poseOf(w.sample(t, 'before'));
      const spot = COURT_POSE.position;
      return Math.hypot(p.x - spot.x, p.z - spot.z) - Math.hypot(mouth.x - spot.x, mouth.z - spot.z);
    };
    let through = 0;
    while (through < w.swapAt && inside(through) < 0) through += 0.001;
    expect(Math.abs(through - WALK_BEATS.tunnel)).toBeLessThan(0.1);
    expect(inside(WALK_BEATS.hold)).toBeLessThan(8);
    // Strips are lit in front of the camera all the way down.
    for (let t = through; t < WALK_BEATS.tunnel + T.tunnel.out.at; t += 0.01) {
      const s = w.sample(t, 'before');
      const far = Math.min(1, inside(t) / 8);
      expect(stripLit(far, s.tunnel), `${t.toFixed(2)} s`).toBeGreaterThan(0.9);
      expect(s.tunnel).toBeLessThanOrEqual(0.95);
    }
  });

  it('every light is at 0 from hold to hit, except the court coming back off screen', () => {
    for (let t = WALK_BEATS.hold; t < w.swapAt; t += 0.01) for (const v of lights(w.sample(t, 'before'))) expect(v).toBe(0);
    for (let t = w.swapAt; t < WALK_BEATS.hit; t += 0.01) {
      const s = w.sample(t, 'after');
      expect([s.roomFill, s.roomKey, s.roomRise, s.roomDrape, s.roomSpot1, s.roomSpot2, s.roomSpot3]).toEqual(Array(7).fill(0));
      expect(s.house1).toBe(1);
    }
  });

  it('the hall and the flags come first; the frames light left, right, then the centre', () => {
    const on = (k: 'roomSpot1' | 'roomSpot2' | 'roomSpot3'): number => {
      let t = w.swapAt;
      while (w.sample(t, 'after')[k] < 0.5) t += 0.01;
      return t;
    };
    const order = frameSlots().sort((a, b) => on(`roomSpot${a.spot}`) - on(`roomSpot${b.spot}`));
    expect(order.map((f) => Math.sign(f.x))).toEqual([-1, 1, 0]);
    // Every frame is dark until the key, the columns and the flags are all the way up.
    let t = w.swapAt;
    while (w.sample(t, 'after').roomSpot1 === 0) t += 0.01;
    const s = w.sample(t - 0.01, 'after');
    expect([s.roomKey, s.roomRise, s.roomDrape]).toEqual([1, 1, 1]);
    expect(t - WALK_BEATS.hit).toBeGreaterThan(1.5);
  });
});

const lights = (s: PathState): number[] =>
  Object.entries(s).filter(([k]) => /^(house|jumbotron|rafters|sign|crowd|tunnel|room)/.test(k)).map(([, v]) => v as number);

describe.each(SCREENS)('the black, %s', (_name, aspect, tall) => {
  it('is 0.4 s or less from the last tunnel light in view to the first light in the hall', () => {
    const w = buildProjects(false, tall);
    // The four corridor strips (arena.ts trim): across and height, from 0.2 to 7.8 m inside the mouth.
    const strips = [[-1.2, 3.15], [1.2, 3.15], [-1.9, 0.03], [1.9, 0.03]] as const;
    const seen = (t: number): boolean => {
      const s = w.sample(t, 'before');
      return strips.some(([z, y]) => {
        for (let d = 0.2; d <= 7.8; d += 0.1) {
          if (stripLit(d / 8, s.tunnel) * s.signProjects > 0.05 && inFrame(poseOf(s), aspect, [inTunnel('projects', z, y, d)])) return true;
        }
        return false;
      });
    };
    let last = w.swapAt;
    while (!seen(last)) last -= 0.005;
    let first = w.swapAt;
    while (w.sample(first, 'after').roomKey < 0.05) first += 0.005;
    // The swap itself comes out of the black, so this is what the visitor sees unless the room is late.
    expect(first - last).toBeLessThanOrEqual(0.4);
    expect(first - last).toBeGreaterThan(0.2);
  });
});

describe('the walk on a phone', () => {
  const w = buildProjects(false, true);
  const { x, z, width, top, bottom } = HALL_BANNER;
  const at0 = PLACE_ORIGIN.projects.x;
  const inView = (t: number, bz: number, xs: number[], ys: number[]): boolean =>
    inFrame(poseOf(w.sample(t, 'after')), TALL, [-1, 1].flatMap((side) => xs.flatMap((bx) => ys.map((y) => ({ x: at0 + side * bx, y, z: bz })))));

  it('at least two pairs of flags hang in view, then pass out left and right before the camera settles', () => {
    const passed = z.filter((bz) => {
      let seen = -1;
      for (let t = WALK_BEATS.hit; t < WALK_BEATS.end; t += 0.02) {
        // The middle of both flags' lower edges, once they have mostly unfurled.
        if (w.sample(t, 'after').roomDrape > 0.7 && inView(t, bz, [x], [bottom])) seen = t;
      }
      return seen > WALK_BEATS.hit && seen < WALK_BEATS.crown;
    });
    expect(passed.length).toBeGreaterThanOrEqual(2);
  });

  it('two whole pairs are in view at once for at least 0.8 s of the walk', () => {
    let both = 0;
    for (let t = WALK_BEATS.hit; t < WALK_BEATS.end; t += 0.02) {
      const s = w.sample(t, 'after');
      if (s.roomDrape > 0.9 && z.filter((bz) => inView(t, bz, [x - width / 2, x + width / 2], [top, bottom])).length >= 2) both += 0.02;
    }
    expect(both).toBeGreaterThan(0.8);
  });

  it('is an even walk: at most 5.5 m/s once the hall is lit, still over 2 m/s at the first frame', () => {
    expect(speed(w, WALK_BEATS.hit + 0.5, 'after')).toBeLessThan(5.5);
    expect(speed(w, WALK_BEATS.glide + T.glide.left.at, 'after')).toBeGreaterThan(2);
  });

  it('ends on the same pose as a desktop, which keeps its own move', async () => {
    const [phone, desk] = [await rig({ aspect: TALL }), await rig({ aspect: WIDE })];
    for (const r of [phone, desk]) r.paths.seek('projects', 'end');
    expect(phone.scene.last()).toEqual(desk.scene.last());
    for (const r of [phone, desk]) r.paths.seek('projects', 'glide');
    expect(phone.scene.last()).not.toEqual(desk.scene.last());
  });
});

describe('framing', () => {
  const w = buildProjects(false);
  const pose = (l: keyof typeof WALK_BEATS): CameraPose => poseOf(at(w, WALK_BEATS[l]));

  it('the tunnel mouth is in the middle half of the screen at pull, at both sizes', () => {
    for (const a of [WIDE, TALL]) {
      const q = ndc(pose('pull'), a, inTunnel('projects', 0, 1.6, 0));
      expect(q.depth).toBeGreaterThan(0);
      expect(Math.abs(q.x)).toBeLessThan(0.5);
      expect(Math.abs(q.y)).toBeLessThan(0.5);
    }
  });

  it('the mouth never leaves the frame on the way in, at both sizes', () => {
    for (let t = WALK_BEATS.pull; t < WALK_BEATS.tunnel - 0.3; t += 0.05) {
      for (const a of [WIDE, TALL]) expect(inFrame(poseOf(at(w, t)), a, [inTunnel('projects', 0, 1.6, 0)]), `${t.toFixed(2)} s, aspect ${a.toFixed(2)}`).toBe(true);
    }
  });

  it('all three frames fit fully at end, at both sizes', () => {
    const corners: Vec3[] = frameSlots().flatMap((f) =>
      [-1, 1].flatMap((sx) => [-1, 1].map((sy) => ({ x: PLACE_ORIGIN.projects.x + f.x + (sx * f.width) / 2, y: f.y + (sy * f.height) / 2, z: f.z }))),
    );
    for (const a of [WIDE, TALL]) expect(inFrame(pose('end'), a, corners, 0.05)).toBe(true);
  });

  it('hit looks up at the vault, end stands at eye height', () => {
    expect(pitchDeg(pose('hit'))).toBeGreaterThan(pitchDeg(pose('end')));
    expect(pose('end').position.y).toBe(1.6);
  });
});

describe.each([false, true])('played through (reducedMotion=%s)', (reducedMotion) => {
  it('fires every beat once, swaps once in full black, ends on endPose, all lit, then goes idle', async () => {
    const r = await rig({ reducedMotion });
    const run = track(r.paths.play('projects'));
    await play(r, reducedMotion ? 2.45 : FULL);
    expect(run.state).toBe('done');
    expect(r.beats).toEqual(LABELS.map((label) => ({ id: 'projects', label, skipped: false })));
    expect(r.scene.shown.map((s) => s.place)).toEqual(['projects']);
    for (const l of EVERY_LIGHT) expect(r.scene.shown[0]!.levels[l], l).toBe(0);
    expect(r.scene.last()).toEqual(r.paths.endPose('projects'));
    lit(r);
    expect(r.clock.listeners()).toBe(0);
  });

  it.each(LABELS.slice(0, -1).map((l, i) => [l, i] as const))('skip in %s lands on end within a few frames, through black', async (label, i) => {
    const r = await rig({ reducedMotion });
    const { tl } = buildProjects(reducedMotion);
    const run = track(r.paths.play('projects'));
    await play(r, (tl.labels[label] as number) + 0.05, 120);
    r.paths.skipToEnd();
    r.paths.skipToEnd();
    await play(r, 0.1);
    expect(run.state).toBe('done');
    expect(r.scene.shown.map((s) => s.place)).toEqual(['projects']);
    for (const l of EVERY_LIGHT) expect(r.scene.shown[0]!.levels[l], l).toBe(0);
    expect(r.scene.last()).toEqual(r.paths.endPose('projects'));
    lit(r);
    expect(r.beats).toEqual([...LABELS.slice(0, i + 1).map((l) => ({ id: 'projects', label: l, skipped: false })), { id: 'projects', label: 'end', skipped: true }]);
    expect(r.clock.listeners()).toBe(0);
  });
});

describe('a late or failing room', () => {
  it('waits in black at the swap, then plays on from there', async () => {
    const r = await rig();
    let ready!: () => void;
    r.scene.prepare = () => new Promise((res) => (ready = res));
    const run = track(r.paths.play('projects'));
    await play(r, WALK_SWAP + 3);
    expect(run.state).toBe('pending');
    expect(dark(r)).toBe(true);
    expect(r.scene.shown).toHaveLength(0);
    expect(r.beats.at(-1)!.label).toBe('hold');
    ready();
    await flush();
    await play(r, WALK_BEATS.end - WALK_SWAP + 0.05);
    expect(run.state).toBe('done');
    expect(r.beats).toHaveLength(8);
    expect(r.scene.last()).toEqual(r.paths.endPose('projects'));
  });

  it('the time a swap takes comes out of the black, not on top of it', async () => {
    const r = await rig();
    let shown!: () => void;
    r.scene.show = () => new Promise((res) => (shown = res));
    const run = track(r.paths.play('projects'));
    await play(r, WALK_SWAP + 0.05);
    expect(r.scene.shown).toHaveLength(1);
    // Real time passes with no frames at all, as when a compile blocks the page.
    await new Promise((res) => setTimeout(res, 260));
    shown();
    await flush();
    // The black is used up: the hit is the next frame.
    r.clock.frame(1 / 60);
    expect(r.beats.at(-1)!.label).toBe('hit');
    await play(r, WALK_BEATS.end - WALK_BEATS.hit);
    expect(run.state).toBe('done');
  });

  it('a skip during the wait still lands on end, black until then', async () => {
    const r = await rig();
    let ready!: () => void;
    r.scene.prepare = () => new Promise((res) => (ready = res));
    const run = track(r.paths.play('projects'));
    await play(r, 1);
    r.paths.skipToEnd();
    expect(dark(r)).toBe(true);
    await play(r, 2);
    expect(dark(r)).toBe(true);
    expect(run.state).toBe('pending');
    ready();
    await play(r, 0.05);
    expect(run.state).toBe('done');
    lit(r);
  });

  it('loading fails once: retried, nobody notices', async () => {
    const r = await rig();
    let n = 0;
    r.scene.prepare = () => (n++ === 0 ? Promise.reject(new Error('net')) : Promise.resolve());
    const run = track(r.paths.play('projects'));
    await play(r, FULL);
    expect(run.state).toBe('done');
    expect(r.scene.prepared).toHaveLength(2);
  });

  it('the swap fails once: retried', async () => {
    const r = await rig();
    let n = 0;
    r.scene.show = () => (n++ === 0 ? Promise.reject(new Error('gpu')) : Promise.resolve());
    const run = track(r.paths.play('projects'));
    await play(r, FULL);
    expect(run.state).toBe('done');
    expect(r.scene.shown).toHaveLength(2);
  });

  it('fails twice: rejects in the black, never before it, and goes idle', async () => {
    const r = await rig();
    r.scene.prepare = () => Promise.reject(new Error('net'));
    const run = track(r.paths.play('projects'));
    await play(r, WALK_SWAP - 0.1);
    expect(run.state).toBe('pending');
    await play(r, 1);
    expect(run).toMatchObject({ state: 'failed', error: new Error('net') });
    expect(r.scene.prepared).toHaveLength(2);
    expect(dark(r)).toBe(true);
    expect(r.clock.listeners()).toBe(0);
  });

  it('a scene that is not there yet holds the first frame; nothing plays blind', async () => {
    const r = await rig({ sceneReady: false });
    const run = track(r.paths.play('projects'));
    await play(r, 3);
    expect(r.beats).toHaveLength(0);
    await r.resolveScene();
    await play(r, FULL);
    expect(run.state).toBe('done');
  });
});

describe('interrupted', () => {
  it.each([1, 4.4, 5])("seek('reveal', 'end') at %d s stops the run on the lit court", async (t) => {
    const r = await rig();
    const run = track(r.paths.play('projects'));
    await play(r, t);
    r.paths.seek('reveal', 'end');
    await play(r, 1);
    expect(run.state).toBe('done');
    expect(r.scene.last()).toEqual(COURT_POSE);
    lit(r);
    if (r.scene.shown.length > 0) expect(r.scene.shown.at(-1)!.place).toBe('court');
    expect(r.clock.listeners()).toBe(0);
  });

  it('while the room is still arriving: a late arrival changes nothing', async () => {
    const r = await rig();
    const waiting: Array<() => void> = [];
    r.scene.show = (place) => (place === 'projects' ? new Promise((res) => waiting.push(res)) : Promise.resolve());
    const run = track(r.paths.play('projects'));
    await play(r, 5);
    expect(run.state).toBe('pending');
    r.paths.seek('reveal', 'end');
    expect(r.scene.shown.at(-1)!.place).toBe('court');
    waiting.forEach((f) => f());
    await play(r, 0.5);
    expect(run.state).toBe('done');
    expect(r.scene.last()).toEqual(COURT_POSE);
    lit(r);
  });
});

describe.each([false, true])('back to the court (reducedMotion=%s)', (reducedMotion) => {
  it('0.9 s: dims, swaps in black, lands exactly on the court pose with every light at 1', async () => {
    const r = await rig({ reducedMotion });
    r.paths.seek('projects', 'end');
    const from = r.scene.poses.length;
    const run = track(r.paths.back('projects'));
    await play(r, 0.98);
    expect(run.state).toBe('done');
    expect(WALK_TUNING.every.back.duration).toBeLessThan(1);
    const swap = r.scene.shown.at(-1)!;
    expect(swap.place).toBe('court');
    for (const l of EVERY_LIGHT) expect(swap.levels[l], l).toBe(0);
    expect(r.scene.last()).toEqual(r.paths.endPose('reveal'));
    lit(r);
    expect(r.beats).toHaveLength(0);
    if (reducedMotion) {
      const places = new Set(r.scene.poses.slice(from).map((p) => JSON.stringify(p)));
      expect([...places].sort()).toEqual([JSON.stringify(PLACE_POSES.projects), JSON.stringify(COURT_POSE)].sort());
    }
  });

  it('cut short before the swap: the camera holds, dims and comes up on the court', async () => {
    const r = await rig({ reducedMotion });
    const run = track(r.paths.play('projects'));
    await play(r, 0.5);
    const now = r.scene.last();
    const back = track(r.paths.back('projects'));
    await play(r, 0.2);
    expect(run.state).toBe('done');
    expect(distance(r.scene.last(), now)).toBeLessThan(0.2);
    await play(r, 0.8);
    expect(back.state).toBe('done');
    expect(r.scene.last()).toEqual(COURT_POSE);
    lit(r);
  });

  it('a second back joins the first; a skip lands it', async () => {
    const r = await rig({ reducedMotion });
    const first = r.paths.back('projects');
    await play(r, 0.1);
    expect(r.paths.back('projects')).toBe(first);
    r.paths.skipToEnd();
    await play(r, 0.1);
    await first;
    expect(r.scene.last()).toEqual(COURT_POSE);
    lit(r);
  });
});

describe('back, the other rooms', () => {
  it('the step keeps its speed through the swap', () => {
    const b = buildBack(false, 'projects');
    const [out, into] = [speed(b, b.swapAt - 0.01, 'before'), speed(b, b.swapAt, 'after')];
    expect(Math.abs(out - into) / Math.max(out, into)).toBeLessThanOrEqual(0.15);
  });

  it('cut to the lit court at once', async () => {
    for (const room of ['education', 'personal', 'press'] as const) {
      const r = await rig();
      await r.paths.play(room);
      expect(r.scene.last()).toEqual(r.paths.endPose(room));
      await r.paths.back(room);
      expect(r.scene.shown.map((s) => s.place)).toEqual(['court']);
      expect(r.scene.last()).toEqual(COURT_POSE);
      lit(r);
      expect(r.beats).toHaveLength(0);
    }
  });
});

describe('reduced motion', () => {
  it('the camera never moves on screen: one cut, in full black', async () => {
    const r = await rig({ reducedMotion: true });
    void r.paths.play('projects');
    await play(r, 2.5);
    const cut = r.scene.poses.findIndex((p) => p.position.x < -40);
    // The cut is made in the frame before the hall is shown, with every light at 0.
    expect(r.scene.shown[0]!.poses - cut).toBeLessThanOrEqual(2);
    for (const l of EVERY_LIGHT) expect(r.scene.shown[0]!.levels[l]).toBe(0);
    for (const p of r.scene.poses.slice(0, cut)) expect(p).toEqual(COURT_POSE);
    for (const p of r.scene.poses.slice(cut)) expect(p).toEqual(PLACE_POSES.projects);
  });
});
