// The flat state a path timeline tweens, and a builder that keeps seeks deterministic: every
// tween is a fromTo whose start value is the channel's previous value, and tweens on one channel
// never overlap. So the state is a pure function of the timeline's time, whatever was seeked before.
import { gsap } from 'gsap';
import type { CameraPose, PlaceId, RetireLevel, RevealLight, RoomMove, ShootLevel, WalkLight } from '../types';

export interface PathState {
  px: number;
  py: number;
  pz: number;
  tx: number;
  ty: number;
  tz: number;
  fov: number;
  /** FrontDoorApi.followThrough progress, 0..1. */
  door: number;
  /** Door layer opacity, 1 = the 2D door covers the court. */
  doorOpacity: number;
  house1: number;
  house2: number;
  house3: number;
  house4: number;
  jumbotron: number;
  rafters: number;
  signProjects: number;
  signWork: number;
  signResearch: number;
  signPress: number;
  /** Stands fill, 0 empty .. 1 full house. */
  crowd: number;
  /** Walk-in lights (M4): 1 unless a walk-in or a way back is playing. */
  tunnel: number;
  roomFill: number;
  roomKey: number;
  roomRise: number;
  roomDrape: number;
  roomSpot1: number;
  roomSpot2: number;
  roomSpot3: number;
  /** Props that move in a walk-in (M5): 0 before, 1 finished. Never part of the black. */
  move1: number;
  move2: number;
  move3: number;
  /** The rafters jerseys (M5-B1): at RETIRE_REST unless The Retirement or its way back is playing. Never part of the black. */
  retireLeft: number;
  retireRight: number;
  retireMiddle: number;
  retireSpot: number;
  retireRise: number;
  /** Shoot Around (M5-B2): at SHOOT_REST unless it or its way back is playing. Never part of the black. */
  shootKey: number;
  shootPlay: number;
  shootFlight: number;
}

export type Channel = keyof PathState;

export const LIGHT_CHANNELS: Record<RevealLight | WalkLight, Channel> = {
  'house:1': 'house1',
  'house:2': 'house2',
  'house:3': 'house3',
  'house:4': 'house4',
  jumbotron: 'jumbotron',
  rafters: 'rafters',
  'sign:projects': 'signProjects',
  'sign:work': 'signWork',
  'sign:research': 'signResearch',
  'sign:press': 'signPress',
  crowd: 'crowd',
  tunnel: 'tunnel',
  'room:fill': 'roomFill',
  'room:key': 'roomKey',
  'room:rise': 'roomRise',
  'room:drape': 'roomDrape',
  'room:spot:1': 'roomSpot1',
  'room:spot:2': 'roomSpot2',
  'room:spot:3': 'roomSpot3',
};

/** Not lights, so not in BLACK: the way back dims the room, and must not shut the door or restart the tape. */
export const MOVE_CHANNELS: Record<RoomMove, Channel> = { 'room:move:1': 'move1', 'room:move:2': 'move2', 'room:move:3': 'move3' };

/** Neither lights of the black nor a room's: a tunnel walk-in would put the jerseys out while the court is still on screen. */
export const RETIRE_CHANNELS: Record<RetireLevel, Channel> = {
  'retire:left': 'retireLeft',
  'retire:right': 'retireRight',
  'retire:middle': 'retireMiddle',
  'retire:spot': 'retireSpot',
  'retire:rise': 'retireRise',
};

/** The one light, the ball in the hands, and the ball in the air. */
export const SHOOT_CHANNELS: Record<ShootLevel, Channel> = { 'shoot:key': 'shootKey', 'shoot:play': 'shootPlay', 'shoot:flight': 'shootFlight' };

/** Every level the paths drive: the reveal's lights, the walk-ins', their moves, the jerseys and the shot. */
export type Level = RevealLight | WalkLight | RoomMove | RetireLevel | ShootLevel;
export const LEVEL_CHANNELS: Record<Level, Channel> = { ...LIGHT_CHANNELS, ...MOVE_CHANNELS, ...RETIRE_CHANNELS, ...SHOOT_CHANNELS };
export const LEVELS = Object.keys(LEVEL_CHANNELS) as Level[];

/** Dim work light in the dark: every house section at this level (tune in notes). */
export const WORK_LIGHT = 0.1;

export type Lights = Partial<Record<Channel, number>>;

export const DARK: Lights = {
  house1: WORK_LIGHT,
  house2: WORK_LIGHT,
  house3: WORK_LIGHT,
  house4: WORK_LIGHT,
  jumbotron: 0,
  rafters: 0,
  signProjects: 0,
  signWork: 0,
  signResearch: 0,
  signPress: 0,
  crowd: 0,
};

/** Every walk-in light on and every move finished, as after init. The reveal never touches them. */
export const WALK_LIT: Lights = {
  tunnel: 1,
  roomFill: 1,
  roomKey: 1,
  roomRise: 1,
  roomDrape: 1,
  roomSpot1: 1,
  roomSpot2: 1,
  roomSpot3: 1,
  move1: 1,
  move2: 1,
  move3: 1,
};

/** The standing court's jerseys: all three lit and hung, no spotlight. */
export const RETIRE_REST: Lights = { retireLeft: 1, retireRight: 1, retireMiddle: 1, retireSpot: 0, retireRise: 1 };

/** The two moments on the court have a light of their own: off in a black too, but never part of BLACK (the house lights). */
export const SPOTS_OUT: Lights = { retireSpot: 0, shootKey: 0 };

/** The standing court has no shot: the ball lies at the top of the key. */
export const SHOOT_REST: Lights = { shootKey: 0, shootPlay: 0, shootFlight: 0 };

/** Every light on: the reveal's end and the M2 default. */
export const LIT: Lights = Object.fromEntries(Object.values(LIGHT_CHANNELS).map((k) => [k, 1]));

/** Every light at 0: the only state in which a place may be swapped. */
export const BLACK: Lights = Object.fromEntries(Object.values(LIGHT_CHANNELS).map((k) => [k, 0]));

export function poseChannels(p: CameraPose): Lights {
  return { px: p.position.x, py: p.position.y, pz: p.position.z, tx: p.target.x, ty: p.target.y, tz: p.target.z, fov: p.fov };
}

export function poseOf(s: PathState): CameraPose {
  return { position: { x: s.px, y: s.py, z: s.pz }, target: { x: s.tx, y: s.ty, z: s.tz }, fov: s.fov };
}

export function makeState(pose: CameraPose, rest: Lights): PathState {
  return { ...(poseChannels(pose) as Pick<PathState, 'px'>), door: 1, doorOpacity: 0, ...DARK, ...WALK_LIT, ...RETIRE_REST, ...SHOOT_REST, ...rest } as PathState;
}

export interface Track<S extends object = PathState> {
  tl: gsap.core.Timeline;
  state: S;
  /** Tween `values` from each channel's current value, starting at `at` seconds. */
  to(at: number, values: Partial<Record<keyof S, number>>, duration: number, ease: string): void;
  label(name: string, at: number): void;
  /** Closes the timeline: adds `end` and makes the duration exactly `at`. */
  end(at: number): void;
}

/**
 * A timeline that changes place in the black (walk-ins, and the way back). It is a pure function of
 * time and side: up to `swapAt` the visitor is in `from`, after it in `to`. At `swapAt` every light on
 * either side is 0. swapRun.ts plays it.
 */
export interface SwapTimeline {
  tl: gsap.core.Timeline;
  from: PlaceId;
  to: PlaceId;
  swapAt: number;
  /** The place never changes, so nothing loads or swaps. With `swapAt` 0 there is no black either: all of it is `after`. */
  stays?: boolean;
  /** Black until here, so the time a swap takes is taken off the rest of the black. */
  blackUntil: number;
  sample(time: number, side: 'before' | 'after'): PathState;
}

export function createTrack<S extends object = PathState>(initial: S): Track<S> {
  const state: S = { ...initial };
  const current = { ...initial } as Record<keyof S, number>;
  const busyUntil: Partial<Record<keyof S, number>> = {};
  const tl = gsap.timeline({ paused: true });
  return {
    tl,
    state,
    to(at, values, duration, ease) {
      const from: Partial<Record<keyof S, number>> = {};
      for (const key of Object.keys(values) as Array<keyof S>) {
        const busy = busyUntil[key] ?? 0;
        if (at < busy - 1e-9) throw new Error(`track: ${String(key)} overlaps at ${at}s (busy until ${busy}s)`);
        from[key] = current[key];
        current[key] = values[key] as number;
        busyUntil[key] = at + duration;
      }
      tl.fromTo(state, from as gsap.TweenVars, { ...values, duration, ease, immediateRender: false, lazy: false } as gsap.TweenVars, at);
    },
    label(name, at) {
      tl.addLabel(name, at);
    },
    end(at) {
      tl.addLabel('end', at);
      // A no-op at `end` so the duration is exactly `at` even when nothing moves in the last beat.
      tl.call(() => {}, undefined, at);
      if (Math.abs(tl.duration() - at) > 1e-9) throw new Error(`track: tweens run past end (${tl.duration()}s > ${at}s)`);
    },
  };
}

/** Labels in time order; the last is always 'end'. */
export function labelsOf(tl: gsap.core.Timeline): string[] {
  return Object.entries(tl.labels)
    .sort((a, b) => a[1] - b[1])
    .map(([name]) => name);
}
