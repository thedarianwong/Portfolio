// Fake deps for GSAP-in-node path tests: a hand-driven frame clock, a recording scene and door.
import type { Clock, DirectedScene } from '../../src/paths/director';
import { createPathsWithClock } from '../../src/paths/index';
import type { CameraPose, PathApi, PathId, PlaceId, RetireLevel, RevealLight, ShootLevel, RoomMove, Vec3, WalkLight } from '../../src/types';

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
  levels: Partial<Record<RevealLight | WalkLight | RoomMove | RetireLevel | ShootLevel, number>>;
  /** Rooms asked for, in order; `prepare` is what the load does (tests delay or fail it). */
  prepared: PlaceId[];
  prepare: (room: PlaceId) => Promise<void>;
  /** Places asked for, with the levels and the number of poses sent at that moment. */
  shown: Array<{ place: PlaceId; levels: Partial<Record<RevealLight | WalkLight | RoomMove | RetireLevel | ShootLevel, number>>; poses: number }>;
  show: (place: PlaceId) => Promise<void>;
  last(): CameraPose;
}

export function fakeScene(): FakeScene {
  const s: FakeScene = {
    poses: [],
    levels: {},
    prepared: [],
    prepare: () => Promise.resolve(),
    shown: [],
    show: () => Promise.resolve(),
    prepareRoom(room) {
      s.prepared.push(room);
      return s.prepare(room);
    },
    showPlace(place) {
      s.shown.push({ place, levels: { ...s.levels }, poses: s.poses.length });
      return s.show(place);
    },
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
  paths: Required<PathApi>;
  clock: FakeClock;
  scene: FakeScene;
  door: { calls: number[]; followThrough(p: number): void };
  layer: { style: { opacity: string } };
  /** Beats reported through onBeat. */
  beats: Array<{ id: PathId; label: string; skipped: boolean }>;
  resolveScene(): Promise<void>;
  rejectScene(err?: unknown): Promise<void>;
}

/** sceneReady: resolve the scene promise before returning. */
export async function rig({ reducedMotion = false, sceneReady = true, aspect = 16 / 10 } = {}): Promise<Rig> {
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
  const beats: Rig['beats'] = [];
  const paths = createPathsWithClock(
    {
      scene: promise,
      frontDoor: door,
      doorLayer: layer as unknown as HTMLElement,
      reducedMotion,
      onBeat: (id, label, skipped) => void beats.push({ id, label, skipped }),
    },
    clock,
    () => aspect,
  );
  const r: Rig = {
    paths,
    clock,
    scene,
    door,
    layer,
    beats,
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
  'sign:projects', 'sign:work', 'sign:research', 'sign:press', 'crowd',
];

export const WALK_LIGHTS: WalkLight[] = [
  'tunnel', 'room:fill', 'room:key', 'room:rise', 'room:drape', 'room:spot:1', 'room:spot:2', 'room:spot:3',
];

export const EVERY_LIGHT: Array<RevealLight | WalkLight> = [...ALL_LIGHTS, ...WALK_LIGHTS];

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

/** three.js PerspectiveCamera.lookAt projection: NDC x, y (-1..1 is in frame) and depth along the view. */
export function ndc(pose: CameraPose, aspect: number, p: Vec3): { x: number; y: number; depth: number } {
  const f = norm({ x: pose.target.x - pose.position.x, y: pose.target.y - pose.position.y, z: pose.target.z - pose.position.z });
  const r = norm({ x: -f.z, y: 0, z: f.x }); // f x up
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const d = { x: p.x - pose.position.x, y: p.y - pose.position.y, z: p.z - pose.position.z };
  const depth = dot(d, f);
  const t = Math.tan((pose.fov * Math.PI) / 360);
  return { x: dot(d, r) / (depth * t * aspect), y: dot(d, u) / (depth * t), depth };
}

/** Every point in front of the camera and inside the frame, with `margin` NDC to spare. */
export function inFrame(pose: CameraPose, aspect: number, points: Vec3[], margin = 0): boolean {
  return points.every((p) => {
    const q = ndc(pose, aspect, p);
    return q.depth > 0 && Math.abs(q.x) <= 1 - margin && Math.abs(q.y) <= 1 - margin;
  });
}

/** Pitch of the view in degrees, + up. */
export function pitchDeg(p: CameraPose): number {
  const v = { x: p.target.x - p.position.x, y: p.target.y - p.position.y, z: p.target.z - p.position.z };
  return (Math.atan2(v.y, Math.hypot(v.x, v.z)) * 180) / Math.PI;
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function norm(v: Vec3): Vec3 {
  const n = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / n, y: v.y / n, z: v.z / n };
}
