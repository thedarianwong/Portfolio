// The flat state a path timeline tweens, and a builder that keeps seeks deterministic: every
// tween is a fromTo whose start value is the channel's previous value, and tweens on one channel
// never overlap. So the state is a pure function of the timeline's time, whatever was seeked before.
import { gsap } from 'gsap';
import type { CameraPose, RevealLight } from '../types';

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
}

export type Channel = keyof PathState;

export const LIGHT_CHANNELS: Record<RevealLight, Channel> = {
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
};

export const REVEAL_LIGHTS = Object.keys(LIGHT_CHANNELS) as RevealLight[];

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

/** Every light on: the reveal's end and the M2 default. */
export const LIT: Lights = Object.fromEntries(Object.keys(DARK).map((k) => [k, 1]));

export function poseChannels(p: CameraPose): Lights {
  return { px: p.position.x, py: p.position.y, pz: p.position.z, tx: p.target.x, ty: p.target.y, tz: p.target.z, fov: p.fov };
}

export function poseOf(s: PathState): CameraPose {
  return { position: { x: s.px, y: s.py, z: s.pz }, target: { x: s.tx, y: s.ty, z: s.tz }, fov: s.fov };
}

export function makeState(pose: CameraPose, rest: Lights): PathState {
  return { ...(poseChannels(pose) as Pick<PathState, 'px'>), door: 1, doorOpacity: 0, ...DARK, ...rest } as PathState;
}

export interface Track {
  tl: gsap.core.Timeline;
  state: PathState;
  /** Tween `values` from each channel's current value, starting at `at` seconds. */
  to(at: number, values: Lights, duration: number, ease: string): void;
  label(name: string, at: number): void;
  /** Closes the timeline: adds `end` and makes the duration exactly `at`. */
  end(at: number): void;
}

export function createTrack(initial: PathState): Track {
  const state: PathState = { ...initial };
  const current: PathState = { ...initial };
  const busyUntil: Partial<Record<Channel, number>> = {};
  const tl = gsap.timeline({ paused: true });
  return {
    tl,
    state,
    to(at, values, duration, ease) {
      const from: Lights = {};
      for (const key of Object.keys(values) as Channel[]) {
        const busy = busyUntil[key] ?? 0;
        if (at < busy - 1e-9) throw new Error(`track: ${key} overlaps at ${at}s (busy until ${busy}s)`);
        from[key] = current[key];
        current[key] = values[key] as number;
        busyUntil[key] = at + duration;
      }
      tl.fromTo(state, from, { ...values, duration, ease, immediateRender: false, lazy: false }, at);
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
