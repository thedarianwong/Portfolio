// @vitest-environment happy-dom
// The Locker room's and Film room's walk-in sound (M5): cue times from WALK_TUNING, each beat once, muted and
// skipped as the Hall of Fame's is, and the projector hum gone within 4 s of `end`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudio, type HallAudio } from '../../src/audio/audio';
import { HUM_AFTER_END } from '../../src/audio/roomSounds';
import { FADE_SECONDS, SILENT_BY_SECONDS } from '../../src/audio/walkSounds';
import { WALK_TUNING } from '../../src/paths/tuning';
import { createBus } from '../../src/state/events';
import { MUTE_KEY } from '../../src/state/mute';
import { FakeContext, asContext, type FakeNode } from './audioFake';

const W = WALK_TUNING.work;
const F = WALK_TUNING.research;
let audio: HallAudio | null = null;

function setup(opts: { on?: boolean; reducedMotion?: boolean } = {}) {
  if (opts.on !== false) sessionStorage.setItem(MUTE_KEY, '0');
  const bus = createBus();
  const create = vi.fn(() => asContext(new FakeContext()));
  audio = createAudio({ bus, mode: 'motion', createContext: create, reducedMotion: opts.reducedMotion ?? false });
  return { bus, create };
}
const ctx = () => FakeContext.made.at(-1) as FakeContext;
const sources = (): FakeNode[] => ctx().nodes.filter((n) => n.kind === 'osc' || n.kind === 'source');
const beat = (bus: ReturnType<typeof createBus>, room: 'work' | 'research', name: string, skipped = false) =>
  bus.emit('walkin:beat', { room, beat: name, skipped });
const on = async (opts?: Parameters<typeof setup>[0]) => {
  const rig = setup(opts);
  audio?.setMuted(false);
  await vi.dynamicImportSettled();
  return rig;
};
/** Start times of the sources one beat adds, relative to the beat's own start (0.02 after `now`). */
function starts(bus: ReturnType<typeof createBus>, room: 'work' | 'research', name: string): number[] {
  const before = sources().length;
  beat(bus, room, name);
  return sources().slice(before).map((n) => (n.started ?? 0) - 0.02);
}
const near = (list: number[], t: number) => list.some((s) => Math.abs(s - t) < 1e-6);

const LOCKER = ['turn', 'pull', 'tunnel', 'hold', 'buzz', 'door', 'locker'] as const;
const FILM = ['turn', 'pull', 'tunnel', 'hold', 'drive', 'layup', 'score', 'freeze', 'reveal'] as const;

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

describe('Locker room and Film room sound', () => {
  it('muted: nothing is made for either room', async () => {
    const { bus, create } = setup({ on: false });
    for (const b of LOCKER) beat(bus, 'work', b);
    for (const b of FILM) beat(bus, 'research', b);
    expect(create).not.toHaveBeenCalled();
    expect(FakeContext.made).toHaveLength(0);
  });

  for (const [room, names] of [['work', LOCKER], ['research', FILM]] as const) {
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

  it('Locker: the buzzes, the clicks and the lamp tick land at the times in WALK_TUNING', async () => {
    const { bus } = await on();
    const buzz = starts(bus, 'work', 'buzz');
    expect(near(buzz, W.buzz.phone.at + 0.1)).toBe(true);
    expect(near(buzz, W.buzz.phone.at + 0.5)).toBe(true);
    const door = starts(bus, 'work', 'door');
    expect(near(door, W.door.swing.at)).toBe(true); // the hinge
    // Steps stop at the door: nothing is played after the last step before the latch, except the hinge.
    expect(Math.max(...door.filter((t) => t < W.door.swing.at - 0.2))).toBeLessThanOrEqual(W.door.step.duration + 1e-6);
    const locker = starts(bus, 'work', 'locker');
    expect(near(locker, W.locker.plate.at + W.locker.plate.duration)).toBe(true); // the solid click, as it lands
    expect(locker.some((t) => t >= W.locker.lampAndJersey.at && t < W.locker.lampAndJersey.at + 0.1)).toBe(true); // the tick
  });

  it('Film: the glass, the net and the whoosh land at the times in WALK_TUNING', async () => {
    const { bus } = await on();
    const drive = starts(bus, 'research', 'drive');
    expect(near(drive, 0.2)).toBe(true);
    expect(near(drive, F.drive.gather.at)).toBe(true);
    const layup = starts(bus, 'research', 'layup');
    expect(near(layup, F.layup.lift.duration)).toBe(true);
    const score = starts(bus, 'research', 'score');
    expect(near(score, 0.02)).toBe(true);
    const reveal = starts(bus, 'research', 'reveal');
    expect(near(reveal, F.reveal.back.at)).toBe(true);
    const whoosh = ctx().nodes.filter((n) => n.kind === 'source').at(-1)!;
    expect((whoosh.stopped ?? 0) - 0.02).toBeLessThanOrEqual(F.reveal.back.duration + 0.1);
  });

  it('Film: the hum is cut in at the freeze and gone within 4 s of end', async () => {
    const { bus } = await on();
    const humStarts = starts(bus, 'research', 'freeze');
    expect(humStarts.length).toBeGreaterThan(0);
    const end = F.freeze.duration + F.reveal.duration;
    const hum = sources().slice(-humStarts.length);
    for (const h of hum) expect((h.stopped ?? 0) - 0.02, 'hum source').toBeLessThanOrEqual(end + 4);
    expect(HUM_AFTER_END).toBeLessThan(4);
    // The hum's own level reaches the floor at the same time the sources stop.
    const fades = ctx().nodes.filter((n) => n.kind === 'gain' && n.gain.ramps.some((r) => r.to <= 0.0001 && r.at - 0.02 <= end + HUM_AFTER_END + 0.01 && r.at - 0.02 > end));
    expect(fades.length).toBeGreaterThan(0);
  });

  it('reduced motion shrinks the cue offsets with the beats', async () => {
    const { bus } = await on({ reducedMotion: true });
    const locker = starts(bus, 'work', 'locker');
    expect(near(locker, (W.locker.plate.at + W.locker.plate.duration) * 0.25)).toBe(true);
  });

  for (const how of ['skip', 'interrupted'] as const) {
    it(`${how}: faded in ${FADE_SECONDS} s and silent by ${SILENT_BY_SECONDS} s, in both rooms`, async () => {
      for (const [room, names] of [['work', ['turn', 'pull', 'buzz', 'door']], ['research', ['turn', 'pull', 'drive', 'layup', 'score', 'freeze']]] as const) {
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

  it('Sound Off during a walk-in fades it', async () => {
    const { bus } = await on();
    for (const b of ['turn', 'pull', 'buzz']) beat(bus, 'work', b);
    ctx().currentTime = 2;
    audio?.setMuted(true);
    for (const s of sources()) expect(s.stopped ?? 0).toBeLessThanOrEqual(2 + SILENT_BY_SECONDS + 1e-9);
  });

  it('starting the Film room cuts what the Locker room is still ringing out', async () => {
    const { bus } = await on();
    for (const b of ['turn', 'pull', 'buzz']) beat(bus, 'work', b);
    ctx().currentTime = 5;
    beat(bus, 'research', 'turn');
    const locker = sources().filter((n) => (n.started ?? 0) < 1);
    for (const s of locker) expect(s.stopped ?? 0).toBeLessThanOrEqual(5 + SILENT_BY_SECONDS + 1e-9);
  });
});
