// The one place that touches the scene's camera, lights and the door. Timelines tween a desired
// state; the per-frame step on gsap.ticker eases the real camera toward the desired pose with
// frame-rate-independent smoothing, then pushes pose, lights and door. Seeks, skips and end frames
// snap (actual = desired) so captures and end frames are exact and nothing slingshots.
import { gsap } from 'gsap';
import type { CameraPose, FrontDoorApi, SceneApi, SceneLighting } from '../types';
import { copyPose, dampPose, lambdaFromHalfLife, type PoseLambdas } from './damp';
import { LEVEL_CHANNELS, LEVELS, LIT, makeState, poseOf, type Level, type PathState } from './track';

export type DirectedScene = Pick<SceneApi, 'setCameraPose' | 'prepareRoom' | 'showPlace'> & SceneLighting;

/** Per-frame time source. dt is in seconds. */
export interface Clock {
  add(fn: (dt: number) => void): void;
  remove(fn: (dt: number) => void): void;
}

/** Longest step the damper and timelines take, so a stalled tab never leaps. */
export const MAX_DT = 0.1;

/** Camera smoothing half-lives in seconds (tune in notes). */
export const DAMP_HALF_LIFE = { position: 0.04, target: 0.04, fov: 0.06 } as const;

export const DAMP_LAMBDAS: PoseLambdas = {
  position: lambdaFromHalfLife(DAMP_HALF_LIFE.position),
  target: lambdaFromHalfLife(DAMP_HALF_LIFE.target),
  fov: lambdaFromHalfLife(DAMP_HALF_LIFE.fov),
};

export function createGsapClock(): Clock {
  const wrapped = new Map<(dt: number) => void, gsap.TickerCallback>();
  return {
    add(fn) {
      if (wrapped.has(fn)) return;
      const cb: gsap.TickerCallback = (_time, deltaMs) => fn(deltaMs / 1000);
      wrapped.set(fn, cb);
      gsap.ticker.add(cb);
    },
    remove(fn) {
      const cb = wrapped.get(fn);
      if (!cb) return;
      wrapped.delete(fn);
      gsap.ticker.remove(cb);
    },
  };
}

export interface DirectorDeps {
  frontDoor: Pick<FrontDoorApi, 'followThrough'> | null;
  doorLayer: HTMLElement | null;
  clock: Clock;
}

export interface Director {
  /** The scene arrived: later applies reach it, and a pending apply goes out now. */
  attach(scene: DirectedScene): void;
  /** Copies a timeline's state into the desired pose, light levels and door. */
  setDesired(state: PathState, doorOverride?: number): void;
  /** actual = desired, then push everything once (or as soon as the scene arrives). */
  snapAndApply(): void;
  /** Calls `advance(dt)` every frame, then damps and pushes. */
  run(advance: (dt: number) => void): void;
  stop(): void;
  running(): boolean;
  /** For tests and the harness. */
  actual(): CameraPose;
  desired(): CameraPose;
}

export function createDirector(deps: DirectorDeps): Director {
  let scene: DirectedScene | null = null;
  let pending = false;
  let advance: ((dt: number) => void) | null = null;
  const desired: CameraPose = { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -1 }, fov: 75 };
  const actual: CameraPose = copyPose(desired);
  const lit = makeState(desired, LIT);
  const levels = Object.fromEntries(LEVELS.map((l) => [l, lit[LEVEL_CHANNELS[l]]])) as Record<Level, number>;
  const sent = Object.fromEntries(LEVELS.map((l) => [l, Number.NaN])) as typeof levels;
  let door = 1;
  let doorOpacity = 0;
  let sentDoor = Number.NaN;
  let sentOpacity = Number.NaN;

  const push = (): void => {
    // The door is ours from the start; the camera and lights wait for the scene.
    if (door !== sentDoor) {
      sentDoor = door;
      deps.frontDoor?.followThrough(door);
    }
    if (doorOpacity !== sentOpacity && deps.doorLayer) {
      sentOpacity = doorOpacity;
      deps.doorLayer.style.opacity = String(doorOpacity);
    }
    if (!scene) {
      pending = true;
      return;
    }
    pending = false;
    scene.setCameraPose(copyPose(actual));
    for (const l of LEVELS) {
      if (levels[l] === sent[l]) continue;
      sent[l] = levels[l];
      scene.setLightLevel(l, levels[l]);
    }
  };

  const step = (rawDt: number): void => {
    const dt = Math.min(MAX_DT, Math.max(0, Number.isFinite(rawDt) ? rawDt : 0));
    advance?.(dt);
    // advance may finish the path (snap and stop); only damp while still running.
    if (!advance) return;
    dampPose(actual, desired, DAMP_LAMBDAS, dt);
    push();
  };

  return {
    attach(s) {
      scene = s;
      if (pending) push();
    },
    setDesired(state, doorOverride) {
      copyPose(poseOf(state), desired);
      for (const l of LEVELS) levels[l] = state[LEVEL_CHANNELS[l]];
      door = doorOverride ?? state.door;
      doorOpacity = state.doorOpacity;
    },
    snapAndApply() {
      copyPose(desired, actual);
      // Send every level again: someone else may have driven the scene since the last push.
      for (const l of LEVELS) sent[l] = Number.NaN;
      push();
    },
    run(fn) {
      advance = fn;
      deps.clock.add(step);
    },
    stop() {
      advance = null;
      deps.clock.remove(step);
    },
    running: () => advance !== null,
    actual: () => copyPose(actual),
    desired: () => copyPose(desired),
  };
}
