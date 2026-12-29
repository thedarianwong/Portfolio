// The Press Conference walk-in, "Next Question" (docs/walkins/press-conference/treatment.md), on the shared pattern
// (_template.ts) with its own camera keys. Every number is in WALK_TUNING.press, the set in roomSets.ts.
import { buildWalkIn, type CameraKey, type KeyedShot, type StandingPose } from './_template';
import { PRESS_SET } from './roomSets';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.press;
const { hold, stairs, flash, sit, question, end, endTall, reduced } = T;
const { stage, steps, entrance } = PRESS_SET;

/** One key per step: the eyes go up with the leg, not on a ramp. */
const climb: CameraKey[] = Array.from({ length: steps.count }, (_, i) => ({
  beat: 'stairs',
  at: stairs.step.at + i * stairs.step.every,
  duration: stairs.step.duration,
  ease: stairs.step.ease,
  position: { y: stairs.eyes + (stage.height * (i + 1)) / steps.count },
}));

const shot = (stand: StandingPose, lens: number): KeyedShot => ({
  from: { position: { x: entrance.x, y: stairs.eyes, z: entrance.z }, target: stairs.look, lens },
  keys: [
    { beat: 'hold', at: hold.swapAt, duration: stairs.walk.duration, ease: stairs.walk.ease, position: { x: stairs.walk.toX } },
    { beat: 'hold', at: hold.swapAt, duration: stairs.aside.duration, ease: stairs.aside.ease, position: { z: stairs.aside.toZ } },
    ...climb,
    { beat: 'flash', ...flash.walk, position: flash.walk.to },
    { beat: 'flash', ...flash.look },
    { beat: 'sit', ...sit.over, position: { x: stand.position.x, z: stand.position.z } },
    { beat: 'sit', ...sit.down, position: { y: stand.position.y - sit.dip.metres } },
    { beat: 'sit', at: sit.down.at + sit.down.duration, duration: sit.dip.duration, ease: sit.dip.ease, position: { y: stand.position.y } },
    { beat: 'sit', ...sit.look, target: stand.target, lens: stand.lens },
  ],
  shake: [{ beat: 'flash', ...flash.gait, decay: false }],
});

const walk = buildWalkIn({
  room: 'press',
  timing: { ...T, beats: [['stairs', stairs.duration], ['flash', flash.duration], ['sit', sit.duration], ['question', question.duration]] },
  keyed: { wide: shot(end, stairs.lens), tall: shot(endTall, stairs.lensTall) },
  end,
  endTall,
  // rise the light over the stage's edge, key the table, fill the reporters, drape the flashes' clock, move:1 the
  // raised hand, spot:1 the light on it. The room has nothing on spot:2 and spot:3.
  cues: [
    { light: 'room:rise', beat: 'stairs', ...stairs.rise },
    { light: 'room:key', beat: 'stairs', ...stairs.key },
    { light: 'room:drape', beat: 'flash', at: 0, duration: flash.duration, ease: flash.flashes.ease },
    { light: 'room:fill', beat: 'flash', ...flash.fill },
    { light: 'room:key', beat: 'sit', ...sit.key },
    { light: 'room:fill', beat: 'sit', ...sit.fill },
    { light: 'room:move:1', beat: 'question', ...question.hand },
    { light: 'room:spot:1', beat: 'question', ...question.asker },
    { light: 'room:spot:2', beat: 'question', ...question.asker },
    { light: 'room:spot:3', beat: 'question', ...question.asker },
  ],
  reduced: {
    ...reduced,
    still: ['room:move:1', 'room:move:2', 'room:move:3', 'room:drape'],
    cues: [
      { light: 'room:rise', beat: 'stairs', at: 0, ...reduced.light },
      { light: 'room:fill', beat: 'flash', at: 0, ...reduced.light },
      { light: 'room:key', beat: 'sit', at: 0, ...reduced.light },
      { light: 'room:spot:1', beat: 'question', at: 0, ...reduced.light },
      { light: 'room:spot:2', beat: 'question', at: 0, ...reduced.light },
      { light: 'room:spot:3', beat: 'question', at: 0, ...reduced.light },
    ],
  },
});

export const buildPress = walk.build;
export const PRESS_BEATS = walk.beats as Readonly<Record<'turn' | 'pull' | 'tunnel' | 'hold' | 'stairs' | 'flash' | 'sit' | 'question' | 'end', number>>;
