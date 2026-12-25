// Fake deps for GSAP-in-node path tests: a hand-driven frame clock, a recording scene and door.
import type { Clock, DirectedScene } from '../../src/paths/director';
import { createPathsWithClock } from '../../src/paths/index';
import type { CameraPose, PathApi, RevealLight } from '../../src/types';

export interface FakeClock extends Clock {
  /** Runs `seconds` of frames at `fps`. */
  run(seconds: number, fps?: number): void;
  frame(dt: number): void;
  listeners(): number;
}

export function fakeClock(): FakeClock {
  const fns = new Set<(dt: number) => void>();
  const clock: FakeClock = {
    add: (fn) => void fns.add(fn),
    remove: (fn) => void fns.delete(fn),
    frame(dt) {
      for (const fn of [...fns]) fn(dt);
    },
    run(seconds, fps = 60) {
      const n = Math.round(seconds * fps);
      for (let i = 0; i < n; i++) clock.frame(1 / fps);
    },
    listeners: () => fns.size,
  };
  return clock;
}

export interface FakeScene extends DirectedScene {
  poses: CameraPose[];
  levels: Partial<Record<RevealLight, number>>;
  last(): CameraPose;
}

export function fakeScene(): FakeScene {
  const s: FakeScene = {
    poses: [],
    levels: {},
    setCameraPose(p) {
      s.poses.push(structuredClone(p));
    },
    setLightLevel(l, v) {
      s.levels[l] = v;
    },
    last() {
      const p = s.poses.at(-1);
      if (!p) throw new Error('no pose yet');
      return p;
    },
  };
  return s;
}

export interface Rig {
  paths: PathApi;
  clock: FakeClock;
  scene: FakeScene;
  door: { calls: number[]; followThrough(p: number): void };
  layer: { style: { opacity: string } };
  resolveScene(): Promise<void>;
  rejectScene(err?: unknown): Promise<void>;
}

/** sceneReady: resolve the scene promise before returning. */
export async function rig({ reducedMotion = false, sceneReady = true } = {}): Promise<Rig> {
  const clock = fakeClock();
  const scene = fakeScene();
  let resolve!: (s: DirectedScene) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<DirectedScene>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  const door = {
    calls: [] as number[],
    followThrough(p: number) {
      door.calls.push(p);
    },
  };
  const layer = { style: { opacity: '' } };
  const paths = createPathsWithClock(
    { scene: promise, frontDoor: door, doorLayer: layer as unknown as HTMLElement, reducedMotion },
    clock,
  );
  const r: Rig = {
    paths,
    clock,
    scene,
    door,
    layer,
    async resolveScene() {
      resolve(scene);
      await flush();
    },
    async rejectScene(err = new Error('scene failed')) {
      reject(err);
      await flush();
    },
  };
  if (sceneReady) await r.resolveScene();
  return r;
}

export const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

export const ALL_LIGHTS: RevealLight[] = [
  'house:1', 'house:2', 'house:3', 'house:4', 'jumbotron', 'rafters',
  'sign:projects', 'sign:work', 'sign:research', 'sign:press',
];

/** Angle in degrees between two poses' view directions. */
export function viewAngleDeg(a: CameraPose, b: CameraPose): number {
  const d = (p: CameraPose) => {
    const v = { x: p.target.x - p.position.x, y: p.target.y - p.position.y, z: p.target.z - p.position.z };
    const n = Math.hypot(v.x, v.y, v.z);
    return { x: v.x / n, y: v.y / n, z: v.z / n };
  };
  const u = d(a);
  const v = d(b);
  const dot = Math.min(1, Math.max(-1, u.x * v.x + u.y * v.y + u.z * v.z));
  return (Math.acos(dot) * 180) / Math.PI;
}

export function distance(a: CameraPose, b: CameraPose): number {
  return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, a.position.z - b.position.z);
}
