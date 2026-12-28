// Turning the standing visitor's head from one stop to the next (M5). The camera goes round by angle. In a
// room, straight up the room is 0, so it always passes the middle and never the door behind the visitor. On
// the court (M5-C) every turn has a way round: the angle adds up press by press, so it wraps and never turns
// back, and a head that is already turning keeps its speed into the next goal or a walk-in. Every light and
// move is on throughout. Numbers: WALK_TUNING.every.turn. Which place this is does not matter.
import { gsap } from 'gsap';
import type { CameraPose, TurnWay, Vec3 } from '../types';
import { carried, carryFor, lookFrom, lookTo, reach, roundTo, type HeadSpeed, type Start } from './_template';
import type { Director } from './director';
import { LIT, makeState } from './track';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.every.turn;
const DEG = 180 / Math.PI;
/** Seconds either side of now that the head's speed is measured over. */
const MOMENT = 0.001;

export interface Turn {
  /** Turns to `to`. While already turning, `from` is ignored and both calls resolve when the last goal settles. */
  to(to: CameraPose, from: CameraPose, way?: TurnWay): Promise<void>;
  active(): boolean;
  /** Where the head is and how fast it goes, for a walk-in to carry on from; null when nothing turns. */
  live(): Start | null;
  /** Lands on the goal now. */
  land(): void;
  /** Lets go where it is. The caller puts the scene in its next state. */
  stop(): void;
}

/** One way there: from, to, and how. */
interface Aim {
  from: CameraPose;
  goal: CameraPose;
  /** Radians from `from` to `goal`, + right; more than a lap after enough presses. */
  round: number;
  /** The speed the head had when this began, and the seconds it takes to lose it. */
  speed: HeadSpeed;
  carry: number;
  time: number;
  duration: number;
  ease: gsap.EaseFunction;
}

interface Run extends Aim {
  done: Promise<void>;
  resolve: () => void;
}

const STILL: HeadSpeed = { yaw: 0, pitch: 0 };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Degrees the head goes round (and up or down) between two poses, the way this module turns. */
function angleBetween(a: CameraPose, b: CameraPose, way?: TurnWay): number {
  const [from, to] = [lookFrom(a.position, a.target), lookFrom(b.position, b.target)];
  return Math.hypot(roundTo(from.yaw, to.yaw, way), to.pitch - from.pitch) * DEG;
}

/** Radians gone round, and the pitch, `time` seconds in. */
function headAt({ from: a, goal: b, round, speed, carry, duration, ease }: Aim, time: number): { yaw: number; pitch: number } {
  const [from, to] = [lookFrom(a.position, a.target), lookFrom(b.position, b.target)];
  const k = ease(Math.min(1, Math.max(0, time / duration)));
  const glide = carried(time, carry);
  return { yaw: round * k + speed.yaw * glide, pitch: mix(from.pitch, to.pitch, k) + speed.pitch * glide };
}

function between(aim: Aim): CameraPose {
  const { from: a, goal: b } = aim;
  const k = aim.ease(aim.time / aim.duration);
  const head = headAt(aim, aim.time);
  const position: Vec3 = { x: mix(a.position.x, b.position.x, k), y: mix(a.position.y, b.position.y, k), z: mix(a.position.z, b.position.z, k) };
  return {
    position,
    target: lookTo(position, lookFrom(a.position, a.target).yaw + head.yaw, head.pitch, mix(reach(a), reach(b), k)),
    fov: mix(a.fov, b.fov, k),
  };
}

/** How fast the head goes now. */
function speedOf(aim: Aim): HeadSpeed {
  const [t0, t1] = [Math.max(0, aim.time - MOMENT), Math.min(aim.duration, aim.time + MOMENT)];
  if (t1 <= t0) return STILL;
  const [a, b] = [headAt(aim, t0), headAt(aim, t1)];
  return { yaw: (b.yaw - a.yaw) / (t1 - t0), pitch: (b.pitch - a.pitch) / (t1 - t0) };
}

/** No visible jump left between two poses. */
function settled(a: CameraPose, b: CameraPose): boolean {
  const { position: p } = a;
  const { position: q } = b;
  return angleBetween(a, b, 'short') < T.settled && Math.abs(a.fov - b.fov) < T.settled && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 0.002;
}

export function createTurn(director: Director, reducedMotion: boolean): Turn {
  let run: Run | null = null;

  function pose(at: CameraPose): void {
    director.setDesired(makeState(at, LIT));
  }

  function now(r: Run): CameraPose {
    return r.time >= r.duration ? r.goal : between(r);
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

  /** How long to turn from `from` to `goal`, and on which curve: as in a room, one step or several. */
  function aim(from: CameraPose, goal: CameraPose, moving: boolean): Aim {
    const angle = angleBetween(from, goal);
    const how = angle <= (moving ? T.step.upToMoving : T.step.upTo) ? T.step : T.far;
    const round = roundTo(lookFrom(from.position, from.target).yaw, lookFrom(goal.position, goal.target).yaw);
    return { from, goal, round, speed: STILL, carry: T.carry.least, time: 0, duration: Math.max(how.seconds, angle / how.speed), ease: gsap.parseEase(how.ease) };
  }

  /** The same with a way round. The next goal counts from the last one, not from where the head is: a press only ever moves it on. */
  function aimRound(from: CameraPose, goal: CameraPose, way: TurnWay, last: Run | null): Aim {
    const yaw = (p: CameraPose): number => lookFrom(p.position, p.target).yaw;
    const pitch = (p: CameraPose): number => lookFrom(p.position, p.target).pitch;
    const left = last === null || way === 'short' ? 0 : last.round - headAt(last, last.time).yaw;
    const start = last === null || way === 'short' ? from : last.goal;
    const round = left + roundTo(yaw(start), yaw(goal), way);
    const angle = Math.hypot(round, pitch(goal) - pitch(from)) * DEG;
    const duration = Math.max(T.far.seconds, angle / T.far.speed);
    const speed = last === null ? STILL : speedOf(last);
    return { from, goal, round, speed, carry: carryFor(round, speed, duration), time: 0, duration, ease: gsap.parseEase(T.far.ease) };
  }

  return {
    to(goal, from, way) {
      if (run !== null) {
        Object.assign(run, way === undefined ? aim(now(run), goal, true) : aimRound(now(run), goal, way, run));
        return run.done;
      }
      if (reducedMotion) {
        pose(goal);
        director.snapAndApply();
        return Promise.resolve();
      }
      let resolve!: () => void;
      const done = new Promise<void>((r) => (resolve = r));
      run = { ...(way === undefined ? aim(from, goal, false) : aimRound(from, goal, way, null)), done, resolve };
      pose(from);
      director.snapAndApply();
      director.run(advance);
      return done;
    },
    active: () => run !== null,
    live: () => (run === null ? null : { pose: now(run), speed: speedOf(run) }),
    land,
    stop,
  };
}
