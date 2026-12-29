// @vitest-environment happy-dom
// The Press Conference's and the Shoot Around's walk-in sound (M5-B2): muted by default, each beat once, the cue times
// of the spec, silent 0.2 s after a skip or on leaving, and one note per interest going up.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudio, type HallAudio } from '../../src/audio/audio';
import { PRESS_CUES, SHOOT_CUES, interestHz, signTime } from '../../src/audio/roomSounds';
import { SLOW_SECONDS, passAt, RIM_LEVEL } from '../../src/paths/roomSets';
import { WALK_TUNING } from '../../src/paths/tuning';
import { FADE_SECONDS, SILENT_BY_SECONDS } from '../../src/audio/walkSounds';
import { createBus } from '../../src/state/events';
import { MUTE_KEY } from '../../src/state/mute';
import { FakeContext, asContext, type FakeNode } from './audioFake';

let audio: HallAudio | null = null;
type Room = 'press' | 'personal';
const PRESS = ['turn', 'pull', 'tunnel', 'hold', 'stairs', 'flash', 'sit', 'question'] as const;
const SHOOT = ['alone', 'dribble', 'stepback', 'release', 'flight', 'swish'] as const;

function setup(opts: { on?: boolean; reducedMotion?: boolean; interests?: number } = {}) {
  if (opts.on !== false) sessionStorage.setItem(MUTE_KEY, '0');
  const bus = createBus();
  const create = vi.fn(() => asContext(new FakeContext()));
  audio = createAudio({ bus, mode: 'motion', createContext: create, reducedMotion: opts.reducedMotion ?? false, interests: opts.interests });
  return { bus, create };
}
const ctx = () => FakeContext.made.at(-1) as FakeContext;
const sources = (): FakeNode[] => ctx().nodes.filter((n) => n.kind === 'osc' || n.kind === 'source');
const beat = (bus: ReturnType<typeof createBus>, room: Room, name: string, skipped = false) => bus.emit('walkin:beat', { room, beat: name, skipped });
const on = async (opts?: Parameters<typeof setup>[0]) => {
  const rig = setup(opts);
  audio?.setMuted(false);
  await vi.dynamicImportSettled();
  return rig;
};
/** Start times of what one beat adds, relative to the beat's own start (0.02 after `now`). */
function starts(bus: ReturnType<typeof createBus>, room: Room, name: string): number[] {
  const before = sources().length;
  beat(bus, room, name);
  return sources().slice(before).map((n) => (n.started ?? 0) - 0.02);
}
const near = (list: number[], t: number) => list.some((s) => Math.abs(s - t) < 1e-6);

beforeEach(() => {
  sessionStorage.clear();
  FakeContext.made = [];
  vi.useFakeTimers();
});
afterEach(() => {
  audio?.dispose();
  audio = null;
  vi.useRealTimers();
});

describe('Press Conference and Shoot Around sound', () => {
  it('muted: nothing is made for either room', async () => {
    const { bus, create } = setup({ on: false });
    for (const b of PRESS) beat(bus, 'press', b);
    for (const b of SHOOT) beat(bus, 'personal', b);
    expect(create).not.toHaveBeenCalled();
    expect(FakeContext.made).toHaveLength(0);
  });

  for (const [room, names] of [['press', PRESS], ['personal', SHOOT]] as const) {
    it(`${room}: every beat plays, and plays once`, async () => {
      const { bus } = await on();
      for (const b of names) {
        const before = sources().length;
        beat(bus, room, b);
        const added = sources().length - before;
        expect(added, b).toBeGreaterThan(0);
        beat(bus, room, b);
        expect(sources().length - before, `${b} twice`).toBe(added);
      }
    });
  }

  it('Press: steps on the stairs, shutters at the flash times, the chair and the tap', async () => {
    const { bus } = await on();
    const stairs = starts(bus, 'press', 'stairs');
    for (const t of PRESS_CUES.stairs.steps) expect(near(stairs, t), `step ${t}`).toBe(true);
    const flash = starts(bus, 'press', 'flash');
    for (const t of PRESS_CUES.flash.shutters) expect(near(flash, t), `shutter ${t}`).toBe(true);
    const sit = starts(bus, 'press', 'sit');
    expect(near(sit, PRESS_CUES.sit.chair)).toBe(true);
    expect(near(sit, PRESS_CUES.sit.tap)).toBe(true);
  });

  it('Press: the shutters never come two at once and at most three in any second', () => {
    const t = PRESS_CUES.flash.shutters;
    for (let i = 1; i < t.length; i++) expect(t[i]! - t[i - 1]!).toBeGreaterThanOrEqual(0.3);
    for (const from of t) expect(t.filter((x) => x >= from && x < from + 1).length).toBeLessThanOrEqual(3);
    expect(t.length).toBeLessThanOrEqual(5);
    expect(t.at(-1)).toBeLessThan(PRESS_CUES.flash.duration);
  });

  it('Press: the murmur is faded out by the end of the question beat, and no beat is longer than the walk', () => {
    const total = PRESS_CUES.turn.duration + PRESS_CUES.pull.duration + PRESS_CUES.tunnel.duration + PRESS_CUES.hold.duration + PRESS_CUES.stairs.duration + PRESS_CUES.flash.duration + PRESS_CUES.sit.duration + PRESS_CUES.question.duration;
    expect(total).toBeLessThan(9);
    expect(PRESS_CUES.question.hush).toBeLessThanOrEqual(PRESS_CUES.question.duration);
  });

  it('Shoot Around: one bounce in the empty hall, two dribbles, a squeak, and the time slowing down', async () => {
    const { bus } = await on();
    expect(near(starts(bus, 'personal', 'alone'), SHOOT_CUES.alone.bounce)).toBe(true);
    const dribble = starts(bus, 'personal', 'dribble');
    for (const t of SHOOT_CUES.dribble.bounces) expect(near(dribble, t), `bounce ${t}`).toBe(true);
    expect(near(starts(bus, 'personal', 'stepback'), SHOOT_CUES.stepback.squeak)).toBe(true);
    // Time slows: a sweep that starts high and ends low.
    const before = sources().length;
    beat(bus, 'personal', 'release');
    const drop = sources().slice(before).find((n) => n.kind === 'osc' && n.frequency.ramps.some((r) => r.to === 70));
    expect(drop).toBeDefined();
  });

  it('Shoot Around: one soft note per interest, each higher than the last, as the ball passes its sign', async () => {
    const { bus } = await on();
    const flight = starts(bus, 'personal', 'flight');
    const n = SHOOT_CUES.interests;
    for (let i = 0; i < n; i++) expect(near(flight, signTime(i, n)), `note ${i}`).toBe(true);
    const hz = Array.from({ length: n }, (_, i) => interestHz(i));
    for (let i = 1; i < n; i++) expect(hz[i]!).toBeGreaterThan(hz[i - 1]!);
    // The notes are spread by about 0.44 s for seven.
    expect(signTime(1, 7) - signTime(0, 7)).toBeCloseTo(0.4375, 3);
    // Every note falls before the swish, which is real speed.
    expect(signTime(n - 1, n)).toBeLessThan(SHOOT_CUES.flight.duration);
  });

  it('Shoot Around: the dribbles hit the floor at 1.5 s and 2.1 s of the moment, and the notes follow passAt', () => {
    const lead = WALK_TUNING.personal.alone.duration;
    expect(SHOOT_CUES.dribble.bounces.map((t) => lead + t)).toEqual([1.5, 2.1].map((t) => expect.closeTo(t, 6)));
    for (const n of [5, 7]) for (let i = 0; i < n; i++) expect(signTime(i, n)).toBeCloseTo((SLOW_SECONDS * passAt(i, n)) / RIM_LEVEL, 9);
    // At seven signs the notes come 0.4375 s apart, from 3.7 s of the moment (alone 1.2 + dribble 1.2 + stepback 0.8 + release 0.5).
    const flightStart = lead + SHOOT_CUES.dribble.duration + SHOOT_CUES.stepback.duration + SHOOT_CUES.release.duration;
    expect(flightStart).toBeCloseTo(3.7, 9);
    expect(flightStart + signTime(0, 7)).toBeCloseTo(3.7 + 0.4375, 9);
  });

  it('Shoot Around: the floor bounces after the net are soft', async () => {
    const { bus } = await on();
    const swish = starts(bus, 'personal', 'swish');
    for (const t of [SHOOT_CUES.swish.bounce, ...SHOOT_CUES.swish.later]) expect(near(swish, t), `bounce ${t}`).toBe(true);
    expect(SHOOT_CUES.swish.later.at(-1)).toBeLessThanOrEqual(WALK_TUNING.personal.swish.duration);
  });

  it('Shoot Around: the number of notes follows the number of interests', async () => {
    const { bus } = await on({ interests: 5 });
    const flight = starts(bus, 'personal', 'flight');
    for (let i = 0; i < 5; i++) expect(near(flight, signTime(i, 5)), `note ${i}`).toBe(true);
    expect(near(flight, signTime(5, 5))).toBe(false);
  });

  it('Shoot Around: the low hum is gone at the swish, and the swish and one bounce follow', async () => {
    const { bus } = await on();
    for (const b of ['alone', 'dribble', 'stepback', 'release', 'flight']) beat(bus, 'personal', b);
    const swish = starts(bus, 'personal', 'swish');
    expect(near(swish, 0.02)).toBe(true);
    expect(near(swish, SHOOT_CUES.swish.bounce)).toBe(true);
    const gone = ctx().nodes.filter((n) => n.kind === 'gain' && n.gain.ramps.some((r) => r.to === 0 && Math.abs(r.at - 0.02 - 0.05) < 1e-6));
    expect(gone.length).toBeGreaterThan(0);
  });

  it('reduced motion shrinks the cue offsets with the beats', async () => {
    const { bus } = await on({ reducedMotion: true });
    expect(near(starts(bus, 'personal', 'alone'), SHOOT_CUES.alone.bounce * 0.25)).toBe(true);
    const sit = starts(bus, 'press', 'sit');
    expect(near(sit, PRESS_CUES.sit.tap * 0.25)).toBe(true);
  });

  for (const how of ['skip', 'interrupted'] as const) {
    it(`${how}: faded in ${FADE_SECONDS} s and silent by ${SILENT_BY_SECONDS} s, in both rooms`, async () => {
      for (const [room, names] of [['press', ['turn', 'pull', 'stairs', 'flash', 'sit']], ['personal', ['alone', 'dribble', 'release', 'flight']]] as const) {
        FakeContext.made = [];
        audio?.dispose();
        const { bus } = await on();
        for (const b of names) beat(bus, room, b);
        ctx().currentTime = 1;
        if (how === 'skip') beat(bus, room, 'end', true);
        else bus.emit('walkin:beat', { room, beat: 'interrupted', skipped: true });
        const fades = ctx().nodes.filter((n) => n.kind === 'gain' && n.gain.ramps.some((r) => r.to === 0 && r.at > 1 && r.at <= 1 + FADE_SECONDS + 1e-9));
        expect(fades.length, room).toBeGreaterThan(0);
        for (const s of sources()) expect(s.stopped ?? 0, `${room} source`).toBeLessThanOrEqual(1 + SILENT_BY_SECONDS + 1e-9);
      }
    });
  }

  it('leaving by Sound Off fades both rooms', async () => {
    const { bus } = await on();
    for (const b of ['alone', 'dribble', 'release']) beat(bus, 'personal', b);
    ctx().currentTime = 2;
    audio?.setMuted(true);
    for (const s of sources()) expect(s.stopped ?? 0).toBeLessThanOrEqual(2 + SILENT_BY_SECONDS + 1e-9);
  });

  it('starting the Shoot Around cuts what the Press Conference is still ringing out', async () => {
    const { bus } = await on();
    for (const b of ['turn', 'pull', 'stairs']) beat(bus, 'press', b);
    ctx().currentTime = 5;
    beat(bus, 'personal', 'alone');
    for (const s of sources().filter((n) => (n.started ?? 0) < 1)) expect(s.stopped ?? 0).toBeLessThanOrEqual(5 + SILENT_BY_SECONDS + 1e-9);
  });
});
