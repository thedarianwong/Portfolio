// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WALK_TUNING } from '../../src/paths/tuning';
import { BRASS_SECONDS, FADE_SECONDS, SILENT_BY_SECONDS } from '../../src/audio/walkSounds';
import { createAudio, type HallAudio } from '../../src/audio/audio';
import { createBus } from '../../src/state/events';
import { MUTE_KEY } from '../../src/state/mute';
import { FakeContext, asContext, type FakeNode } from './audioFake';

const T = WALK_TUNING.projects;
let audio: HallAudio | null = null;

function setup(opts: { mode?: 'motion' | 'simple'; on?: boolean } = {}) {
  if (opts.on !== false) sessionStorage.setItem(MUTE_KEY, '0');
  const bus = createBus();
  const create = vi.fn(() => asContext(new FakeContext()));
  audio = createAudio({ bus, mode: opts.mode ?? 'motion', createContext: create, reducedMotion: false });
  return { bus, create, audio: audio as HallAudio };
}
const ctx = () => FakeContext.made.at(-1) as FakeContext;
const beat = (bus: ReturnType<typeof createBus>, name: string, skipped = false) =>
  bus.emit('walkin:beat', { room: 'projects', beat: name, skipped });
const sources = (): FakeNode[] => ctx().nodes.filter((n) => n.kind === 'osc' || n.kind === 'source');
const trusted = (type: string) => {
  const e = new Event(type, { bubbles: true });
  Object.defineProperty(e, 'isTrusted', { value: true });
  window.dispatchEvent(e);
};
const BEATS = ['turn', 'pull', 'tunnel', 'hold', 'hit', 'glide', 'crown'] as const;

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

describe('walk-in sound, check 14', () => {
  it('muted: no beat creates a context, a node or a sound', async () => {
    const { bus, create } = setup({ on: false });
    for (const b of BEATS) beat(bus, b);
    expect(create).not.toHaveBeenCalled();
    expect(FakeContext.made).toHaveLength(0);
  });

  it('every beat plays, and plays once', async () => {
    const { bus } = setup();
    audio?.setMuted(false);
    await vi.dynamicImportSettled();
    for (const b of BEATS) {
      const before = sources().length;
      beat(bus, b);
      const added = sources().length - before;
      expect(added, b).toBeGreaterThan(0);
      beat(bus, b); // the same event again
      expect(sources().length - before, `${b} twice`).toBe(added);
    }
  });

  it('the frame booms land at the light times from WALK_TUNING', async () => {
    const { bus } = setup();
    audio?.setMuted(false);
    await vi.dynamicImportSettled();
    beat(bus, 'glide');
    const starts = sources().map((n) => n.started ?? -1);
    for (const at of [T.glide.left.at, T.glide.right.at]) {
      expect(starts.some((s) => Math.abs(s - (0.02 + at)) < 1e-6), `boom at ${at}`).toBe(true);
    }
  });

  it('the brass is gone within about 1.5 s of the crown', async () => {
    const { bus } = setup();
    audio?.setMuted(false);
    await vi.dynamicImportSettled();
    beat(bus, 'crown');
    const saws = sources().filter((n) => n.kind === 'osc' && n.type === 'sawtooth' && Math.abs(n.detune.value) === 8);
    const lastBrass = Math.max(...saws.map((n) => n.stopped ?? 0));
    expect(lastBrass).toBeLessThanOrEqual(0.02 + T.crown.centre.at + 0.05 + BRASS_SECONDS + 0.06);
  });

  it('everything runs through a limiter on the way to the master', async () => {
    const { bus } = setup();
    audio?.setMuted(false);
    await vi.dynamicImportSettled();
    beat(bus, 'hit');
    const limiter = ctx().nodes.find((n) => n.kind === 'compressor');
    expect(limiter?.ratio.value).toBeGreaterThanOrEqual(20);
    expect(limiter?.threshold.value).toBeLessThan(0);
  });

  for (const how of ['skip', 'interrupted'] as const) {
    it(`a ${how} fades in ${FADE_SECONDS} s and every source is silent by ${SILENT_BY_SECONDS} s`, async () => {
      const { bus } = setup();
      audio?.setMuted(false);
    await vi.dynamicImportSettled();
      beat(bus, 'turn');
      beat(bus, 'pull');
      ctx().currentTime = 3;
      const busGain = ctx().nodes.find((n) => n.kind === 'gain' && n !== ctx().nodes[0] && n.gain.ramps.length === 0);
      void busGain;
      if (how === 'skip') beat(bus, 'end', true);
      else bus.emit('walkin:beat', { room: 'projects', beat: 'interrupted', skipped: true });
      const fades = ctx().nodes.filter((n) => n.kind === 'gain' && n.gain.ramps.some((r) => r.to === 0 && r.at <= 3 + FADE_SECONDS + 1e-9 && r.at > 3));
      expect(fades.length).toBeGreaterThan(0);
      for (const s of sources()) expect(s.stopped ?? 0, 'source stop').toBeLessThanOrEqual(3 + SILENT_BY_SECONDS + 1e-9);
    });
  }

  it('Sound Off, a hidden tab and simple mode each fade the walk', async () => {
    for (const cause of ['mute', 'hidden', 'simple'] as const) {
      FakeContext.made = [];
      const { bus } = setup();
      audio?.setMuted(false);
    await vi.dynamicImportSettled();
      beat(bus, 'turn');
      beat(bus, 'pull');
      ctx().currentTime = 2;
      if (cause === 'mute') audio?.setMuted(true);
      else if (cause === 'hidden') {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      } else bus.emit('mode:changed', { mode: 'simple' });
      for (const s of sources()) expect(s.stopped ?? 0, cause).toBeLessThanOrEqual(2 + SILENT_BY_SECONDS + 1e-9);
      audio?.dispose();
      audio = null;
    }
  });

  it('switching Sound on mid-walk starts from the next beat', async () => {
    const { bus } = setup({ on: false });
    beat(bus, 'turn');
    expect(FakeContext.made).toHaveLength(0);
    audio?.setMuted(false);
    await vi.dynamicImportSettled();
    expect(sources().filter((n) => n.started !== null && n.kind === 'source').length).toBeLessThanOrEqual(1); // the unlock buffer only
    const before = sources().length;
    beat(bus, 'pull');
    expect(sources().length).toBeGreaterThan(before);
  });

  it('releases its nodes after the walk, soon after a skip and after the hall tail at the end', async () => {
    const { bus } = setup();
    audio?.setMuted(false);
    await vi.dynamicImportSettled();
    beat(bus, 'turn');
    beat(bus, 'end', true);
    vi.advanceTimersByTime(400);
    expect(ctx().nodes.find((n) => n.kind === 'compressor')?.disconnected).toBe(true);
    FakeContext.made = [];
    audio?.dispose();
    audio = null;
    const second = setup();
    second.audio.setMuted(false);
    await vi.dynamicImportSettled();
    beat(second.bus, 'crown');
    beat(second.bus, 'end', false);
    expect(ctx().nodes.find((n) => n.kind === 'compressor')?.disconnected).toBe(false);
    vi.advanceTimersByTime(5200);
    expect(ctx().nodes.find((n) => n.kind === 'compressor')?.disconnected).toBe(true);
  });

  it('the hall tail after a natural end fades in 0.2 s when the visitor leaves, and Sound Off cleans up too', async () => {
    for (const cause of ['leave', 'mute'] as const) {
      FakeContext.made = [];
      const { bus } = setup();
      audio?.setMuted(false);
      await vi.dynamicImportSettled();
      beat(bus, 'crown');
      beat(bus, 'end'); // a natural end: the tail rings on
      ctx().currentTime = 9;
      if (cause === 'leave') bus.emit('walkin:beat', { room: 'projects', beat: 'interrupted', skipped: true });
      else audio?.setMuted(true);
      for (const s of sources()) expect(s.stopped ?? 0, cause).toBeLessThanOrEqual(9 + SILENT_BY_SECONDS + 1e-9);
      vi.advanceTimersByTime(400);
      expect(ctx().nodes.find((n) => n.kind === 'compressor')?.disconnected, cause).toBe(true);
      audio?.dispose();
      audio = null;
    }
  });

  it('a room with no walk-in sound plays nothing, and never the Walk of Fame beats', async () => {
    const { bus } = setup();
    audio?.setMuted(false);
    await vi.dynamicImportSettled();
    const before = sources().length;
    bus.emit('walkin:beat', { room: 'education', beat: 'hit', skipped: false });
    // The Locker room has its own beats: the Walk of Fame's `hit` and `crown` are not among them.
    for (const b of ['hit', 'glide', 'crown']) bus.emit('walkin:beat', { room: 'work', beat: b, skipped: false });
    for (const b of ['hit', 'glide', 'crown']) bus.emit('walkin:beat', { room: 'research', beat: b, skipped: false });
    expect(sources().length).toBe(before);
  });
});

describe('a second interrupted event', () => {
  it('does not cancel the first one\'s clean-up: every node is released', async () => {
    const { bus } = setup();
    audio?.setMuted(false);
    await vi.dynamicImportSettled();
    beat(bus, 'turn');
    beat(bus, 'pull');
    const made = sources().length;
    expect(made).toBeGreaterThan(0);
    bus.emit('walkin:beat', { room: 'projects', beat: 'interrupted', skipped: true });
    bus.emit('walkin:beat', { room: 'projects', beat: 'interrupted', skipped: true });
    vi.advanceTimersByTime(1000);
    const walkNodes = ctx().nodes.slice(1);
    expect(walkNodes.some((n) => n.kind === 'compressor' && n.disconnected)).toBe(true);
  });
});

describe('unlock', () => {
  it('starts when a visitor switches from simple mode to motion with Sound already on', async () => {
    const { bus, create } = setup({ mode: 'simple' });
    trusted('pointerdown');
    expect(create).not.toHaveBeenCalled();
    bus.emit('mode:changed', { mode: 'motion' });
    expect(create).toHaveBeenCalledTimes(1);
    expect(ctx().resumes).toBe(1);
  });
  it('stays silent on that switch while Sound is off', async () => {
    const { bus, create } = setup({ mode: 'simple', on: false });
    bus.emit('mode:changed', { mode: 'motion' });
    expect(create).not.toHaveBeenCalled();
  });
  it("resumes an iOS 'interrupted' context on the next gesture", async () => {
    setup();
    trusted('touchend');
    const c = ctx();
    c.state = 'interrupted' as unknown as FakeContext['state'];
    const before = c.resumes;
    trusted('touchend');
    expect(c.resumes).toBe(before + 1);
  });
});
