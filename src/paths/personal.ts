// Shoot Around, "Step Back" (docs/walkins/shoot-around/treatment.md, docs/specs/m5-b2-press-and-shoot-around.md):
// alone on the court, two dribbles, a step back, and a shot in slow motion that leaves the interests along its arc.
// Like The Retirement it plays on the court itself, with its own timeline. Every number is in
// WALK_TUNING.personal; the shot, the signs and where the visitor stands are in roomSets.ts.
import type { CameraPose, Vec3 } from '../types';
import { buildBack, carried, carryFor, lookFrom, lookTo, reach, roundTo, type Start } from './_template';
import { COURT_POSE, PLACE_POSES, TALL_POSES } from './poses';
import { arcAt, DROP_SECONDS, PLAY, RIM_LEVEL, SHOOT_STAND, SHOT } from './roomSets';
import { BLACK, createTrack, makeState, type Lights, type PathState, type SwapTimeline } from './track';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.personal;
const { alone, dribble, stepback, release, flight, swish, ball, reduced } = T;
const RAD = Math.PI / 180;
const { line, stepback: air } = SHOOT_STAND;

const ms = (seconds: number): number => Math.round(seconds * 1000) / 1000;
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** An angle the short way round. */
const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Every light of the court at one level. */
const court = (level: number): Lights => Object.fromEntries(Object.keys(BLACK).map((c) => [c, level]));

const E = T.light;
/** The light at `end`: the standing light of the room. */
export const PERSONAL_LIT: Lights = { ...court(E.reveal), tunnel: E.tunnel, shootKey: E.key, shootPlay: E.play, shootFlight: E.flight };

/** The gym's low light, `level` 0 (the cut is in full black) to 1 (as at `end`). */
const gym = (level: number): Lights => ({ ...court(E.reveal * level), tunnel: E.tunnel * level });

const endPose = (tall: boolean): CameraPose => (tall ? TALL_POSES.personal : undefined) ?? PLACE_POSES.personal;

type Beat = 'alone' | 'dribble' | 'stepback' | 'release' | 'flight' | 'swish' | 'end';

/** Beat times (seconds) for a visitor with `angle` degrees to turn to the hoop. The drop keeps its real speed, so a far turn shortens the slow motion. */
export function personalBeats(angle = 0): Record<Beat, number> {
  const first = ms(Math.max(alone.duration, angle / alone.speed));
  const back = ms(first + dribble.duration);
  const up = ms(back + stepback.duration);
  const away = ms(up + release.duration);
  const end = ms(Math.min(away + flight.duration + swish.duration, T.longest));
  return { alone: 0, dribble: first, stepback: back, release: up, flight: away, swish: ms(end - swish.duration), end };
}

interface Rig {
  /** 0 the view the visitor had .. 1 the hoop. */
  swing: number;
  /** 0 the standing spot .. 1 the line. */
  walk: number;
  step: number;
  /** Metres the eyes are up or down from the line's height. */
  rise: number;
  /** Degrees up. */
  pitch: number;
  lens: number;
  /** 0 the beat's own pitch .. 1 between the hoop and the ball. */
  find: number;
  /** 0 where the shot was taken .. 1 where the visitor stands at `end`. */
  drift: number;
  /** 0 on the ball .. 1 the end view. */
  settle: number;
  house: number;
  crowd: number;
  key: number;
  play: number;
  flight: number;
}

function moment(tall: boolean, { pose: start, speed = { yaw: 0, pitch: 0 } }: Start): SwapTimeline {
  const end = endPose(tall);
  const look = lookFrom(start.position, start.target);
  const rest = lookFrom(end.position, end.target);
  const round = roundTo(look.yaw, 0, 'short');
  const b = personalBeats(Math.abs(round) / RAD);
  const carry = carryFor(round, speed, b.dribble);
  const far = { from: reach(start), to: reach(end) };
  const slow = b.swish - b.flight;

  const track = createTrack<Rig>({
    swing: 0, walk: 0, step: 0, rise: 0, pitch: look.pitch / RAD, lens: start.fov, find: 0, drift: 0, settle: 0,
    house: 1, crowd: 1, key: 0, play: 0, flight: 0,
  });
  for (const [name, t] of Object.entries(b)) if (name !== 'end') track.label(name, t);
  const cue = (beat: number, c: { at: number; duration: number; ease: string }, values: Partial<Rig>): void => track.to(beat + c.at, values, c.duration, c.ease);

  track.to(0, { swing: 1, pitch: alone.pitch, lens: tall ? T.lensTall : T.lens }, b.dribble, alone.ease);
  track.to(0, { walk: 1 }, b.dribble + alone.walk.into, alone.walk.ease);
  cue(0, alone.house, { house: E.reveal });
  cue(0, alone.crowd, { crowd: E.reveal });
  cue(0, alone.key, { key: alone.key.level });
  track.to(b.dribble - alone.pickUp, { play: PLAY.caught }, alone.pickUp, ball.ease);

  // The ball's clock runs evenly from the hands to the release, so a dribble is a dribble whatever the beat.
  cue(b.dribble, dribble.look, { pitch: dribble.look.pitch });
  cue(b.dribble, dribble.lean, { rise: -dribble.lean.metres });
  track.to(b.dribble, { play: PLAY.dribbled }, dribble.duration, ball.ease);

  cue(b.stepback, stepback.step, { step: 1 });
  cue(b.stepback, stepback.up, { rise: air.y - line.y });
  cue(b.stepback, stepback.look, { pitch: stepback.look.pitch });
  cue(b.stepback, stepback.key, { key: E.key });
  track.to(b.stepback, { play: PLAY.steppedBack }, stepback.duration, ball.ease);
  track.to(b.release, { play: 1 }, release.duration, ball.ease);

  track.to(b.flight, { flight: RIM_LEVEL }, slow, ball.ease);
  track.to(b.swish, { flight: 1 }, DROP_SECONDS, ball.ease);
  cue(b.flight, flight.find, { find: 1 });
  cue(b.flight, flight.drift, { drift: 1 });
  cue(b.flight, flight.settle, { settle: 1, lens: end.fov });
  track.end(b.end);

  function pose(rig: Rig, t: number): CameraPose {
    if (t <= 0) return { position: { ...start.position }, target: { ...start.target }, fov: rig.lens };
    if (rig.settle >= 1 && rig.drift >= 1) return { position: { ...end.position }, target: { ...end.target }, fov: rig.lens };
    const shot: Vec3 = {
      x: mix(start.position.x, line.x, rig.walk),
      y: mix(start.position.y, line.y, rig.walk) + rig.rise,
      z: mix(mix(start.position.z, line.z, rig.walk), air.z, rig.step),
    };
    const position: Vec3 = { x: mix(shot.x, end.position.x, rig.drift), y: mix(shot.y, end.position.y, rig.drift), z: mix(shot.z, end.position.z, rig.drift) };
    const glide = carried(t, carry);
    // The ball as it was a moment ago, and the hoop: the eyes are between the two.
    const seen = lookFrom(position, arcAt(Math.min(1, Math.max(0, (t - flight.behind - b.flight) / slow))));
    const hoop = lookFrom(position, SHOT.rim);
    const own = { yaw: look.yaw + round * rig.swing + speed.yaw * glide, pitch: rig.pitch * RAD + speed.pitch * glide };
    const both = { yaw: own.yaw + near(mix(hoop.yaw, seen.yaw, flight.share) - own.yaw), pitch: mix(hoop.pitch, seen.pitch, flight.share) };
    const yaw = mix(own.yaw, both.yaw, rig.find);
    const pitch = mix(own.pitch, both.pitch, rig.find);
    const target = lookTo(position, mix(yaw, yaw + near(rest.yaw - yaw), rig.settle), mix(pitch, rest.pitch, rig.settle), mix(far.from, far.to, rig.swing));
    return { position, target, fov: rig.lens };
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
      return makeState(pose(rig, t), { ...court(rig.house), crowd: rig.crowd, shootKey: rig.key, shootPlay: rig.play, shootFlight: rig.flight });
    },
  };
}

/** Reduced motion: out, one cut of the view in full black, and the finished arc fades in sign by sign. The ball never moves on screen. */
function lightsOnly(tall: boolean, { pose: start }: Start): SwapTimeline {
  const { beats: b, swapAt, out, key } = reduced;
  const track = createTrack({ house: 1, key: 0 });
  for (const [name, t] of Object.entries(b)) if (name !== 'end') track.label(name, t);
  track.to(0, { house: 0 }, out.duration, out.ease);
  track.to(b.dribble, { key: E.key }, key.duration, key.ease);
  track.end(b.end);
  return {
    tl: track.tl,
    from: 'court',
    to: 'court',
    swapAt,
    blackUntil: b.dribble,
    stays: true,
    sample(t, side) {
      track.tl.time(t);
      const s = track.state;
      return side === 'before' ? makeState(start, court(s.house)) : makeState(endPose(tall), { ...PERSONAL_LIT, ...gym(s.key), shootKey: s.key });
    },
  };
}

export function buildPersonal(reducedMotion: boolean, tall = false, start: Start = { pose: COURT_POSE }): SwapTimeline {
  return reducedMotion ? lightsOnly(tall, start) : moment(tall, start);
}

/**
 * Back to the standing court, on the same steps as from a room: the one light goes out, the ball and the arc are put
 * away in the black, and the house comes up again. The place never changes.
 */
export function buildPersonalBack(reducedMotion: boolean, now: PathState, to: CameraPose = COURT_POSE): SwapTimeline {
  return { ...buildBack(reducedMotion, 'personal', now, to), from: 'court', stays: true };
}
