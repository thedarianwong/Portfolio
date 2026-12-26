// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MASTER_VOLUME, MUTE_RAMP_SECONDS, createAudio, type HallAudio } from '../../src/audio/audio';
import { MAX_SOUND_SECONDS, playLanded, playWhoosh } from '../../src/audio/sounds';
import { createBus } from '../../src/state/events';
import { MUTE_KEY } from '../../src/state/mute';
import { FakeContext, asContext } from './audioFake';

let audio: HallAudio | null = null;

function gesture(type: 'pointerdown' | 'touchend' | 'keydown', trusted = true) {
  const e = new Event(type, { bubbles: true });
  Object.defineProperty(e, 'isTrusted', { value: trusted });
  window.dispatchEvent(e);
}

function make(mode: 'motion' | 'simple' = 'motion', soundStoredOn = false) {
  if (soundStoredOn) sessionStorage.setItem(MUTE_KEY, '0');
  const bus = createBus();
  const create = vi.fn(() => asContext(new FakeContext()));
  audio = createAudio({ bus, mode, createContext: create });
  return { bus, create };
}
const ctxOf = (): FakeContext => FakeContext.made.at(-1) as FakeContext;
const master = () => ctxOf().nodes.find((n) => n.kind === 'gain') as FakeContext['nodes'][number];

beforeEach(() => {
  sessionStorage.clear();
  FakeContext.made = [];
});
afterEach(() => {
  audio?.dispose();
  audio = null;
});

describe('createAudio (FR-20)', () => {
  it('builds no AudioContext on load, from script-made events, or from a bus event', () => {
    const { bus, create } = make();
    gesture('pointerdown', false);
    gesture('keydown', false);
    bus.emit('shot:taken', { result: 'swish', tries: 1, misses: 0, source: 'pointer' });
    expect(create).not.toHaveBeenCalled();
    expect(audio?.started()).toBe(false);
  });

  it('with sound stored on, creates and resumes the context inside the first trusted pointerdown, touchend or keydown', () => {
    for (const type of ['pointerdown', 'touchend', 'keydown'] as const) {
      FakeContext.made = [];
      const { create } = make('motion', true);
      gesture(type);
      expect(create, type).toHaveBeenCalledTimes(1);
      expect(ctxOf().resumes).toBe(1);
      gesture(type);
      expect(create, type).toHaveBeenCalledTimes(1);
      audio?.dispose();
    }
  });

  it('while muted (the default) no gesture creates or resumes a context', () => {
    const { create } = make();
    for (const type of ['pointerdown', 'touchend', 'keydown'] as const) gesture(type);
    expect(audio?.muted()).toBe(true);
    expect(create).not.toHaveBeenCalled();
    expect(audio?.started()).toBe(false);
  });

  it('setMuted(false) creates and resumes the context, gain never above 0.25', () => {
    const { create } = make();
    audio?.setMuted(false);
    expect(create).toHaveBeenCalledTimes(1);
    expect(ctxOf().resumes).toBe(1);
    expect(master().gain.ramps.at(-1)?.to).toBeLessThanOrEqual(0.25);
    expect(master().gain.ramps.at(-1)?.to).toBe(MASTER_VOLUME);
    audio?.setMuted(false);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('setMuted(false) does not start audio in simple mode', () => {
    const { create } = make('simple');
    audio?.setMuted(false);
    expect(create).not.toHaveBeenCalled();
  });

  it('a context created before muting again stays, and the mute ramps it to 0', () => {
    make('motion', true);
    gesture('pointerdown');
    audio?.setMuted(true);
    expect(master().gain.ramps.at(-1)?.to).toBe(0);
    expect(audio?.started()).toBe(true);
  });

  it('mute ramps the gain to 0 within 50 ms and does not write storage', () => {
    make();
    audio?.setMuted(false);
    audio?.setMuted(true);
    const ramp = master().gain.ramps.at(-1);
    expect(ramp?.to).toBe(0);
    expect(ramp?.at).toBeLessThanOrEqual(MUTE_RAMP_SECONDS + 1e-9);
    // Storing the choice is the sound toggle's job (one writer), not the audio's.
    expect(sessionStorage.getItem(MUTE_KEY)).toBeNull();
    expect(audio?.muted()).toBe(true);
  });

  it('a new tab (empty storage) starts muted; a stored unmute survives a reload', () => {
    sessionStorage.setItem(MUTE_KEY, '0');
    make();
    expect(audio?.muted()).toBe(false);
    audio?.dispose();
    sessionStorage.clear();
    make();
    expect(audio?.muted()).toBe(true);
  });

  it('plays nothing while muted, then a whoosh on shot:taken and sound on shot:landed once unmuted', () => {
    const { bus, create } = make();
    gesture('pointerdown');
    bus.emit('shot:taken', { result: 'swish', tries: 1, misses: 0, source: 'pointer' });
    bus.emit('shot:landed', { result: 'swish' });
    expect(create).not.toHaveBeenCalled();
    audio?.setMuted(false);
    const before = ctxOf().nodes.length;
    bus.emit('shot:taken', { result: 'swish', tries: 1, misses: 0, source: 'pointer' });
    const afterTaken = ctxOf().nodes.length;
    expect(afterTaken).toBeGreaterThan(before);
    bus.emit('shot:landed', { result: 'rim-in' });
    expect(ctxOf().nodes.length).toBeGreaterThan(afterTaken);
  });

  it('is suspended in simple mode and does not start there; switching modes suspends and resumes', () => {
    const simple = make('simple');
    gesture('pointerdown');
    expect(simple.create).not.toHaveBeenCalled();
    audio?.dispose();

    const { bus } = make('motion', true);
    gesture('pointerdown');
    const c = ctxOf();
    bus.emit('mode:changed', { mode: 'simple' });
    expect(c.suspends).toBe(1);
    audio?.setMuted(false);
    const n = c.nodes.length;
    bus.emit('shot:taken', { result: 'swish', tries: 1, misses: 0, source: 'pointer' });
    expect(c.nodes.length).toBe(n);
    bus.emit('mode:changed', { mode: 'motion' });
    expect(c.resumes).toBe(2);
  });

  it('suspends when the tab is hidden and resumes when it returns', () => {
    make('motion', true);
    gesture('pointerdown');
    const c = ctxOf();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(c.suspends).toBe(1);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(c.resumes).toBe(2);
  });

  it('a browser without Web Audio stays silent without throwing', () => {
    const bus = createBus();
    audio = createAudio({
      bus,
      createContext: () => {
        throw new Error('no audio');
      },
    });
    expect(() => audio?.setMuted(false)).not.toThrow();
    expect(audio.started()).toBe(false);
  });
});

describe('sounds', () => {
  it('each sound stops within 600 ms of its start, with no node left running', () => {
    const results = ['swish', 'rim-in', 'miss'] as const;
    for (const play of [
      (c: FakeContext) => playWhoosh(asContext(c), c.destination as unknown as AudioNode, 0),
      ...results.map((r) => (c: FakeContext) => playLanded(asContext(c), c.destination as unknown as AudioNode, r, 0)),
    ]) {
      const c = new FakeContext();
      play(c);
      const sources = c.nodes.filter((n) => n.kind === 'osc' || n.kind === 'source');
      expect(sources.length).toBeGreaterThan(0);
      for (const n of sources) {
        expect(n.started).not.toBeNull();
        expect(n.stopped ?? Infinity).toBeLessThanOrEqual(MAX_SOUND_SECONDS);
      }
    }
  });

  it('every envelope starts near silence and stays at or under 0.5 (no harsh clipping)', () => {
    const c = new FakeContext();
    playLanded(asContext(c), c.destination as unknown as AudioNode, 'rim-in', 0);
    for (const g of c.nodes.filter((n) => n.kind === 'gain')) {
      expect(g.gain.value).toBeLessThan(0.001);
      for (const r of g.gain.ramps) expect(r.to).toBeLessThanOrEqual(0.5);
    }
  });
});
