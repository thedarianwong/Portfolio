// The Walk of Fame walk-in, "The Induction" (docs/walkins/walk-of-fame/treatment.md): one move from the
// court through the red tunnel into the hall, and the way back. The place swaps in the black. The
// timeline tweens a small rig (how far along the flight, where the eyes are, the lights); sample() turns
// it into the camera and light levels. Every number is in WALK_TUNING.projects (tuning.ts).
import { gsap } from 'gsap';
import type { CameraPose, Vec3 } from '../types';
import { COURT_POSE, HALL_ORIGIN, PLACE_POSES } from './poses';
import { BLACK, createTrack, LIGHT_CHANNELS, LIT, makeState, type Lights, type PathState, type SwapTimeline, type Track } from './track';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.projects;

export type WalkBeat = 'turn' | 'pull' | 'tunnel' | 'hold' | 'hit' | 'glide' | 'crown' | 'end';

const DURATIONS = [
  ['turn', T.turn.duration],
  ['pull', T.pull.duration],
  ['tunnel', T.tunnel.duration],
  ['hold', T.hold.duration],
  ['hit', T.hit.duration],
  ['glide', T.glide.duration],
  ['crown', T.crown.duration],
] as const;

/** Beat times in seconds, summed from the durations. */
export const WALK_BEATS: Record<WalkBeat, number> = (() => {
  const out: Partial<Record<WalkBeat, number>> = {};
  let at = 0;
  for (const [name, duration] of DURATIONS) {
    out[name] = ms(at);
    at += duration;
  }
  out.end = ms(at);
  return out as Record<WalkBeat, number>;
})();

/** When the hall takes the court's place. */
export const WALK_SWAP = ms(WALK_BEATS.hold + T.hold.swapAt);

function ms(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}

// --- The flight over the court ------------------------------------------------------------------------

interface Floor {
  x: number;
  z: number;
}

const CURVE: readonly Floor[] = [{ x: COURT_POSE.position.x, z: COURT_POSE.position.z }, ...T.pull.bend, T.pull.curveEnd];
const CURVE_STEPS = 400;

/** Cubic Bezier on the floor plan. */
function curveAt(u: number): Floor {
  const v = 1 - u;
  const w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
  return CURVE.reduce((sum, p, i) => ({ x: sum.x + p.x * (w[i] as number), z: sum.z + p.z * (w[i] as number) }), { x: 0, z: 0 });
}

/** Metres flown at each step of the curve, so speed follows the ease and not the curve's handles. */
const FLOWN: number[] = [0];
for (let i = 1; i <= CURVE_STEPS; i++) {
  const a = curveAt((i - 1) / CURVE_STEPS);
  const b = curveAt(i / CURVE_STEPS);
  FLOWN.push((FLOWN[i - 1] as number) + Math.hypot(b.x - a.x, b.z - a.z));
}
const CURVE_LENGTH = FLOWN[CURVE_STEPS] as number;

/**
 * Metres inside the mouth on the `tunnel` beat. Not 0 or 0.2: the corridor and its strips start there
 * (arena.ts), and edges lying exactly in the camera's plane can drop out of that one still.
 */
const INSIDE_MOUTH = 0.1;

/**
 * Metres from the standing spot to where the place swaps: as long as it takes for the eased flight to
 * be just inside the tunnel's mouth on the `tunnel` beat, whatever the beats' durations are.
 */
export const FLIGHT_LENGTH = (() => {
  const drift = WALK_BEATS.turn + T.turn.driftAt;
  const share = gsap.parseEase(T.pull.ease)((WALK_BEATS.tunnel - drift) / (WALK_SWAP - drift));
  return (CURVE_LENGTH + (T.pull.curveEnd.x - T.turn.lookAt.x) + INSIDE_MOUTH) / share;
})();

/** Floor position `metres` along the flight: the curve to the mouth, then straight west. */
export function flightAt(metres: number): Floor {
  if (metres >= CURVE_LENGTH) return { x: T.pull.curveEnd.x - (metres - CURVE_LENGTH), z: T.pull.curveEnd.z };
  let lo = 0;
  let hi = CURVE_STEPS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((FLOWN[mid] as number) <= metres) lo = mid;
    else hi = mid;
  }
  const [a, b] = [FLOWN[lo] as number, FLOWN[hi] as number];
  return curveAt((lo + (metres - a) / (b - a)) / CURVE_STEPS);
}

/** Bearing (0 = north, + = right) and pitch (+ = up) from one point to another, in radians. */
function lookFrom(from: Vec3, to: Vec3): { yaw: number; pitch: number } {
  const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
  return { yaw: Math.atan2(x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const COURT_LOOK = lookFrom(COURT_POSE.position, COURT_POSE.target);
/** The look is held this far down the line of sight, so the eyes and the feet smooth alike. */
const LOOK_DISTANCE = 12;

/** Camera, eyes and lights: what the walk-in's timeline tweens. */
interface Rig extends Pick<PathState, 'tunnel' | 'signProjects' | 'roomFill' | 'roomKey' | 'roomRise' | 'roomDrape' | 'roomSpot1' | 'roomSpot2' | 'roomSpot3'> {
  /** 0 the standing spot .. 1 the swap. */
  flight: number;
  /** 0 the court view .. 1 the eyes on the way out. */
  swing: number;
  /** 0 the mouth .. 1 the end of the corridor and beyond. */
  lookOn: number;
  lens: number;
  /** Everything on the court but the red portal. */
  house: number;
  /** The hall move: 0 where the camera comes in .. 1 settled; `runIn` is the tunnel's speed running out. */
  walk: number;
  runIn: number;
  hallLens: number;
  /** The height the eyes aim at on the far wall. */
  lookHeight: number;
}

function courtPose(rig: Rig): CameraPose {
  if (rig.flight === 0 && rig.swing === 0) return { ...COURT_POSE, fov: rig.lens };
  const at = flightAt(rig.flight * FLIGHT_LENGTH);
  const position: Vec3 = { x: at.x, y: COURT_POSE.position.y, z: at.z };
  const [near, far] = [T.turn.lookAt, T.pull.lookOn.to];
  const aim = lookFrom(position, { x: mix(near.x, far.x, rig.lookOn), y: mix(near.y, far.y, rig.lookOn), z: mix(near.z, far.z, rig.lookOn) });
  const yaw = mix(COURT_LOOK.yaw, aim.yaw, rig.swing);
  const pitch = mix(COURT_LOOK.pitch, aim.pitch, rig.swing);
  const flat = Math.cos(pitch) * LOOK_DISTANCE;
  return {
    position,
    target: { x: position.x + Math.sin(yaw) * flat, y: position.y + Math.sin(pitch) * LOOK_DISTANCE, z: position.z - Math.cos(yaw) * flat },
    fov: rig.lens,
  };
}

function hallPose(rig: Rig, tall: boolean): CameraPose {
  const { position: p, target: t } = T.end;
  const runIn = tall ? T.tall.runIn.distance : 0;
  const z = p.z + (T.hit.fromZ - p.z - runIn) * (1 - rig.walk) + runIn * (1 - rig.runIn);
  return {
    position: { x: HALL_ORIGIN.x + p.x, y: HALL_ORIGIN.y + p.y, z: HALL_ORIGIN.z + z },
    target: { x: HALL_ORIGIN.x + t.x, y: HALL_ORIGIN.y + rig.lookHeight, z: HALL_ORIGIN.z + t.z },
    fov: rig.hallLens,
  };
}

const ROOM_LIGHTS = Object.entries(LIGHT_CHANNELS).filter(([light]) => light.startsWith('room:')).map(([, channel]) => channel);
/** The court is lit again once it is off screen, so it is lit when the visitor comes back. */
const COURT_LIT: Lights = Object.fromEntries(Object.keys(LIT).filter((k) => !(ROOM_LIGHTS as string[]).includes(k)).map((k) => [k, 1]));

/** Whether a screen of this shape gets the walk down the carpet (WALK_TUNING.projects.tall). */
export const isTall = (aspect: number): boolean => aspect < T.tall.below;

export function buildProjects(reducedMotion: boolean, tall = false): SwapTimeline {
  const { end } = T;
  const track = createTrack<Rig>({
    flight: 0, swing: 0, lookOn: 0, lens: COURT_POSE.fov, house: 1, signProjects: 1, tunnel: 1,
    // Reduced motion stands still on both sides of the black.
    walk: reducedMotion ? 1 : 0,
    runIn: reducedMotion ? 1 : 0,
    hallLens: tall && !reducedMotion ? T.tall.lens.fov : end.lens,
    lookHeight: reducedMotion ? end.target.y : tall ? T.tall.lookHeight : T.hit.lookHeight,
    roomFill: 0, roomKey: 0, roomRise: 0, roomDrape: 0, roomSpot1: 0, roomSpot2: 0, roomSpot3: 0,
  });
  const beats: Record<WalkBeat, number> = reducedMotion ? T.reduced.beats : WALK_BEATS;
  const swapAt = reducedMotion ? T.reduced.swapAt : WALK_SWAP;
  for (const [name, at] of Object.entries(beats)) if (name !== 'end') track.label(name, at);
  if (reducedMotion) lightsOnly(track, beats);
  else induction(track, beats, swapAt, tall);
  track.end(beats.end);

  return {
    tl: track.tl,
    from: 'court',
    to: 'projects',
    swapAt,
    blackUntil: beats.hit,
    sample(time, side) {
      track.tl.time(time);
      const rig = track.state;
      const { house, signProjects, tunnel, roomFill, roomKey, roomRise, roomDrape, roomSpot1, roomSpot2, roomSpot3 } = rig;
      const room: Lights = { roomFill, roomKey, roomRise, roomDrape: reducedMotion && side === 'after' ? 1 : roomDrape, roomSpot1, roomSpot2, roomSpot3 };
      if (side === 'after') return makeState(hallPose(rig, tall), { ...COURT_LIT, ...room });
      const court: Lights = { ...Object.fromEntries(Object.keys(COURT_LIT).map((k) => [k, house])), signProjects, tunnel };
      return makeState(courtPose(rig), { ...court, ...room });
    },
  };
}

/** room:spot:1 is the left frame, 2 the right one, 3 the centre (scene-dev's frameSlots). */
function induction(track: Track<Rig>, b: Record<WalkBeat, number>, swapAt: number, onTall: boolean): void {
  const { turn, pull, tunnel, hit, glide, crown, tall, end } = T;
  // Court side: one flight, the eyes ahead of the feet.
  const drift = b.turn + turn.driftAt;
  track.to(drift, { flight: 1 }, swapAt - drift, pull.ease);
  track.to(b.turn, { swing: 1 }, turn.duration, turn.ease);
  track.to(b.pull, { lookOn: 1 }, pull.duration, pull.lookOn.ease);
  track.to(b.pull, { lens: pull.lens }, pull.duration + tunnel.lens.at, pull.lensEase);
  track.to(b.tunnel + tunnel.lens.at, { lens: tunnel.lens.fov }, tunnel.lens.duration, tunnel.lens.ease);

  track.to(b.turn, { house: turn.dim.level }, turn.duration, turn.dim.ease);
  track.to(b.turn + turn.strips.at, { tunnel: 0 }, turn.strips.duration, turn.strips.ease);
  track.to(b.pull, { house: 0 }, pull.duration, pull.dim.ease);
  track.to(b.tunnel - tunnel.lead, { tunnel: tunnel.strips.level }, tunnel.strips.duration, tunnel.strips.ease);
  track.to(b.tunnel + tunnel.out.at, { tunnel: 0, signProjects: 0 }, tunnel.out.duration, tunnel.out.ease);

  // Hall side: comes in at the court's speed and only ever slows down.
  track.to(swapAt, { walk: 1 }, b.crown + crown.settle - swapAt, onTall ? tall.ease : glide.ease);
  const look = onTall ? tall.look : glide.look;
  track.to(b.glide + look.at, { lookHeight: end.target.y }, look.duration, look.ease);
  if (onTall) {
    track.to(swapAt, { runIn: 1 }, tall.runIn.duration, tall.runIn.ease);
    track.to(b.glide + tall.lens.at, { hallLens: end.lens }, tall.lens.duration, tall.lens.ease);
  }

  track.to(b.hit + hit.key.at, { roomKey: 1 }, hit.key.duration, hit.key.ease);
  track.to(b.hit + hit.rise.at, { roomRise: 1 }, hit.rise.duration, hit.rise.ease);
  track.to(b.hit + hit.drape.at, { roomDrape: 1 }, hit.drape.duration, hit.drape.ease);
  track.to(b.hit + hit.fill.at, { roomFill: hit.fill.level }, hit.fill.duration, hit.fill.ease);
  track.to(b.glide + glide.left.at, { roomSpot1: 1 }, glide.left.duration, glide.left.ease);
  track.to(b.glide + glide.right.at, { roomSpot2: 1 }, glide.right.duration, glide.right.ease);
  track.to(b.crown + crown.centre.at, { roomSpot3: 1 }, crown.centre.duration, crown.centre.ease);
  track.to(b.crown + crown.fill.at, { roomFill: 1 }, crown.fill.duration, crown.fill.ease);
}

/** Reduced motion: the court fades out, the hall's lights come up in the same order. Banners already hang. */
function lightsOnly(track: Track<Rig>, b: Record<WalkBeat, number>): void {
  const { out, key, rise, fill, spot } = T.reduced;
  track.to(b.turn, { house: 0, signProjects: 0, tunnel: 0 }, out.duration, out.ease);
  track.to(b.hit, { roomKey: 1 }, key.duration, key.ease);
  track.to(b.hit + key.duration / 2, { roomRise: 1 }, rise.duration, rise.ease);
  track.to(b.hit, { roomFill: 1 }, fill.duration, fill.ease);
  track.to(b.glide, { roomSpot1: 1 }, spot.duration, spot.ease);
  track.to(b.glide + spot.duration / 2, { roomSpot2: 1 }, spot.duration, spot.ease);
  track.to(b.crown, { roomSpot3: 1 }, spot.duration, spot.ease);
}

// --- Back to the court ---------------------------------------------------------------------------------

/**
 * Hall to court: the light the visitor stands in (`now`) dims as they step back, the court rises as the
 * same step lands on the court's standing spot. Starting from the court (a walk-in cut short before the
 * swap), the camera holds still for the dim.
 */
export function buildBack(reducedMotion: boolean, from: 'court' | 'projects', now?: PathState): SwapTimeline {
  const B = T.back;
  const start = now ?? makeState(PLACE_POSES.projects, LIT);
  const swapAt = B.dim.duration;
  const track = createTrack({ dim: 1, step: 0, arrive: 0, rise: 0 });
  track.to(0, { dim: 0, step: 1 }, swapAt, B.dim.ease);
  track.to(swapAt, { arrive: 1 }, B.duration - swapAt, B.arrive.ease);
  track.to(swapAt, { rise: 1 }, B.duration - swapAt, B.rise.ease);
  track.end(B.duration);

  const [dx, dz] = [start.tx - start.px, start.tz - start.pz];
  const flat = Math.hypot(dx, dz) || 1;
  const stepBack = reducedMotion || from === 'court' ? 0 : B.stepBack;
  const arriveFrom = reducedMotion ? 0 : B.arrive.distance;
  return {
    tl: track.tl,
    from,
    to: 'court',
    swapAt,
    blackUntil: swapAt,
    sample(time, side) {
      track.tl.time(time);
      const s = track.state;
      if (side === 'before') {
        const lights = Object.fromEntries(Object.keys(BLACK).map((k) => [k, start[k as keyof PathState] * s.dim]));
        const k = (s.step * stepBack) / flat;
        return { ...start, ...lights, door: 1, doorOpacity: 0, px: start.px - dx * k, tx: start.tx - dx * k, pz: start.pz - dz * k, tz: start.tz - dz * k };
      }
      const rising = Object.fromEntries(Object.keys(BLACK).map((k) => [k, s.rise]));
      const pose = makeState(COURT_POSE, rising);
      if (s.arrive >= 1) return pose;
      // A step short of the standing spot (north of it), landing backwards.
      const ahead = arriveFrom * (1 - s.arrive);
      return { ...pose, pz: pose.pz - ahead, tz: pose.tz - ahead };
    },
  };
}
