import { describe, expect, it } from 'vitest';
import { FOLLOW_DIM_MAX, makeFrontDoor, HINT_AFTER } from '../../src/shot/frontdoor';
import { SHOT_TUNING } from '../../src/shot/outcome';
import type { FrontDoorBeat, ShotGesture } from '../../src/types';
import { fakeCanvas, fakeCtx, fakeEnv, recordingBus } from './shot-door-env';

const SWISH: ShotGesture = { angle: 0, power: SHOT_TUNING.idealPower, source: 'pointer' };
const RIM: ShotGesture = { angle: SHOT_TUNING.angleWindow * 0.8, power: SHOT_TUNING.idealPower, source: 'keyboard' };
const MISS: ShotGesture = { angle: -1.2, power: 0.1, source: 'pointer' };

function rgbOf(s: string): [number, number, number] {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(s);
  if (hex) return hex.slice(1, 4).map((v) => Number.parseInt(v, 16)) as [number, number, number];
  const rgba = /^rgba?\((\d+),(\d+),(\d+)/.exec(s);
  if (rgba) return rgba.slice(1, 4).map(Number) as [number, number, number];
  throw new Error(`unexpected colour ${s}`);
}

function setup(reducedMotion = false) {
  const env = fakeEnv();
  const bus = recordingBus();
  const fc = fakeCtx();
  const canvas = fakeCanvas(fc.ctx);
  const door = makeFrontDoor({ bus, reducedMotion }, env);
  door.mount(canvas);
  return { env, bus, fc, canvas, door };
}

describe('front door: events per release', () => {
  it('a swish: one shot:taken, one shot:landed, one shot:made with tries 1, in that order', () => {
    const { env, bus, door } = setup();
    door.release(SWISH);
    expect(bus.events).toEqual([{ name: 'shot:taken', payload: { result: 'swish', tries: 1, misses: 0, source: 'pointer' } }]);
    env.run(4000);
    expect(bus.events.map((e) => e.name)).toEqual(['shot:taken', 'shot:landed', 'shot:made']);
    expect(bus.events[1]!.payload).toEqual({ result: 'swish' });
    expect(bus.events[2]!.payload).toEqual({ tries: 1 });
  });

  it('a rim-in also lands once and makes once', () => {
    const { env, bus, door } = setup();
    door.release(RIM);
    env.run(4000);
    expect(bus.events.map((e) => e.name)).toEqual(['shot:taken', 'shot:landed', 'shot:made']);
    expect(bus.events[1]!.payload).toEqual({ result: 'rim-in' });
  });

  it('a miss lands once, never makes, and the next shot counts tries and misses', () => {
    const { env, bus, door } = setup();
    door.release(MISS);
    env.run(4000);
    expect(bus.events.map((e) => e.name)).toEqual(['shot:taken', 'shot:landed']);
    expect(bus.events[1]!.payload).toEqual({ result: 'miss' });
    door.release(MISS);
    env.run(4000);
    door.release(SWISH);
    env.run(4000);
    expect(bus.events.filter((e) => e.name === 'shot:taken').map((e) => e.payload)).toEqual([
      { result: 'miss', tries: 1, misses: 0, source: 'pointer' },
      { result: 'miss', tries: 2, misses: 1, source: 'pointer' },
      { result: 'swish', tries: 3, misses: 2, source: 'pointer' },
    ]);
    expect(bus.events.at(-1)).toEqual({ name: 'shot:made', payload: { tries: 3 } });
  });

  it('ignores releases while the ball is in the air and after the make', () => {
    const { env, bus, door } = setup();
    door.release(MISS);
    env.run(300);
    door.release(SWISH);
    door.release(SWISH);
    expect(bus.count('shot:taken')).toBe(1);
    env.run(4000);
    door.release(SWISH);
    env.run(4000);
    expect(bus.count('shot:made')).toBe(1);
    const before = bus.events.length;
    door.release(SWISH);
    door.aim(SWISH);
    env.run(4000);
    expect(bus.events.length).toBe(before);
  });

  it('fires landed then made in order even when one long frame skips past both', () => {
    const { env, bus, door } = setup();
    door.release(SWISH);
    env.run(3000, 3000);
    expect(bus.events.map((e) => e.name)).toEqual(['shot:taken', 'shot:landed', 'shot:made']);
  });

  it('shot:made fires on the frame the ball drops through the net, after landing', () => {
    const { env, bus, door } = setup();
    const start = env.time;
    door.release(SWISH);
    const at: Record<string, number> = {};
    const orig = bus.emit.bind(bus);
    bus.emit = ((name: never, payload: never) => {
      at[name] = env.time - start;
      orig(name, payload);
    }) as typeof bus.emit;
    env.run(4000);
    expect(at['shot:landed']!).toBeGreaterThan(800);
    expect(at['shot:made']!).toBeGreaterThan(at['shot:landed']!);
    expect(at['shot:made']! - at['shot:landed']!).toBeLessThan(400);
  });

  it('does nothing before mount', () => {
    const env = fakeEnv();
    const bus = recordingBus();
    const door = makeFrontDoor({ bus, reducedMotion: false }, env);
    door.release(SWISH);
    door.aim(SWISH);
    expect(bus.events).toEqual([]);
    expect(env.rafCalls).toBe(0);
  });
});

describe('front door: on-demand frames', () => {
  it('draws the idle frame at mount without scheduling any frame, then stays idle for 2 s', () => {
    const { env, fc } = setup();
    expect(fc.calls.get('fillRect')).toBeGreaterThan(0);
    expect(env.rafCalls).toBe(0);
    expect(env.run(2000)).toBe(0);
    expect(env.rafCalls).toBe(0);
  });
  it('an aim update costs one frame, coalesced, and then the loop stops', () => {
    const { env, door } = setup();
    door.aim(SWISH);
    door.aim({ ...SWISH, angle: 0.1 });
    door.aim(null);
    expect(env.rafCalls).toBe(1);
    expect(env.run(2000)).toBe(1);
    expect(env.rafCalls).toBe(1);
  });
  it('stops scheduling frames once the flight and the feel settle', () => {
    const { env, door } = setup();
    door.release(MISS);
    env.run(6000);
    const calls = env.rafCalls;
    expect(env.run(2000)).toBe(0);
    expect(env.rafCalls).toBe(calls);
  });
});

describe('front door: resize', () => {
  it('redraws at once at 390x844 and 844x390, with the DPR capped at 2', () => {
    const { env, fc, canvas, door } = setup();
    expect(canvas.width).toBe(780);
    expect(canvas.height).toBe(1688);
    const before = fc.calls.get('fillRect') ?? 0;
    canvas.clientWidth = 844;
    canvas.clientHeight = 390;
    door.resize();
    expect(canvas.width).toBe(1688);
    expect(canvas.height).toBe(780);
    expect(fc.calls.get('fillRect')!).toBeGreaterThan(before);
    expect(env.rafCalls).toBe(0);
  });
  it('follows the canvas box through the observer', () => {
    const { env, canvas } = setup();
    canvas.clientWidth = 1280;
    canvas.clientHeight = 800;
    env.dprValue = 1;
    env.resizeCb?.();
    expect(canvas.width).toBe(1280);
    expect(canvas.height).toBe(800);
  });
});

describe('front door: stills, follow-through and drawing rules', () => {
  const beats: FrontDoorBeat[] = ['idle', 'aim', 'flight', 'rim', 'swish', 'miss', 'hint'];
  it('draws every beat and every follow-through step without text, green or frames', () => {
    const { env, fc, door } = setup();
    for (const b of beats) door.stage(b);
    for (const p of [0, 0.25, 0.5, 0.75, 1, -1, 2, Number.NaN]) door.followThrough(p);
    expect(fc.calls.get('fillText') ?? 0).toBe(0);
    expect(fc.calls.get('strokeText') ?? 0).toBe(0);
    expect(env.rafCalls).toBe(0);
    expect(fc.styles.size).toBeGreaterThan(4);
    for (const s of fc.styles) {
      const [r, g, b] = rgbOf(s);
      // No green: green never dominates both red and blue.
      expect(g > r && g > b, s).toBe(false);
    }
  });
  it('the follow-through end frame is not flat black: the ball, net and lines still draw under a light dim', () => {
    expect(FOLLOW_DIM_MAX).toBeLessThanOrEqual(0.5);
    const { fc, door } = setup();
    fc.calls.clear();
    fc.styles.clear();
    door.followThrough(1);
    expect(fc.calls.get('arc') ?? 0).toBeGreaterThan(0); // the ball
    expect(fc.calls.get('stroke') ?? 0).toBeGreaterThan(2); // floor lines, net, seams
    const blacks = [...fc.styles].filter((c) => c.startsWith('rgba(0,0,0,')).map((c) => Number(c.slice(11, -1)));
    expect(blacks).toContain(FOLLOW_DIM_MAX); // the dim layer
    expect(Math.max(...blacks)).toBeLessThan(0.7); // nothing near-opaque black over the frame (seams are 0.6)
  });
  it('stills and the follow-through are deterministic', () => {
    const a = setup();
    const b = setup();
    a.door.stage('swish');
    b.env.time += 12345;
    b.door.stage('swish');
    expect([...a.fc.calls]).toEqual([...b.fc.calls]);
    a.door.followThrough(0.5);
    b.door.followThrough(0.5);
    expect([...a.fc.calls]).toEqual([...b.fc.calls]);
  });
  it(`draws the ghost arc only after ${HINT_AFTER} misses`, () => {
    const { env, fc, door } = setup();
    const dashes = () => fc.calls.get('setLineDash') ?? 0;
    for (let i = 0; i < HINT_AFTER - 1; i++) {
      door.release(MISS);
      env.run(4000);
    }
    door.aim(null);
    env.run(100);
    expect(dashes()).toBe(0);
    door.release(MISS);
    env.run(4000);
    expect(dashes()).toBeGreaterThan(0);
  });
  it('a release after a still goes back to the live view', () => {
    const { env, bus, door } = setup();
    door.stage('hint');
    door.release(SWISH);
    env.run(4000);
    expect(bus.count('shot:made')).toBe(1);
  });
  it('dispose stops frames and further events', () => {
    const { env, bus, door } = setup();
    door.release(SWISH);
    door.dispose();
    env.run(4000);
    expect(bus.events.map((e) => e.name)).toEqual(['shot:taken']);
    expect(env.resizeCb).toBeNull();
  });
});
