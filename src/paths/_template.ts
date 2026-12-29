// The walk-in pattern: one move from the court through a room's tunnel into the room, and the way back.
//
// To add a room (press is left; after Darian's treatment is approved):
// 1. tuning.ts: add WALK_TUNING.<room> with its durations, light cues and poses. Copy `projects` for one
//    straight walk up the room, or `work` for a camera with its own keys; the turn, pull, tunnel and hold
//    are a good start. The way over the court is already in WALK_ROUTES.
// 2. src/paths/<room>.ts: export const <room> = buildWalkIn({ room, timing, cues, ... }) with `shots`, as
//    projects.ts, or `keyed`, as work.ts and research.ts.
// 3. poses.ts: PLACE_POSES.<room> = inRoom('<room>', <its end>), and TALL_POSES.<room> if a phone stands
//    somewhere else. scene-dev copies them to rig.ts.
// 4. index.ts: add it to WALK_INS. Labels, skip, a late room, reduced motion, back and tall screens follow.
// 5. tests/paths: add its label list and clearance boxes; approach.test.ts already covers the four tunnels.
// The room needs its `room:*` lights in the scene first (fully black at 0), or the swap would show.
import { gsap } from 'gsap';
import type { CameraPose, RoomMove, TurnWay, Vec3, WalkLight } from '../types';
import { COURT_POSE, headingTo, inRoom, PLACE_POSES, type TunnelRoom } from './poses';
import { BLACK, createTrack, LEVEL_CHANNELS, LIGHT_CHANNELS, LIT, makeState, MOVE_CHANNELS, SPOTS_OUT, type Channel, type Lights, type PathState, type SwapTimeline, type Track } from './track';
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

/** Tweens from the key before it. Position, target and lens may run at different times. */
export interface CameraKey extends Cue {
  beat: string;
  position?: Partial<Vec3>;
  target?: Partial<Vec3>;
  lens?: number;
}

/** Smooth noise on the camera, in metres at its strongest. `decay`: a hit that dies away; otherwise it fades in and out. */
export interface Shake {
  beat: string;
  at: number;
  duration: number;
  metres: number;
  /** 6 or less: the camera's damping swallows faster ones. */
  hz: number;
  decay: boolean;
}

/** A camera with its own keys, in the room's coordinates. The last ones must land on the end pose. */
export interface KeyedShot {
  /** Where the camera comes in at the swap. */
  from: StandingPose;
  keys: readonly CameraKey[];
  shake?: readonly Shake[];
}

/** A standing visitor pose in the room's coordinates. */
export interface StandingPose {
  position: Vec3;
  target: Vec3;
  lens: number;
}

export interface LightCue extends Cue {
  light: Exclude<WalkLight, 'tunnel'> | RoomMove;
  beat: string;
  level?: number;
}

interface WalkInBase {
  room: TunnelRoom;
  /** `beats`: the room's own beats after `hold`, in order, as durations. The first one is the first light. */
  timing: ApproachTiming & { beats: ReadonlyArray<readonly [name: string, duration: number]> };
  /** A move no cue names is finished from the swap on. */
  cues: readonly LightCue[];
  end: StandingPose;
  /** Tall screens end here instead. */
  endTall?: StandingPose;
  /** `beats` are times, not durations. `still`: lights that move things; they are simply on after the swap. */
  reduced: {
    beats: Readonly<Record<string, number>>;
    swapAt: number;
    out: { duration: number; ease: string };
    cues: readonly LightCue[];
    still: ReadonlyArray<LightCue['light']>;
  };
}

/** One straight move up the room (the Walk of Fame). */
interface StraightSpec extends WalkInBase {
  shots: { wide: Shot; tall: Shot };
  /** Room z where the camera comes in. */
  fromZ: number;
  /** The camera is still from here on. */
  settle: { beat: string; at: number };
  keyed?: undefined;
}

/** A camera with its own keys (the Locker and Film rooms). */
interface KeyedSpec extends WalkInBase {
  keyed: { wide: KeyedShot; tall: KeyedShot };
}

export type WalkInSpec = StraightSpec | KeyedSpec;

export interface WalkIn {
  /** Beat times in seconds. */
  beats: Readonly<Record<string, number>>;
  swapAt: number;
  /** `start`: where the visitor stands on the court; left out, the court's standing pose. */
  build(reducedMotion: boolean, tall?: boolean, start?: Start): SwapTimeline;
}

const ms = (seconds: number): number => Math.round(seconds * 1000) / 1000;
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

// --- The approach: turn, pull, tunnel, hold -----------------------------------------------------------

/**
 * Metres inside the mouth on the `tunnel` beat. Not 0 or 0.2: the corridor and its strips start there
 * (arena.ts), and edges lying exactly in the camera's plane can drop out of that one still.
 */
const INSIDE_MOUTH = 0.1;
/** The look is held this far down the line of sight, so the eyes and the feet smooth alike. */
const LOOK_DISTANCE = 12;
/** Height of the eyes' aim at the mouth and beyond the corridor, and how far beyond the mouth that is. */
const AIM = { mouthY: 1.7, beyondY: 1.6, beyond: 23 };
const RAD = Math.PI / 180;
const LAP = 2 * Math.PI;
/** Closer than this to a half turn is a half turn, and to a whole one is no turn: poses are rounded. */
const ABOUT = 0.5 * RAD;

/** The portal that stays lit on the way to each room. */
const PORTAL_SIGN = { projects: 'signProjects', work: 'signWork', research: 'signResearch', press: 'signPress' } as const satisfies Record<TunnelRoom, Channel>;

/** Bearing (0 = north, + = right) and pitch (+ = up) from one point to another, in radians. */
export function lookFrom(from: Vec3, to: Vec3): { yaw: number; pitch: number } {
  const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
  return { yaw: Math.atan2(x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

/** Metres from the eyes to what they look at. */
export const reach = ({ position: p, target: t }: CameraPose): number => Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z);

/** The point `far` metres along a bearing and a pitch. */
export function lookTo(from: Vec3, yaw: number, pitch: number, far: number): Vec3 {
  const flat = Math.cos(pitch) * far;
  return { x: from.x + Math.sin(yaw) * flat, y: from.y + Math.sin(pitch) * far, z: from.z - Math.cos(yaw) * flat };
}

/** Radians round from one bearing (as lookFrom gives it) to another, + right. No `way`: past straight ahead. A short half turn goes past it too. */
export function roundTo(from: number, to: number, way?: TurnWay): number {
  const ahead = to - from;
  if (way === undefined) return ahead;
  const short = Math.abs(ahead) <= Math.PI + ABOUT ? ahead : ahead - Math.sign(ahead) * LAP;
  if (way === 'short' || Math.abs(short) < ABOUT || Math.sign(short) === way) return short;
  return short + way * LAP;
}

/** A head on the move: how fast it goes round and up, in radians a second. */
export interface HeadSpeed {
  yaw: number;
  pitch: number;
}

/** Where the visitor stands as a walk-in starts, and how the head was already moving. */
export interface Start {
  pose: CameraPose;
  speed?: HeadSpeed;
}

/** How long a head keeps the speed it had, with `round` radians to go in a move of `duration` seconds. */
export function carryFor(round: number, { yaw }: HeadSpeed, duration: number): number {
  const { least, most } = WALK_TUNING.every.turn.carry;
  return Math.min(duration, yaw === 0 ? least : Math.min(most, Math.max(least, (2 * round) / yaw)));
}

/**
 * Seconds' worth of its old speed a head has gone `t` seconds after something else took over: it starts at
 * that speed and is where the new move wants it after `carry` seconds.
 */
export function carried(t: number, carry: number): number {
  const u = Math.min(1, Math.max(0, t / carry));
  return carry * u * (1 - u) ** 2;
}

/** What the approach's part of the timeline tweens. */
interface ApproachRig {
  /** 0 the standing spot .. 1 the swap. */
  flight: number;
  /** 0 the view the visitor had .. 1 the eyes on the way out. */
  swing: number;
  /** 0 the mouth .. 1 the end of the corridor and beyond. */
  lookOn: number;
  lens: number;
  /** Everything on the court but the room's own portal. */
  house: number;
  sign: number;
  tunnel: number;
}

export interface Approach {
  /** Start times of turn, pull, tunnel and hold, and `room`, where hold ends. */
  beats: { turn: number; pull: number; tunnel: number; hold: number; room: number };
  swapAt: number;
  from(start: Start): ApproachFrom;
}

/** The approach for a visitor who stands and looks one way. */
interface ApproachFrom {
  rig: ApproachRig;
  /** Adds the moves and the court's lights to a timeline. */
  play(track: Track<ApproachRig>): void;
  pose(rig: ApproachRig, t: number): CameraPose;
}

/** From the standing court pose into the black of a room's tunnel, as one straight flight that only speeds up. */
export function approach(room: TunnelRoom, { turn, pull, tunnel, hold }: ApproachTiming): Approach {
  const { mouth } = WALK_ROUTES[room];
  const { farTurn, sway } = WALK_TUNING.every.approach;
  const heading = headingTo(room) * RAD;
  const [east, south] = [Math.sin(heading), -Math.cos(heading)];
  const spot = COURT_POSE.position;
  const toMouth = Math.hypot(mouth.x - spot.x, mouth.z - spot.z);

  const pullAt = turn.duration;
  const tunnelAt = pullAt + pull.duration;
  const holdAt = tunnelAt + tunnel.duration;
  const b = { turn: 0, pull: ms(pullAt), tunnel: ms(tunnelAt), hold: ms(holdAt), room: ms(holdAt + hold.duration) };
  const swapAt = ms(b.hold + hold.swapAt);
  const drift = b.turn + turn.driftAt;
  // As long as it takes to be just inside the mouth on the `tunnel` beat, whatever the durations are.
  const share = gsap.parseEase(pull.ease)((b.tunnel - drift) / (swapAt - drift));
  const flightLength = (toMouth + INSIDE_MOUTH) / share;

  /** Metres to the right of the line: the weight going from foot to foot, first step to the mouth. */
  function swayAt(t: number): number {
    const k = (t - drift) / (b.tunnel - drift);
    if (k <= 0 || k >= 1) return 0;
    return sway.metres * Math.sin(Math.PI * k) ** 2 * Math.sin(LAP * sway.hz * (t - drift));
  }

  function from({ pose: start, speed = { yaw: 0, pitch: 0 } }: Start): ApproachFrom {
    const look = lookFrom(start.position, start.target);
    const far = reach(start);
    const round = roundTo(look.yaw, heading, 'short');
    const angle = Math.abs(round) / RAD;
    const swing = angle > farTurn.over ? { duration: Math.max(turn.duration, angle / farTurn.speed), ease: farTurn.ease } : turn;
    const carry = carryFor(round, speed, swing.duration);

    return {
      rig: { flight: 0, swing: 0, lookOn: 0, lens: start.fov, house: 1, sign: 1, tunnel: 1 },
      play(track) {
        // One flight, the eyes ahead of the feet.
        track.to(drift, { flight: 1 }, swapAt - drift, pull.ease);
        track.to(b.turn, { swing: 1 }, swing.duration, swing.ease);
        track.to(b.pull, { lookOn: 1 }, pull.duration, pull.lookOn.ease);
        track.to(b.pull, { lens: pull.lens }, pull.duration + tunnel.lens.at, pull.lensEase);
        track.to(b.tunnel + tunnel.lens.at, { lens: tunnel.lens.fov }, tunnel.lens.duration, tunnel.lens.ease);

        track.to(b.turn, { house: turn.dim.level }, turn.duration, turn.dim.ease);
        track.to(b.turn + turn.strips.at, { tunnel: 0 }, turn.strips.duration, turn.strips.ease);
        track.to(b.pull, { house: 0 }, pull.duration, pull.dim.ease);
        track.to(b.tunnel - tunnel.lead, { tunnel: tunnel.strips.level }, tunnel.strips.duration, tunnel.strips.ease);
        track.to(b.tunnel + tunnel.out.at, { tunnel: 0, sign: 0 }, tunnel.out.duration, tunnel.out.ease);
      },
      pose(rig, t) {
        if (rig.flight === 0 && rig.swing === 0) return { position: { ...start.position }, target: { ...start.target }, fov: rig.lens };
        const gone = rig.flight * flightLength;
        const side = swayAt(t);
        // Anyone not quite on the standing spot is on the line by the time the head is round.
        const off = 1 - rig.swing;
        const position: Vec3 = {
          x: spot.x + east * gone - south * side + (start.position.x - spot.x) * off,
          y: spot.y + (start.position.y - spot.y) * off,
          z: spot.z + south * gone + east * side + (start.position.z - spot.z) * off,
        };
        const aim = Math.atan2(mix(AIM.mouthY, AIM.beyondY, rig.lookOn) - spot.y, toMouth + AIM.beyond * rig.lookOn - gone);
        const glide = carried(t, carry);
        return {
          position,
          target: lookTo(position, look.yaw + round * rig.swing + speed.yaw * glide, mix(look.pitch, aim, rig.swing) + speed.pitch * glide, mix(far, LOOK_DISTANCE, rig.swing)),
          fov: rig.lens,
        };
      },
    };
  }

  return { beats: b, swapAt, from };
}

// --- The whole walk-in --------------------------------------------------------------------------------

type RoomLevels = Record<LightCue['light'], number>;
const ROOM_MOVES = Object.keys(MOVE_CHANNELS) as RoomMove[];
const ROOM_LIGHTS = (Object.keys(LIGHT_CHANNELS) as WalkLight[]).filter((l): l is Exclude<WalkLight, 'tunnel'> => l.startsWith('room:'));
const ROOM_LEVELS: ReadonlyArray<LightCue['light']> = [...ROOM_LIGHTS, ...ROOM_MOVES];
const COURT_CHANNELS = Object.values(LIGHT_CHANNELS).filter((c) => !ROOM_LIGHTS.some((l) => LIGHT_CHANNELS[l] === c));
const courtAt = (level: number): Lights => Object.fromEntries(COURT_CHANNELS.map((c) => [c, level]));

/** The straight move's channels. */
interface StraightRig {
  /** The room move: 0 where the camera comes in .. 1 settled; `runIn` is the tunnel's speed running out. */
  walk: number;
  runIn: number;
  roomLens: number;
  lookHeight: number;
}

/** The keyed camera's channels. */
interface KeyedRig {
  camX: number;
  camY: number;
  camZ: number;
  aimX: number;
  aimY: number;
  aimZ: number;
  camLens: number;
}

/** The camera inside the room: where its channels start, what moves them, and the pose they make. */
interface RoomCamera<R extends object> {
  start: R;
  play(track: Track<ApproachRig & RoomLevels & R>): void;
  pose(rig: R, t: number): StandingPose;
}

type BeatTime = (beat: string) => number;

function straight({ shots, fromZ, settle }: StraightSpec, end: StandingPose, tall: boolean, still: boolean, swapAt: number, time: BeatTime): RoomCamera<StraightRig> {
  const shot = tall ? shots.tall : shots.wide;
  const runIn = shot.runIn?.distance ?? 0;
  return {
    // Reduced motion stands still on both sides of the black.
    start: {
      walk: still ? 1 : 0,
      runIn: still ? 1 : 0,
      roomLens: still ? end.lens : (shot.lens?.fov ?? end.lens),
      lookHeight: still ? end.target.y : shot.lookHeight,
    },
    play(track) {
      // Comes in at the court's speed and only ever slows down.
      track.to(swapAt, { walk: 1 }, time(settle.beat) + settle.at - swapAt, shot.ease);
      track.to(time(shot.look.beat) + shot.look.at, { lookHeight: end.target.y }, shot.look.duration, shot.look.ease);
      if (shot.runIn) track.to(swapAt, { runIn: 1 }, shot.runIn.duration, shot.runIn.ease);
      if (shot.lens) track.to(time(shot.lens.beat) + shot.lens.at, { roomLens: end.lens }, shot.lens.duration, shot.lens.ease);
    },
    pose: (rig) => ({
      position: { ...end.position, z: end.position.z + (fromZ - end.position.z - runIn) * (1 - rig.walk) + runIn * (1 - rig.runIn) },
      target: { ...end.target, y: rig.lookHeight },
      lens: rig.roomLens,
    }),
  };
}

const channelsOf = ({ position, target, lens }: StandingPose): KeyedRig => ({
  camX: position.x, camY: position.y, camZ: position.z, aimX: target.x, aimY: target.y, aimZ: target.z, camLens: lens,
});

/** Two sines that never line up, starting at 0. Each axis runs at its own `pace`, so the camera never swings on a line. */
function wobble(cycles: number, pace: number): number {
  const a = 2 * Math.PI * cycles * pace;
  return (Math.sin(a) + 0.6 * Math.sin(a * 0.62)) / 1.6;
}

/** How far a shake moves the camera at time `t`, and its aim on top of that. A function of time, so seeks repeat. */
function shakeAt({ at, duration, metres, hz, decay }: Omit<Shake, 'beat'>, t: number): { x: number; y: number; aimX: number; aimY: number } | null {
  const k = (t - at) / duration;
  if (k <= 0 || k >= 1) return null;
  const edge = Math.min(1, 4 * k, 4 * (1 - k));
  const size = metres * (decay ? (1 - k) ** 2 : edge * edge * (3 - 2 * edge));
  const cycles = (t - at) * hz;
  return { x: size * 0.6 * wobble(cycles, 0.73), y: size * wobble(cycles, 1), aimX: size * wobble(cycles, 0.61), aimY: size * wobble(cycles, 0.87) };
}

function keyedCamera(room: TunnelRoom, { from, keys, shake = [] }: KeyedShot, end: StandingPose, still: boolean, time: BeatTime): RoomCamera<KeyedRig> {
  const goal = channelsOf(end);
  const moves = keys.map(({ beat, at, duration, ease, position: p, target: a, lens }) => {
    const values = Object.entries({ camX: p?.x, camY: p?.y, camZ: p?.z, aimX: a?.x, aimY: a?.y, aimZ: a?.z, camLens: lens }).filter(([, v]) => v !== undefined);
    return { beat, at, duration, ease, values: Object.fromEntries(values) as Partial<KeyedRig> };
  });
  const landed: KeyedRig = Object.assign(channelsOf(from), ...moves.map((m) => m.values));
  for (const k of Object.keys(goal) as Array<keyof KeyedRig>) {
    if (landed[k] !== goal[k]) throw new Error(`walk-in ${room}: the keys leave ${k} at ${landed[k]}, the end pose is ${goal[k]}`);
  }
  const shakes = still ? [] : shake.map((s) => ({ ...s, at: time(s.beat) + s.at }));
  return {
    start: still ? goal : channelsOf(from),
    play(track) {
      for (const m of moves) track.to(time(m.beat) + m.at, m.values as Parameters<typeof track.to>[1], m.duration, m.ease);
    },
    pose(rig, t) {
      const pose: StandingPose = { position: { x: rig.camX, y: rig.camY, z: rig.camZ }, target: { x: rig.aimX, y: rig.aimY, z: rig.aimZ }, lens: rig.camLens };
      for (const s of shakes) {
        const off = shakeAt(s, t);
        if (off === null) continue;
        pose.position.x += off.x;
        pose.position.y += off.y;
        pose.target.x += off.x + off.aimX;
        pose.target.y += off.y + off.aimY;
      }
      return pose;
    },
  };
}

export function buildWalkIn(spec: WalkInSpec): WalkIn {
  const { room, timing, cues, reduced } = spec;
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
  const cued = new Set(cues.map((c) => c.light));

  function assemble<R extends object>(camera: RoomCamera<R>, reducedMotion: boolean, start: Start): SwapTimeline {
    const court = way.from(start);
    const table = reducedMotion ? reduced.beats : beats;
    const swapAt = reducedMotion ? reduced.swapAt : way.swapAt;
    type Rig = ApproachRig & RoomLevels & R;
    const track = createTrack<Rig>({
      ...court.rig,
      ...(Object.fromEntries(ROOM_LEVELS.map((l) => [l, 0])) as RoomLevels),
      ...camera.start,
    });
    const to = (start: number, values: Record<string, number>, duration: number, ease: string): void => track.to(start, values as Parameters<typeof track.to>[1], duration, ease);
    for (const [name, t] of Object.entries(table)) if (name !== 'end') track.label(name, t);

    if (reducedMotion) {
      to(0, { house: 0, sign: 0, tunnel: 0 }, reduced.out.duration, reduced.out.ease);
    } else {
      court.play(track as Track<ApproachRig>);
      camera.play(track);
    }
    for (const c of reducedMotion ? reduced.cues : cues) to(time(table, c.beat) + c.at, { [c.light]: c.level ?? 1 }, c.duration, c.ease);
    track.end(time(table, 'end'));

    /** On from the swap: what reduced motion must not see move, and a move this room does not have. */
    const done = (l: LightCue['light']): boolean => (reducedMotion && reduced.still.includes(l)) || (l in MOVE_CHANNELS && !cued.has(l));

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
        for (const l of ROOM_LEVELS) lights[LEVEL_CHANNELS[l]] = side === 'after' && done(l) ? 1 : rig[l];
        // The court is lit again once it is off screen, so it is lit when the visitor comes back.
        if (side === 'after') return makeState(inRoom(room, camera.pose(rig, t)), { ...courtAt(1), ...lights });
        return makeState(court.pose(rig, t), { ...courtAt(rig.house), [PORTAL_SIGN[room]]: rig.sign, tunnel: rig.tunnel, ...lights });
      },
    };
  }

  function build(reducedMotion: boolean, tall = false, start: Start = { pose: COURT_POSE }): SwapTimeline {
    const end = tall ? (spec.endTall ?? spec.end) : spec.end;
    const beat = (name: string): number => time(beats, name);
    if (spec.keyed) return assemble(keyedCamera(room, tall ? spec.keyed.tall : spec.keyed.wide, end, reducedMotion, beat), reducedMotion, start);
    return assemble(straight(spec, end, tall, reducedMotion, way.swapAt, beat), reducedMotion, start);
  }

  return { beats, swapAt: way.swapAt, build };
}

/** Whether a screen of this shape gets the `tall` shot. */
export const isTall = (aspect: number): boolean => aspect < WALK_TUNING.every.tallBelow;

// --- Back to the court ---------------------------------------------------------------------------------

/**
 * Room to court: the light the visitor stands in (`now`) dims as they step back (moves stay put), the court rises as the
 * same step lands on the court's standing spot, facing the way `to` does. Starting from the court (a walk-in
 * cut short before the swap), the camera holds still for the dim.
 */
export function buildBack(reducedMotion: boolean, from: 'court' | 'personal' | TunnelRoom, now?: PathState, to: CameraPose = COURT_POSE): SwapTimeline {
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
  const { yaw } = lookFrom(to.position, to.target);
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
        // The spotlights of The Retirement and Shoot Around go too; they are 0 everywhere else.
        const lights = Object.fromEntries(Object.keys({ ...BLACK, ...SPOTS_OUT }).map((k) => [k, start[k as keyof PathState] * s.dim]));
        const k = (s.step * stepBack) / flat;
        return { ...start, ...lights, door: 1, doorOpacity: 0, px: start.px - dx * k, tx: start.tx - dx * k, pz: start.pz - dz * k, tz: start.tz - dz * k };
      }
      const rising = Object.fromEntries(Object.keys(BLACK).map((k) => [k, s.rise]));
      const pose = makeState(to, rising);
      if (s.arrive >= 1) return pose;
      // A step short of the standing spot (the way the visitor faces), landing backwards.
      const ahead = arriveFrom * (1 - s.arrive);
      const [x, z] = [Math.sin(yaw) * ahead, -Math.cos(yaw) * ahead];
      return { ...pose, px: pose.px + x, tx: pose.tx + x, pz: pose.pz + z, tz: pose.tz + z };
    },
  };
}
