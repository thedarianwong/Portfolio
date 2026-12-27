// The walk-in pattern: one move from the court through a room's tunnel into the room, and the way back.
//
// To add a room (M5; work, research or press, after Darian's treatment is approved):
// 1. tuning.ts: add WALK_TUNING.<room> with its durations, light cues, `from` and `end` numbers. Copy
//    `projects`; its turn, pull, tunnel and hold are a good start. The route over the court is already in
//    WALK_ROUTES.
// 2. src/paths/<room>.ts: export const <room> = buildWalkIn({ room, timing, shots, cues, ... }), as projects.ts.
// 3. poses.ts: PLACE_POSES.<room> = inRoom('<room>', <its end>). scene-dev copies it to END_FRAMES.
// 4. index.ts: add it to WALK_INS. Labels, skip, a late room, reduced motion, back and tall screens follow.
// 5. tests/paths: add its label list and clearance boxes; approach.test.ts already covers the four tunnels.
// The room needs its `room:*` lights in the scene first (fully black at 0), or the swap would show.
import { gsap } from 'gsap';
import type { CameraPose, Vec3, WalkLight } from '../types';
import { COURT_POSE, inRoom, PLACE_POSES, type TunnelRoom } from './poses';
import { BLACK, createTrack, LIGHT_CHANNELS, LIT, makeState, type Channel, type Lights, type PathState, type SwapTimeline, type Track } from './track';
import { WALK_ROUTES, WALK_TUNING } from './tuning';

/** When something happens inside its beat, how long it takes and its curve. */
interface Cue {
  at: number;
  duration: number;
  ease: string;
}

/** The court side, in beats (seconds). A move with no `duration` lasts its whole beat. */
export interface ApproachTiming {
  turn: { duration: number; ease: string; driftAt: number; dim: { ease: string; level: number }; strips: Cue };
  pull: { duration: number; ease: string; lens: number; lensEase: string; lookOn: { ease: string }; dim: { ease: string } };
  tunnel: { duration: number; lead: number; strips: { duration: number; ease: string; level: number }; lens: Cue & { fov: number }; out: Cue };
  hold: { duration: number; swapAt: number };
}

/** The camera's move in the room: straight up the room (local -z) to the end pose, on one ease. */
export interface Shot {
  ease: string;
  /** Extra speed from the tunnel, spent over the first metres. */
  runIn?: { distance: number; duration: number; ease: string };
  /** Height the eyes aim at (at the end target's distance) when the light comes on, then down to the end target. */
  lookHeight: number;
  look: Cue & { beat: string };
  /** Vertical FOV on the way in, closing to the end lens. Left out: the end lens throughout. */
  lens?: Cue & { beat: string; fov: number };
}

export interface LightCue extends Cue {
  light: Exclude<WalkLight, 'tunnel'>;
  beat: string;
  level?: number;
}

export interface WalkInSpec {
  room: TunnelRoom;
  /** `beats`: the room's own beats after `hold`, in order, as durations. The first one is the first light. */
  timing: ApproachTiming & { beats: ReadonlyArray<readonly [name: string, duration: number]> };
  shots: { wide: Shot; tall: Shot };
  cues: readonly LightCue[];
  /** Room z where the camera comes in. */
  fromZ: number;
  /** The camera is still from here on. */
  settle: { beat: string; at: number };
  /** The standing visitor pose, in the room's coordinates. */
  end: { position: Vec3; target: Vec3; lens: number };
  /** `beats` are times, not durations. `still`: lights that move things; they are simply on after the swap. */
  reduced: {
    beats: Readonly<Record<string, number>>;
    swapAt: number;
    out: { duration: number; ease: string };
    cues: readonly LightCue[];
    still: ReadonlyArray<LightCue['light']>;
  };
}

export interface WalkIn {
  /** Beat times in seconds. */
  beats: Readonly<Record<string, number>>;
  swapAt: number;
  build(reducedMotion: boolean, tall?: boolean): SwapTimeline;
}

const ms = (seconds: number): number => Math.round(seconds * 1000) / 1000;
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

// --- The approach: turn, pull, tunnel, hold -----------------------------------------------------------

interface Floor {
  x: number;
  z: number;
}

const CURVE_STEPS = 400;
/** Metres before the mouth where the curve ends and the straight run into the corridor starts. */
const RUN_UP = 1;
/**
 * Metres inside the mouth on the `tunnel` beat. Not 0 or 0.2: the corridor and its strips start there
 * (arena.ts), and edges lying exactly in the camera's plane can drop out of that one still.
 */
const INSIDE_MOUTH = 0.1;
/** The look is held this far down the line of sight, so the eyes and the feet smooth alike. */
const LOOK_DISTANCE = 12;
/** Height of the eyes' aim at the mouth and beyond the corridor, and how far beyond the mouth that is. */
const AIM = { mouthY: 1.7, beyondY: 1.6, beyond: 23 };

/** The portal that stays lit on the way to each room. */
const PORTAL_SIGN = { projects: 'signProjects', work: 'signWork', research: 'signResearch', press: 'signPress' } as const satisfies Record<TunnelRoom, Channel>;

/** Bearing (0 = north, + = right) and pitch (+ = up) from one point to another, in radians. */
function lookFrom(from: Vec3, to: Vec3): { yaw: number; pitch: number } {
  const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
  return { yaw: Math.atan2(x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

const COURT_LOOK = lookFrom(COURT_POSE.position, COURT_POSE.target);

/** What the approach's part of the timeline tweens. */
interface ApproachRig {
  /** 0 the standing spot .. 1 the swap. */
  flight: number;
  /** 0 the court view .. 1 the eyes on the way out. */
  swing: number;
  /** 0 the mouth .. 1 the end of the corridor and beyond. */
  lookOn: number;
  lens: number;
  /** Everything on the court but the room's own portal. */
  house: number;
  sign: number;
  tunnel: number;
}

const APPROACH_START: ApproachRig = { flight: 0, swing: 0, lookOn: 0, lens: COURT_POSE.fov, house: 1, sign: 1, tunnel: 1 };

export interface Approach {
  /** Start times of turn, pull, tunnel and hold, and `room`, where hold ends. */
  beats: { turn: number; pull: number; tunnel: number; hold: number; room: number };
  swapAt: number;
  /** Adds the moves and the court's lights to a timeline. */
  play(track: Track<ApproachRig>): void;
  pose(rig: ApproachRig): CameraPose;
}

/** From the standing court pose into the black of a room's tunnel, as one flight that only speeds up. */
export function approach(room: TunnelRoom, { turn, pull, tunnel, hold }: ApproachTiming): Approach {
  const { mouth, heading, bend } = WALK_ROUTES[room];
  // Each tunnel points along an axis, so these are exact units.
  const into: Floor = { x: Math.round(Math.sin((heading * Math.PI) / 180)), z: -Math.round(Math.cos((heading * Math.PI) / 180)) };
  const ahead = (metres: number, y: number): Vec3 => ({ x: mouth.x + into.x * metres, y, z: mouth.z + into.z * metres });
  const [near, far, curveEnd] = [ahead(0, AIM.mouthY), ahead(AIM.beyond, AIM.beyondY), ahead(-RUN_UP, 0)];

  const pullAt = turn.duration;
  const tunnelAt = pullAt + pull.duration;
  const holdAt = tunnelAt + tunnel.duration;
  const b = { turn: 0, pull: ms(pullAt), tunnel: ms(tunnelAt), hold: ms(holdAt), room: ms(holdAt + hold.duration) };
  const swapAt = ms(b.hold + hold.swapAt);
  const drift = b.turn + turn.driftAt;

  // Cubic Bezier on the floor plan, then the metres flown at each step of it, so speed follows the ease
  // and not the curve's handles.
  const curve: readonly Floor[] = [{ x: COURT_POSE.position.x, z: COURT_POSE.position.z }, ...bend, curveEnd];
  const curveAt = (u: number): Floor => {
    const v = 1 - u;
    const w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    return curve.reduce((sum, p, i) => ({ x: sum.x + p.x * (w[i] as number), z: sum.z + p.z * (w[i] as number) }), { x: 0, z: 0 });
  };
  const flown: number[] = [0];
  for (let i = 1; i <= CURVE_STEPS; i++) {
    const [p, q] = [curveAt((i - 1) / CURVE_STEPS), curveAt(i / CURVE_STEPS)];
    flown.push((flown[i - 1] as number) + Math.hypot(q.x - p.x, q.z - p.z));
  }
  const curveLength = flown[CURVE_STEPS] as number;
  // As long as it takes to be just inside the mouth on the `tunnel` beat, whatever the durations are.
  const share = gsap.parseEase(pull.ease)((b.tunnel - drift) / (swapAt - drift));
  const flightLength = (curveLength + RUN_UP + INSIDE_MOUTH) / share;

  /** Floor position `metres` along the flight: the curve to the mouth, then straight into the corridor. */
  function flightAt(metres: number): Floor {
    const past = metres - curveLength;
    if (past >= 0) return { x: curveEnd.x + into.x * past, z: curveEnd.z + into.z * past };
    let lo = 0;
    let hi = CURVE_STEPS;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((flown[mid] as number) <= metres) lo = mid;
      else hi = mid;
    }
    const [p, q] = [flown[lo] as number, flown[hi] as number];
    return curveAt((lo + (metres - p) / (q - p)) / CURVE_STEPS);
  }

  return {
    beats: b,
    swapAt,
    play(track) {
      // One flight, the eyes ahead of the feet.
      track.to(drift, { flight: 1 }, swapAt - drift, pull.ease);
      track.to(b.turn, { swing: 1 }, turn.duration, turn.ease);
      track.to(b.pull, { lookOn: 1 }, pull.duration, pull.lookOn.ease);
      track.to(b.pull, { lens: pull.lens }, pull.duration + tunnel.lens.at, pull.lensEase);
      track.to(b.tunnel + tunnel.lens.at, { lens: tunnel.lens.fov }, tunnel.lens.duration, tunnel.lens.ease);

      track.to(b.turn, { house: turn.dim.level }, turn.duration, turn.dim.ease);
      track.to(b.turn + turn.strips.at, { tunnel: 0 }, turn.strips.duration, turn.strips.ease);
      track.to(b.pull, { house: 0 }, pull.duration, pull.dim.ease);
      track.to(b.tunnel - tunnel.lead, { tunnel: tunnel.strips.level }, tunnel.strips.duration, tunnel.strips.ease);
      track.to(b.tunnel + tunnel.out.at, { tunnel: 0, sign: 0 }, tunnel.out.duration, tunnel.out.ease);
    },
    pose(rig) {
      if (rig.flight === 0 && rig.swing === 0) return { ...COURT_POSE, fov: rig.lens };
      const at = flightAt(rig.flight * flightLength);
      const position: Vec3 = { x: at.x, y: COURT_POSE.position.y, z: at.z };
      const aim = lookFrom(position, { x: mix(near.x, far.x, rig.lookOn), y: mix(near.y, far.y, rig.lookOn), z: mix(near.z, far.z, rig.lookOn) });
      // The Film room is behind the camera: the head goes round by the left and never flips to the right.
      if (heading === -180 && aim.yaw > 0) aim.yaw -= 2 * Math.PI;
      const yaw = mix(COURT_LOOK.yaw, aim.yaw, rig.swing);
      const pitch = mix(COURT_LOOK.pitch, aim.pitch, rig.swing);
      const flat = Math.cos(pitch) * LOOK_DISTANCE;
      return {
        position,
        target: { x: position.x + Math.sin(yaw) * flat, y: position.y + Math.sin(pitch) * LOOK_DISTANCE, z: position.z - Math.cos(yaw) * flat },
        fov: rig.lens,
      };
    },
  };
}

// --- The whole walk-in --------------------------------------------------------------------------------

type RoomLights = Record<LightCue['light'], number>;
const ROOM_LIGHTS = (Object.keys(LIGHT_CHANNELS) as WalkLight[]).filter((l): l is LightCue['light'] => l.startsWith('room:'));
const COURT_CHANNELS = Object.values(LIGHT_CHANNELS).filter((c) => !ROOM_LIGHTS.some((l) => LIGHT_CHANNELS[l] === c));
const court = (level: number): Lights => Object.fromEntries(COURT_CHANNELS.map((c) => [c, level]));

interface Rig extends ApproachRig, RoomLights {
  /** The room move: 0 where the camera comes in .. 1 settled; `runIn` is the tunnel's speed running out. */
  walk: number;
  runIn: number;
  roomLens: number;
  lookHeight: number;
}

export function buildWalkIn({ room, timing, shots, cues, fromZ, settle, end, reduced }: WalkInSpec): WalkIn {
  const way = approach(room, timing);
  const beats: Record<string, number> = { turn: way.beats.turn, pull: way.beats.pull, tunnel: way.beats.tunnel, hold: way.beats.hold };
  let at = way.beats.room;
  for (const [name, duration] of timing.beats) {
    beats[name] = ms(at);
    at += duration;
  }
  beats.end = ms(at);
  const time = (table: Readonly<Record<string, number>>, beat: string): number => {
    const t = table[beat];
    if (t === undefined) throw new Error(`walk-in ${room}: no beat "${beat}"`);
    return t;
  };

  function build(reducedMotion: boolean, tall = false): SwapTimeline {
    const shot = tall ? shots.tall : shots.wide;
    const table = reducedMotion ? reduced.beats : beats;
    const swapAt = reducedMotion ? reduced.swapAt : way.swapAt;
    const track = createTrack<Rig>({
      ...APPROACH_START,
      ...(Object.fromEntries(ROOM_LIGHTS.map((l) => [l, 0])) as RoomLights),
      // Reduced motion stands still on both sides of the black.
      walk: reducedMotion ? 1 : 0,
      runIn: reducedMotion ? 1 : 0,
      roomLens: reducedMotion ? end.lens : (shot.lens?.fov ?? end.lens),
      lookHeight: reducedMotion ? end.target.y : shot.lookHeight,
    });
    for (const [name, t] of Object.entries(table)) if (name !== 'end') track.label(name, t);

    if (reducedMotion) {
      track.to(0, { house: 0, sign: 0, tunnel: 0 }, reduced.out.duration, reduced.out.ease);
    } else {
      way.play(track);
      // Comes in at the court's speed and only ever slows down.
      track.to(swapAt, { walk: 1 }, time(beats, settle.beat) + settle.at - swapAt, shot.ease);
      track.to(time(beats, shot.look.beat) + shot.look.at, { lookHeight: end.target.y }, shot.look.duration, shot.look.ease);
      if (shot.runIn) track.to(swapAt, { runIn: 1 }, shot.runIn.duration, shot.runIn.ease);
      if (shot.lens) track.to(time(beats, shot.lens.beat) + shot.lens.at, { roomLens: end.lens }, shot.lens.duration, shot.lens.ease);
    }
    for (const c of reducedMotion ? reduced.cues : cues) track.to(time(table, c.beat) + c.at, { [c.light]: c.level ?? 1 }, c.duration, c.ease);
    track.end(time(table, 'end'));

    const runIn = shot.runIn?.distance ?? 0;
    const roomPose = (rig: Rig): CameraPose =>
      inRoom(room, {
        position: { ...end.position, z: end.position.z + (fromZ - end.position.z - runIn) * (1 - rig.walk) + runIn * (1 - rig.runIn) },
        target: { ...end.target, y: rig.lookHeight },
        lens: rig.roomLens,
      });

    return {
      tl: track.tl,
      from: 'court',
      to: room,
      swapAt,
      blackUntil: time(table, timing.beats[0]?.[0] ?? 'end'),
      sample(t, side) {
        track.tl.time(t);
        const rig = track.state;
        const lights: Lights = {};
        for (const l of ROOM_LIGHTS) lights[LIGHT_CHANNELS[l]] = reducedMotion && side === 'after' && reduced.still.includes(l) ? 1 : rig[l];
        // The court is lit again once it is off screen, so it is lit when the visitor comes back.
        if (side === 'after') return makeState(roomPose(rig), { ...court(1), ...lights });
        return makeState(way.pose(rig), { ...court(rig.house), [PORTAL_SIGN[room]]: rig.sign, tunnel: rig.tunnel, ...lights });
      },
    };
  }

  return { beats, swapAt: way.swapAt, build };
}

/** Whether a screen of this shape gets the `tall` shot. */
export const isTall = (aspect: number): boolean => aspect < WALK_TUNING.every.tallBelow;

// --- Back to the court ---------------------------------------------------------------------------------

/**
 * Room to court: the light the visitor stands in (`now`) dims as they step back, the court rises as the
 * same step lands on the court's standing spot. Starting from the court (a walk-in cut short before the
 * swap), the camera holds still for the dim.
 */
export function buildBack(reducedMotion: boolean, from: 'court' | TunnelRoom, now?: PathState): SwapTimeline {
  const B = WALK_TUNING.every.back;
  const start = now ?? makeState(PLACE_POSES[from], LIT);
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
