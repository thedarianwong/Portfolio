// The rafters walk-in, "The Retirement" (docs/walkins/rafters/treatment.md, docs/specs/m5-b1-the-retirement.md):
// two jerseys light up overhead and the third is pulled up between them. It plays on the court with no tunnel
// and no black, so it has its own timeline and its own way back instead of buildWalkIn's and buildBack's.
// Every number is in WALK_TUNING.education.
import type { CameraPose, Vec3 } from '../types';
import { buildBack, carried, carryFor, lookFrom, lookTo, reach, roundTo, type Start } from './_template';
import { JERSEY_LIFT } from './jerseyLift';
import { COURT_POSE, EYE_HEIGHT, PLACE_POSES, TALL_POSES } from './poses';
import { BLACK, createTrack, LIT, makeState, poseOf, RETIRE_REST, type Lights, type PathState, type SwapTimeline, type Track } from './track';
import { JERSEYS, WALK_TUNING } from './tuning';

const T = WALK_TUNING.education;
const { dim, sixteen, eighteen, rise, retired, reduced } = T;
const DEG = 180 / Math.PI;
/** The middle of the low jersey. */
const LOW = JERSEY_LIFT.barFrom - JERSEY_LIFT.height / 2;
const SPOT: Vec3 = { x: 0, y: EYE_HEIGHT, z: dim.step.toZ };

const ms = (seconds: number): number => Math.round(seconds * 1000) / 1000;
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const mixVec = (a: Vec3, b: Vec3, k: number): Vec3 => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) });

/** The levels this moment sets one by one; the crowd, the rafters and the tunnels stay as they stand. */
interface Levels {
  house: number;
  jumbotron: number;
  signs: number;
  left: number;
  right: number;
  middle: number;
  spot: number;
}

const channels = ({ house, jumbotron, signs, left, right, middle, spot }: Levels): Lights => ({
  house1: house, house2: house, house3: house, house4: house,
  jumbotron,
  signProjects: signs, signWork: signs, signResearch: signs, signPress: signs,
  retireLeft: left, retireRight: right, retireMiddle: middle, retireSpot: spot,
});

const { crowd, rafters, tunnel } = T.light;
/** The light at `end`: the standing light of the room. */
export const EDUCATION_LIT: Lights = { ...LIT, ...channels(T.light), crowd, rafters, tunnel, retireRise: T.light.rise };

const endPose = (tall: boolean): CameraPose => (tall ? TALL_POSES.education : undefined) ?? PLACE_POSES.education;

/** Beat times (seconds) for a visitor with `angle` degrees to turn to the hoop. */
export function educationBeats(angle = 0): Record<'dim' | 'sixteen' | 'eighteen' | 'rise' | 'retired' | 'end', number> {
  const first = ms(Math.max(dim.duration, angle / dim.speed));
  const second = ms(first + sixteen.duration);
  const third = ms(second + eighteen.duration);
  const top = ms(third + rise.duration);
  return { dim: 0, sixteen: first, eighteen: second, rise: third, retired: top, end: ms(Math.min(top + retired.duration, T.longest)) };
}

/** The lift in its two parts, 0 to 1 each: the rope taking the weight, and the pull. */
interface Lift {
  weight: number;
  pull: number;
}

/** 0 low over the key .. 1 at the top of the pull. */
const lifted = ({ weight, pull }: Lift): number => rise.weight.level * weight + (1 - rise.weight.level) * pull;

interface Rig extends Levels, Lift {
  /** 0 the view the visitor had .. 1 the hoop. */
  swing: number;
  step: number;
  lens: number;
  aimX: number;
  aimY: number;
  aimZ: number;
  /** The eyes' own lift, `behind` seconds after the jersey's. */
  eyesWeight: number;
  eyesPull: number;
  settle: number;
  /** 0 on the middle jersey .. 1 the end view. */
  open: number;
}

function moment(tall: boolean, { pose: start, speed = { yaw: 0, pitch: 0 } }: Start): SwapTimeline {
  const end = endPose(tall);
  const look = lookFrom(start.position, start.target);
  const ahead = lookFrom(SPOT, dim.look);
  const far = { from: reach(start), to: reach({ position: SPOT, target: dim.look, fov: 0 }) };
  const round = roundTo(look.yaw, ahead.yaw, 'short');
  const b = educationBeats(Math.abs(round) * DEG);
  const carry = carryFor(round, speed, b.sixteen);
  const lensOf = (beat: { lens: number; lensTall: number }): number => (tall ? beat.lensTall : beat.lens);

  const track = createTrack<Rig>({
    swing: 0, step: 0, lens: start.fov, aimX: dim.look.x, aimY: dim.look.y, aimZ: dim.look.z,
    weight: 0, pull: 0, eyesWeight: 0, eyesPull: 0, settle: 0, open: 0,
    house: 1, jumbotron: 1, signs: 1, left: 1, right: 1, middle: 1, spot: 0,
  });
  for (const [name, t] of Object.entries(b)) if (name !== 'end') track.label(name, t);
  const cue = (beat: number, c: { at: number; duration: number; ease: string }, values: Partial<Rig>): void => track.to(beat + c.at, values, c.duration, c.ease);

  track.to(b.dim, { swing: 1, lens: lensOf(dim) }, b.sixteen, dim.ease);
  track.to(b.dim, { step: 1 }, b.sixteen, dim.step.ease);
  cue(b.dim, dim.house, { house: dim.house.level });
  cue(b.dim, dim.jumbotron, { jumbotron: dim.jumbotron.level });
  cue(b.dim, dim.signs, { signs: dim.signs.level });
  cue(b.dim, dim.jerseys, { left: dim.jerseys.level, right: dim.jerseys.level, middle: dim.jerseys.level });

  const { left, middle, right } = JERSEYS;
  cue(b.sixteen, sixteen.light, { left: sixteen.light.level });
  cue(b.sixteen, sixteen.look, { aimX: left.x, aimY: left.y, aimZ: left.z, lens: lensOf(sixteen) });
  cue(b.eighteen, eighteen.light, { right: eighteen.light.level });
  cue(b.eighteen, eighteen.look, { aimX: right.x, aimY: right.y, aimZ: right.z, lens: lensOf(eighteen) });

  cue(b.rise, rise.light, { middle: rise.light.level, spot: rise.light.level });
  cue(b.rise, rise.others, { left: rise.others.level, right: rise.others.level });
  cue(b.rise, rise.look, { aimX: middle.x, aimY: LOW, aimZ: middle.z, lens: lensOf(rise) });
  const pulls = rise.duration - rise.pull.at;
  cue(b.rise, rise.weight, { weight: 1 });
  track.to(b.rise + rise.pull.at, { pull: 1 }, pulls, rise.pull.ease);
  cue(b.rise + rise.behind, rise.weight, { eyesWeight: 1 });
  track.to(b.rise + rise.pull.at + rise.behind, { eyesPull: 1 }, pulls, rise.pull.ease);

  track.to(b.retired, { settle: 1 }, b.end - b.retired - retired.settle.still, retired.settle.ease);
  cue(b.retired, retired.open, { open: 1, lens: end.fov });
  cue(b.retired, retired.jerseys, { left: T.light.left, right: T.light.right, middle: T.light.middle, spot: T.light.spot });
  cue(b.retired, retired.house, { house: T.light.house, jumbotron: T.light.jumbotron, signs: T.light.signs });
  track.end(b.end);

  function pose(rig: Rig, t: number): CameraPose {
    if (t <= 0) return { position: { ...start.position }, target: { ...start.target }, fov: rig.lens };
    if (rig.swing < 1 || rig.step < 1) {
      const position = mixVec(start.position, SPOT, rig.step);
      const glide = carried(t, carry);
      const [yaw, pitch] = [look.yaw + round * rig.swing + speed.yaw * glide, mix(look.pitch, ahead.pitch, rig.swing) + speed.pitch * glide];
      return { position, target: lookTo(position, yaw, pitch, mix(far.from, far.to, rig.swing)), fov: rig.lens };
    }
    if (rig.open >= 1) return { position: { ...end.position }, target: { ...end.target }, fov: rig.lens };
    const up = lifted({ weight: rig.eyesWeight, pull: rig.eyesPull });
    const aim = { x: rig.aimX, y: rig.aimY + (middle.y - LOW) * up, z: rig.aimZ };
    return { position: mixVec(SPOT, end.position, rig.open), target: mixVec(aim, end.target, rig.open), fov: rig.lens };
  }

  /** `retire:rise`. The jersey changes place in one step, while it is out: overhead before it, low over the key after. */
  function height(rig: Rig, t: number): number {
    if (t < b.dim + dim.fetchAt) return 1;
    return rig.settle >= 1 ? 1 : rise.top * lifted(rig) + (1 - rise.top) * rig.settle;
  }

  return {
    tl: track.tl,
    from: 'court',
    to: 'court',
    swapAt: 0,
    blackUntil: 0,
    stays: true,
    sample(t) {
      track.tl.time(t);
      const rig = track.state;
      return makeState(pose(rig, t), { ...LIT, ...channels(rig), crowd, rafters, tunnel, retireRise: height(rig, t) });
    },
  };
}

/** Reduced motion: out, one cut of the view in full black, and the end light comes up jersey by jersey. */
function lightsOnly(tall: boolean, { pose: start }: Start): SwapTimeline {
  const { beats: b, swapAt, out, house, light } = reduced;
  const track = createTrack({ court: 1, house: 0, left: 0, right: 0, middle: 0 });
  for (const [name, t] of Object.entries(b)) if (name !== 'end') track.label(name, t);
  track.to(0, { court: 0 }, out.duration, out.ease);
  track.to(b.sixteen, { house: 1 }, house.duration, house.ease);
  track.to(b.sixteen, { left: 1 }, light.duration, light.ease);
  track.to(b.eighteen, { right: 1 }, light.duration, light.ease);
  track.to(b.rise, { middle: 1 }, light.duration, light.ease);
  track.end(b.end);
  const all = (level: number): Lights => Object.fromEntries(Object.keys(BLACK).map((c) => [c, level]));
  const E = T.light;
  return {
    tl: track.tl,
    from: 'court',
    to: 'court',
    swapAt,
    blackUntil: b.sixteen,
    stays: true,
    sample(t, side) {
      track.tl.time(t);
      const s = track.state;
      if (side === 'before') return makeState(start, all(s.court));
      const lights = Object.fromEntries(Object.keys(BLACK).map((c) => [c, (EDUCATION_LIT[c as keyof PathState] as number) * s.house]));
      // A jersey is only as bright as the rafters: they come up with the first one.
      return makeState(endPose(tall), { ...lights, rafters: E.rafters * s.left, retireLeft: E.left * s.left, retireRight: E.right * s.right, retireMiddle: E.middle * s.middle, retireSpot: E.spot * s.middle });
    },
  };
}

export function buildEducation(reducedMotion: boolean, tall = false, start: Start = { pose: COURT_POSE }): SwapTimeline {
  return reducedMotion ? lightsOnly(tall, start) : moment(tall, start);
}

/**
 * The rafters to the court: one move of the head, the lens and a step back, from what is on screen (`now`) to
 * `to`, while every level returns to the standing court. Reduced motion takes the way every room does, black
 * in the middle, without changing place.
 */
export function buildEducationBack(reducedMotion: boolean, now: PathState, to: CameraPose = COURT_POSE): SwapTimeline {
  if (reducedMotion) return { ...buildBack(true, 'court', now, to), stays: true };
  const B = T.back;
  const from = poseOf(now);
  const [a, z] = [lookFrom(from.position, from.target), lookFrom(to.position, to.target)];
  const round = roundTo(a.yaw, z.yaw, 'short');
  const lights: Lights = { ...LIT, ...RETIRE_REST };
  const track: Track<{ move: number; light: number }> = createTrack({ move: 0, light: 0 });
  track.to(0, { move: 1 }, B.duration, B.ease);
  track.to(0, { light: 1 }, B.duration, B.light.ease);
  track.end(B.duration);
  return {
    tl: track.tl,
    from: 'court',
    to: 'court',
    swapAt: 0,
    blackUntil: 0,
    stays: true,
    sample(t) {
      track.tl.time(t);
      const { move, light } = track.state;
      if (t <= 0) return { ...now };
      if (move >= 1) return makeState(to, lights);
      const position = mixVec(from.position, to.position, move);
      const target = lookTo(position, a.yaw + round * move, mix(a.pitch, z.pitch, move), mix(reach(from), reach(to), move));
      const levels = Object.fromEntries(Object.entries(lights).map(([c, level]) => [c, mix(now[c as keyof PathState], level as number, light)]));
      return makeState({ position, target, fov: mix(from.fov, to.fov, move) }, levels);
    },
  };
}
