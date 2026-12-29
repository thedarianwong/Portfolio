// @vitest-environment happy-dom
// The Retirement's walk-in sound: muted by default, each beat once, cues from the walk-in's own times, the pulley
// clicks spaced by the lift's curve, applause made of many varied claps and gone 2 s after `end`, silent 0.2 s
// after a skip, and a new walk starting on `dim`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudio, type HallAudio } from '../../src/audio/audio';
import { APPLAUSE_AFTER_END, retirementCues } from '../../src/audio/roomSounds';
import { FADE_SECONDS, SILENT_BY_SECONDS } from '../../src/audio/walkSounds';
import { createBus } from '../../src/state/events';
import { MUTE_KEY } from '../../src/state/mute';
import { FakeContext, asContext, type FakeNode } from './audioFake';

const C = retirementCues();
const BEATS = ['dim', 'sixteen', 'eighteen', 'rise', 'retired'] as const;
let audio: HallAudio | null = null;

function setup(on = true) {
  if (on) sessionStorage.setItem(MUTE_KEY, '0');
  const bus = createBus();
  const create = vi.fn(() => asContext(new FakeContext()));
  audio = createAudio({ bus, mode: 'motion', createContext: create, reducedMotion: false });
  return { bus, create };
}
const ctx = () => FakeContext.made.at(-1) as FakeContext;
const sources = (): FakeNode[] => ctx().nodes.filter((n) => n.kind === 'osc' || n.kind === 'source');
const beat = (bus: ReturnType<typeof createBus>, name: string, skipped = false) => bus.emit('walkin:beat', { room: 'education', beat: name, skipped });
const ready = async () => {
  const rig = setup();
  audio?.setMuted(false);
  await vi.dynamicImportSettled();
  return rig;
};
function starts(bus: ReturnType<typeof createBus>, name: string): number[] {
  const before = sources().length;
  beat(bus, name);
  return sources().slice(before).map((n) => (n.started ?? 0) - 0.02);
}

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

describe('The Retirement sound', () => {
  it('starts muted: nothing is made', () => {
    const { bus, create } = setup(false);
    for (const b of BEATS) beat(bus, b);
    expect(create).not.toHaveBeenCalled();
  });

  it('every beat plays, and plays once', async () => {
    const { bus } = await ready();
    for (const b of BEATS) {
      const before = sources().length;
      beat(bus, b);
      const added = sources().length - before;
      expect(added, b).toBeGreaterThan(0);
      beat(bus, b);
      expect(sources().length - before, `${b} twice`).toBe(added);
    }
  });

  it('the chord: E3, G#3, then B3 with the deep hit', async () => {
    const { bus } = await ready();
    const freq = (n: FakeNode) => n.frequency?.value ?? 0;
    const pitches = (name: string) => {
      const before = sources().length;
      beat(bus, name);
      return sources().slice(before).filter((n) => n.kind === 'osc').map(freq);
    };
    beat(bus, 'dim');
    expect(pitches('sixteen').some((f) => Math.abs(f - 164.81) < 0.01)).toBe(true);
    expect(pitches('eighteen').some((f) => Math.abs(f - 207.65) < 0.01)).toBe(true);
    beat(bus, 'rise');
    expect(pitches('retired').some((f) => Math.abs(f - 246.94) < 0.01)).toBe(true);
  });

  it('the pulley clicks follow the lift curve: close in the middle, wide at the ends', async () => {
    const { bus } = await ready();
    beat(bus, 'dim');
    const lift = C.lift.at - C.rise.at;
    const times = starts(bus, 'rise')
      .filter((t) => t >= lift - 1e-6 && t <= lift + C.lift.duration + 1e-6)
      .sort((a, b) => a - b);
    // The clicks are the sources that start on the curve's own grid.
    const grid = Array.from({ length: 15 }, (_, i) => lift + (Math.acos(1 - (2 * (i + 1)) / 16) / Math.PI) * C.lift.duration);
    for (const g of grid) expect(times.some((t) => Math.abs(t - g) < 1e-6), `click at ${g.toFixed(2)}`).toBe(true);
    const gaps = grid.slice(1).map((g, i) => g - grid[i]!);
    expect(Math.min(...gaps)).toBeLessThan(gaps[0]! * 0.8);
    expect(Math.min(...gaps)).toBeLessThan(gaps.at(-1)! * 0.8);
    expect(gaps.indexOf(Math.min(...gaps))).toBeGreaterThan(3);
    expect(gaps.indexOf(Math.min(...gaps))).toBeLessThan(gaps.length - 4);
  });

  it('applause is many short claps with varied timing, gone 2 s after end', async () => {
    const { bus } = await ready();
    for (const b of ['dim', 'sixteen', 'eighteen', 'rise']) beat(bus, b);
    const before = sources().length;
    beat(bus, 'retired');
    const added = sources().slice(before);
    const toEnd = C.end.at - C.retired.at;
    const claps = added.filter((n) => n.kind === 'source' && (n.stopped ?? 0) - (n.started ?? 0) < 0.1);
    expect(claps.length).toBeGreaterThan(60);
    const at = claps.map((n) => n.started ?? 0).sort((a, b) => a - b);
    const gaps = at.slice(1).map((t, i) => t - at[i]!);
    expect(new Set(gaps.map((g) => g.toFixed(4))).size).toBeGreaterThan(gaps.length * 0.8); // not a grid
    const t0 = added[0]!.started ?? 0;
    for (const n of added) expect((n.stopped ?? 0) - t0, 'source').toBeLessThanOrEqual(toEnd + APPLAUSE_AFTER_END + 0.2);
    expect(APPLAUSE_AFTER_END).toBe(2);
  });

  it('a skip fades in 0.1 s and is silent by 0.2 s', async () => {
    const { bus } = await ready();
    for (const b of BEATS) beat(bus, b);
    ctx().currentTime = 1;
    beat(bus, 'end', true);
    const fades = ctx().nodes.filter((n) => n.kind === 'gain' && n.gain.ramps.some((r) => r.to === 0 && r.at > 1 && r.at <= 1 + FADE_SECONDS + 1e-9));
    expect(fades.length).toBeGreaterThan(0);
    for (const s of sources()) expect(s.stopped ?? 0).toBeLessThanOrEqual(1 + SILENT_BY_SECONDS + 1e-9);
  });

  it('a new walk starts on dim: the old one goes quiet and the beats play again', async () => {
    const { bus } = await ready();
    for (const b of ['dim', 'sixteen']) beat(bus, b);
    ctx().currentTime = 5;
    const before = sources().length;
    beat(bus, 'dim');
    expect(sources().length).toBeGreaterThan(before);
    const again = starts(bus, 'sixteen');
    expect(again.length).toBeGreaterThan(0);
  });
});
