// Test doubles for the front door: a recording 2D context, a canvas box and a hand-cranked clock.
import { TOKEN_FALLBACK } from '../../src/shot/draw';
import type { DoorEnv } from '../../src/shot/frontdoor';
import type { HallEventName, HallEvents } from '../../src/types';

export interface FakeCtx {
  calls: Map<string, number>;
  styles: Set<string>;
  ctx: CanvasRenderingContext2D;
}

export function fakeCtx(): FakeCtx {
  const calls = new Map<string, number>();
  const styles = new Set<string>();
  const gradient = { addColorStop: (_: number, c: string) => void styles.add(c) };
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        calls.set(key, (calls.get(key) ?? 0) + 1);
        if (key === 'createRadialGradient' || key === 'createLinearGradient') return gradient;
        void args;
        return undefined;
      };
    },
    set(target, key: string, value: unknown) {
      if ((key === 'fillStyle' || key === 'strokeStyle') && typeof value === 'string') styles.add(value);
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { calls, styles, ctx };
}

export function fakeCanvas(ctx: CanvasRenderingContext2D, w = 390, h = 844) {
  return { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement & {
    clientWidth: number;
    clientHeight: number;
  };
}

export interface FakeEnv extends DoorEnv {
  time: number;
  queue: Map<number, () => void>;
  rafCalls: number;
  dprValue: number;
  /** Runs queued frames every `stepMs` until `ms` have passed. Returns frames run. */
  run(ms: number, stepMs?: number): number;
  resizeCb: (() => void) | null;
}

export function fakeEnv(): FakeEnv {
  let id = 0;
  const env: FakeEnv = {
    time: 1000,
    queue: new Map(),
    rafCalls: 0,
    dprValue: 3,
    resizeCb: null,
    raf(cb) {
      env.rafCalls++;
      env.queue.set(++id, cb);
      return id;
    },
    caf(n) {
      env.queue.delete(n);
    },
    now: () => env.time,
    dpr: () => env.dprValue,
    tokens: () => ({ ...TOKEN_FALLBACK }),
    observe(_c, cb) {
      env.resizeCb = cb;
      return () => {
        env.resizeCb = null;
      };
    },
    run(ms, stepMs = 1000 / 60) {
      const end = env.time + ms;
      let frames = 0;
      while (env.time < end) {
        env.time = Math.min(end, env.time + stepMs);
        const due = [...env.queue.entries()];
        env.queue.clear();
        for (const [, cb] of due) {
          frames++;
          cb();
        }
      }
      return frames;
    },
  };
  return env;
}

export function recordingBus() {
  const events: Array<{ name: HallEventName; payload: unknown }> = [];
  return {
    events,
    count: (name: HallEventName) => events.filter((e) => e.name === name).length,
    emit<K extends HallEventName>(name: K, payload: HallEvents[K]) {
      events.push({ name, payload });
    },
  };
}
