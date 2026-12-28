// Turning the standing visitor's head from one stop to the next (M5). The camera goes round by angle, with
// straight up the room as 0, so it always passes the middle and never the door behind the visitor. Every
// light and move is on throughout. Numbers: WALK_TUNING.every.turn. Which room this is does not matter.
import { gsap } from 'gsap';
import type { CameraPose, Vec3 } from '../types';
import { lookFrom } from './_template';
import type { Director } from './director';
import { LIT, makeState } from './track';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.every.turn;
const DEG = 180 / Math.PI;

export interface Turn {
  /** Turns to `to`. While already turning, `from` is ignored and both calls resolve when the last goal settles. */
  to(to: CameraPose, from: CameraPose): Promise<void>;
  active(): boolean;
  /** Lands on the goal now. */
  land(): void;
  /** Lets go where it is. The caller puts the scene in its next state. */
  stop(): void;
}

/** One way there: from, to, and how. */
interface Aim {
  from: CameraPose;
  goal: CameraPose;
  time: number;
  duration: number;
  ease: gsap.EaseFunction;
}

interface Run extends Aim {
  done: Promise<void>;
  resolve: () => void;
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const reach = ({ position: p, target: t }: CameraPose): number => Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z);

/** Degrees the head goes round (and up or down) between two poses, the way this module turns. */
function angleBetween(a: CameraPose, b: CameraPose): number {
  const [from, to] = [lookFrom(a.position, a.target), lookFrom(b.position, b.target)];
  return Math.hypot(to.yaw - from.yaw, to.pitch - from.pitch) * DEG;
}

function between(a: CameraPose, b: CameraPose, k: number): CameraPose {
  const [from, to] = [lookFrom(a.position, a.target), lookFrom(b.position, b.target)];
  const [yaw, pitch, far] = [mix(from.yaw, to.yaw, k), mix(from.pitch, to.pitch, k), mix(reach(a), reach(b), k)];
  const position: Vec3 = { x: mix(a.position.x, b.position.x, k), y: mix(a.position.y, b.position.y, k), z: mix(a.position.z, b.position.z, k) };
  const flat = Math.cos(pitch) * far;
  return {
    position,
    target: { x: position.x + Math.sin(yaw) * flat, y: position.y + Math.sin(pitch) * far, z: position.z - Math.cos(yaw) * flat },
    fov: mix(a.fov, b.fov, k),
  };
}

/** No visible jump left between two poses. */
function settled(a: CameraPose, b: CameraPose): boolean {
  const { position: p } = a;
  const { position: q } = b;
  return angleBetween(a, b) < T.settled && Math.abs(a.fov - b.fov) < T.settled && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 0.002;
}

export function createTurn(director: Director, reducedMotion: boolean): Turn {
  let run: Run | null = null;

  function pose(at: CameraPose): void {
    director.setDesired(makeState(at, LIT));
  }

  function now(r: Run): CameraPose {
    return r.time >= r.duration ? r.goal : between(r.from, r.goal, r.ease(r.time / r.duration));
  }

  function stop(): void {
    const r = run;
    if (r === null) return;
    run = null;
    director.stop();
    r.resolve();
  }

  function land(): void {
    if (run === null) return;
    pose(run.goal);
    director.snapAndApply();
    stop();
  }

  function advance(dt: number): void {
    if (run === null) return;
    run.time += dt;
    // The camera trails the turn a little: let it arrive, so the landing never jumps.
    if (run.time >= run.duration && settled(director.actual(), run.goal)) land();
    else pose(now(run));
  }

  /** How long to turn from `from` to `goal`, and on which curve. */
  function aim(from: CameraPose, goal: CameraPose, moving: boolean): Aim {
    const angle = angleBetween(from, goal);
    const how = angle <= (moving ? T.step.upToMoving : T.step.upTo) ? T.step : T.far;
    return { from, goal, time: 0, duration: Math.max(how.seconds, angle / how.speed), ease: gsap.parseEase(how.ease) };
  }

  return {
    to(goal, from) {
      if (run !== null) {
        Object.assign(run, aim(now(run), goal, true));
        return run.done;
      }
      if (reducedMotion) {
        pose(goal);
        director.snapAndApply();
        return Promise.resolve();
      }
      let resolve!: () => void;
      const done = new Promise<void>((r) => (resolve = r));
      run = { ...aim(from, goal, false), done, resolve };
      pose(from);
      director.snapAndApply();
      director.run(advance);
      return done;
    },
    active: () => run !== null,
    land,
    stop,
  };
}
