// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudio, type HallAudio } from '../../src/audio/audio';
import { createBus } from '../../src/state/events';
import { MUTE_KEY } from '../../src/state/mute';
import { FakeContext, asContext } from './audioFake';

// The first load of the rooms' sound chunk fails; the next unmute must try again.
let failures = 1;
vi.mock('../../src/audio/roomSounds', async (original) => {
  if (failures > 0) {
    failures -= 1;
    throw new Error('chunk failed');
  }
  return original();
});

let audio: HallAudio | null = null;
beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem(MUTE_KEY, '0');
  FakeContext.made = [];
  failures = 1;
});
afterEach(() => {
  audio?.dispose();
  audio = null;
});

describe('a sound chunk that fails to load', () => {
  it('is tried again at the next unmute, and the Locker room then has its sound', async () => {
    const bus = createBus();
    audio = createAudio({ bus, mode: 'motion', createContext: () => asContext(new FakeContext()), reducedMotion: false });
    audio.setMuted(false);
    await vi.dynamicImportSettled();
    const sources = () => (FakeContext.made.at(-1) as FakeContext).nodes.filter((n) => n.kind === 'osc' || n.kind === 'source').length;
    const base = sources();
    bus.emit('walkin:beat', { room: 'work', beat: 'turn', skipped: false });
    expect(sources()).toBe(base); // silent, nothing thrown
    audio.setMuted(true);
    audio.setMuted(false);
    await vi.dynamicImportSettled();
    bus.emit('walkin:beat', { room: 'work', beat: 'turn', skipped: false });
    expect(sources()).toBeGreaterThan(base);
  });
});
