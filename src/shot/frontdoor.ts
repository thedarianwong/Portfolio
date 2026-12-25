// The game-winner front door (FR-2 to FR-4, FR-25): a lightweight Canvas 2D module, no Three.js.
// It decides at release (outcome.ts), animates a ballistic flight (arc.ts) and draws on demand:
// a frame per aim update, a loop only while the ball flies or the feel settles, nothing at idle.
import type { CreateFrontDoor, FrontDoorApi, FrontDoorBeat, FrontDoorDeps, ShotGesture, ShotOutcome } from '../types';
import { aimArc, buildFlight, DOOR, flightAt, idealArc, missDirection, spinAt, timeAtHeight, type Flight } from './arc';
import { drawDoor, readTokens, type DoorFrame, type DoorTokens, type Surface } from './draw';
import { createFeel, FEEL, REST, type FeelSample } from './feel';
import { decideShot } from './outcome';
import { doorCamera, followBall, followCamera } from './view';

/** Misses before the canvas draws the ghost arc (FR-4; the HTML half is M3-C's). */
export const HINT_AFTER = 5;
export const DPR_CAP = 2;
/** Darkest the follow-through gets at p=1: the ball, net and floor lines still read through it. */
export const FOLLOW_DIM_MAX = 0.45;

/** Browser hooks, swappable in tests. */
export interface DoorEnv {
  raf(cb: () => void): number;
  caf(id: number): void;
  /** Milliseconds, monotonic. */
  now(): number;
  dpr(): number;
  tokens(canvas: HTMLCanvasElement): DoorTokens;
  /** Calls back when the canvas box changes size; returns a stop function. */
  observe(canvas: HTMLCanvasElement, cb: () => void): () => void;
}

export function browserEnv(): DoorEnv {
  return {
    raf: (cb) => requestAnimationFrame(() => cb()),
    caf: (id) => cancelAnimationFrame(id),
    now: () => performance.now(),
    dpr: () => window.devicePixelRatio || 1,
    tokens: (canvas) => readTokens(getComputedStyle(canvas)),
    observe(canvas, cb) {
      if (typeof ResizeObserver === 'undefined') return () => {};
      const ro = new ResizeObserver(() => cb());
      ro.observe(canvas);
      return () => ro.disconnect();
    },
  };
}

type Phase = 'ready' | 'flight' | 'made';
type View = { kind: 'live' } | { kind: 'still'; frame: (s: Surface) => DoorFrame } | { kind: 'follow'; progress: number };

interface Shot {
  flight: Flight;
  power: number;
  start: number;
  landed: boolean;
  made: boolean;
  tries: number;
  dir: { x: number; z: number };
}

const FRONT = { x: 0, z: -1 };
const STAGE_AIM: ShotGesture = { angle: 0.07, power: 0.6, source: 'pointer' };
const STAGE_RIM: ShotGesture = { angle: -0.21, power: 0.6, source: 'pointer' };
const STAGE_MISS: ShotGesture = { angle: 0.05, power: 0.12, source: 'pointer' };

export function makeFrontDoor(deps: FrontDoorDeps, env: DoorEnv): FrontDoorApi {
  const feel = createFeel({ reducedMotion: deps.reducedMotion });
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let tokens: DoorTokens | null = null;
  let stopObserving: (() => void) | null = null;
  const surf: Surface = { width: 1, height: 1, dpr: 1 };
  let phase: Phase = 'ready';
  let view: View = { kind: 'live' };
  let aimG: ShotGesture | null = null;
  let shot: Shot | null = null;
  let tries = 0;
  let misses = 0;
  let rafId: number | null = null;

  const contactDir = (): { x: number; z: number } => shot?.dir ?? FRONT;

  const liveFrame = (now: number): DoorFrame => {
    const sample = feel.sample(now);
    let ballState: DoorFrame['ball'] = { pos: { ...DOOR.release }, spin: 0 };
    if (shot) {
      const t = (now - shot.start) / 1000;
      ballState = { pos: flightAt(shot.flight, t), spin: spinAt(Math.min(t, shot.flight.duration), shot.power) };
    }
    const ready = phase === 'ready';
    return {
      cam: doorCamera(surf.width, surf.height),
      ball: ballState,
      aim: ready && aimG ? aimArc(aimG) : null,
      ghost: ready && misses >= HINT_AFTER ? idealArc() : null,
      feel: sample,
      contactDir: contactDir(),
      dim: 0,
    };
  };

  const followFrame = (progress: number): DoorFrame => {
    const p = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
    const sway = Math.sin(p * Math.PI * 3) * (1 - p) * 0.04;
    return {
      cam: followCamera(p, surf.width, surf.height),
      // The ball keeps falling out of the net as the camera follows it through.
      ball: { pos: followBall(p), spin: -p * 4 },
      aim: null,
      ghost: null,
      feel: { ...REST, netStretch: 0.06 * Math.sin(p * Math.PI) * (1 - p), netSway: sway },
      contactDir: FRONT,
      dim: smooth01((p - 0.72) / 0.28) * FOLLOW_DIM_MAX,
    };
  };

  const draw = (now: number): void => {
    if (!ctx || !tokens) return;
    let frame: DoorFrame;
    if (view.kind === 'still') frame = view.frame(surf);
    else if (view.kind === 'follow') frame = followFrame(view.progress);
    else frame = liveFrame(now);
    drawDoor(ctx, frame, surf, tokens);
  };

  const feedback = (s: Shot, now: number): void => {
    const r = s.flight.result;
    if (r === 'swish') {
      feel.kickNet(1.6, s.dir.x * 0.2, now);
      feel.flash(now);
    } else {
      feel.kickRim(r === 'miss' ? 0.9 : 0.6, now);
      feel.addTrauma(r === 'miss' ? FEEL.trauma.miss : FEEL.trauma.rimIn, now);
    }
  };

  /** Advances the shot to `now`, firing each event once on the frame its moment passes. */
  const update = (now: number): void => {
    if (!shot) return;
    const s = shot;
    const t = (now - s.start) / 1000;
    if (!s.landed && t >= s.flight.landedAt) {
      s.landed = true;
      deps.bus.emit('shot:landed', { result: s.flight.result });
      feedback(s, now);
    }
    if (!s.made && s.flight.madeAt !== null && t >= s.flight.madeAt) {
      s.made = true;
      phase = 'made';
      if (s.flight.result === 'rim-in') feel.kickNet(1.1, s.dir.x * 0.3, now);
      deps.bus.emit('shot:made', { tries: s.tries });
    }
    if (t >= s.flight.duration && s.flight.result === 'miss') {
      misses += 1;
      shot = null;
      phase = 'ready';
    }
  };

  const animating = (now: number): boolean =>
    view.kind === 'live' && ((shot !== null && phase === 'flight') || feel.busy(now));

  const tick = (): void => {
    rafId = null;
    const now = env.now();
    update(now);
    draw(now);
    if (animating(now)) request();
  };

  function request(): void {
    if (rafId === null && ctx) rafId = env.raf(tick);
  }

  const cancel = (): void => {
    if (rafId !== null) env.caf(rafId);
    rafId = null;
  };

  const api: FrontDoorApi = {
    mount(el) {
      api.dispose();
      canvas = el;
      ctx = el.getContext('2d');
      tokens = env.tokens(el);
      stopObserving = env.observe(el, () => api.resize());
      api.resize();
    },

    aim(g) {
      if (phase !== 'ready') return;
      aimG = g;
      view = { kind: 'live' };
      request();
    },

    release(g) {
      if (phase !== 'ready' || !ctx) return;
      tries += 1;
      const outcome: ShotOutcome = decideShot(g, misses);
      const flight = buildFlight(g, outcome);
      shot = {
        flight,
        power: Math.min(1, Math.max(0, Number.isFinite(g.power) ? g.power : 0)),
        start: env.now(),
        landed: false,
        made: false,
        tries,
        dir: outcome.result === 'swish' ? FRONT : missDirection(g),
      };
      phase = 'flight';
      aimG = null;
      view = { kind: 'live' };
      deps.bus.emit('shot:taken', { result: outcome.result, tries, misses, source: g.source });
      request();
    },

    followThrough(progress) {
      cancel();
      view = { kind: 'follow', progress };
      draw(env.now());
    },

    resize() {
      if (!canvas) return;
      const w = canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 0) || 1;
      const h = canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 0) || 1;
      const dpr = Math.min(DPR_CAP, Math.max(1, env.dpr() || 1));
      surf.width = w;
      surf.height = h;
      surf.dpr = dpr;
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      draw(env.now());
    },

    stage(beat) {
      cancel();
      view = { kind: 'still', frame: stageFrame(beat, deps.reducedMotion) };
      draw(env.now());
    },

    dispose() {
      cancel();
      stopObserving?.();
      stopObserving = null;
      canvas = null;
      ctx = null;
    },
  };
  return api;
}

function smooth01(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** Deterministic stills for each beat (dev captures through the lead's debug hook). */
export function stageFrame(beat: FrontDoorBeat, reducedMotion: boolean): (s: Surface) => DoorFrame {
  const base = (s: Surface): DoorFrame => ({
    cam: doorCamera(s.width, s.height),
    ball: { pos: { ...DOOR.release }, spin: 0 },
    aim: null,
    ghost: null,
    feel: REST,
    contactDir: FRONT,
    dim: 0,
  });
  const at = (g: ShotGesture, result: ShotOutcome['result'], t: (f: Flight) => number, feel: FeelSample, dir = missDirection(g)) =>
    (s: Surface): DoorFrame => {
      const f = buildFlight(g, { result, assisted: false });
      const time = t(f);
      return { ...base(s), ball: { pos: flightAt(f, time), spin: spinAt(time, g.power) }, feel, contactDir: dir };
    };
  switch (beat) {
    case 'idle':
      return base;
    case 'aim':
      return (s) => ({ ...base(s), aim: aimArc(STAGE_AIM) });
    case 'flight':
      return at(STAGE_AIM, 'swish', (f) => f.landedAt * 0.55, REST, FRONT);
    case 'rim':
      return at(STAGE_RIM, 'rim-in', (f) => f.landedAt, { ...REST, rimDip: 0.025 });
    case 'swish': {
      const flash = reducedMotion ? 0 : 1;
      return at(
        STAGE_AIM,
        'swish',
        (f) => timeAtHeight(f.segments[0] as Flight['segments'][number], DOOR.rim.y - DOOR.netDepth * 0.5) ?? f.landedAt,
        { ...REST, netStretch: 0.09, flash },
        FRONT,
      );
    }
    case 'miss':
      return at(STAGE_MISS, 'miss', (f) => f.landedAt + 0.14, { ...REST, rimDip: 0.03 });
    case 'hint':
      return (s) => ({ ...base(s), ghost: idealArc() });
  }
}

export const createFrontDoor: CreateFrontDoor = (deps) => makeFrontDoor(deps, browserEnv());
