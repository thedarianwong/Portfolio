// The Film room walk-in, "The Chase-down" (docs/walkins/film-room/treatment.md), on the shared pattern
// (_template.ts) with its own camera keys. Every number is in WALK_TUNING.research.
import { buildWalkIn, type KeyedShot, type StandingPose } from './_template';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.research;
const { hold, sprint, pin, freeze, reveal, end, endTall, reduced } = T;

/** The same tape on every screen; only the pull-back ends somewhere else on a phone. */
const shot = (stand: StandingPose): KeyedShot => ({
  from: { position: { x: 0, ...sprint.eye }, target: { x: 0, ...sprint.look }, lens: sprint.lens },
  keys: [
    { beat: 'pin', ...pin.lookUp, target: { y: pin.lookUp.y } },
    // Level at the top: the eye and its aim at one height.
    { beat: 'pin', ...pin.jump, position: { y: pin.jump.y }, target: { y: pin.jump.y } },
    { beat: 'reveal', ...reveal.back, position: stand.position, target: stand.target, lens: stand.lens },
  ],
  shake: [
    { beat: 'sprint', ...sprint.handheld, decay: false },
    { beat: 'pin', ...pin.shake, decay: true },
  ],
});

const walk = buildWalkIn({
  room: 'research',
  timing: { ...T, beats: [['sprint', sprint.duration], ['pin', pin.duration], ['freeze', freeze.duration], ['reveal', reveal.duration]] },
  keyed: { wide: shot(end), tall: shot(endTall) },
  end,
  endTall,
  // move:1 the court under the runner, move:2 the ball and the hands, move:3 the tape goes flat (at 0.5).
  // spot:1 the flash: nothing at 0 or 1, white halfway. spot:2 the tapes; the room has nothing on spot:3.
  cues: [
    { light: 'room:move:1', beat: 'hold', at: hold.swapAt, ...sprint.run },
    { light: 'room:key', beat: 'sprint', ...sprint.key },
    { light: 'room:move:2', beat: 'pin', ...pin.slam },
    { light: 'room:spot:1', beat: 'pin', ...pin.flash },
    { light: 'room:drape', beat: 'freeze', ...freeze.drain },
    { light: 'room:move:3', beat: 'freeze', ...freeze.flatten },
    { light: 'room:rise', beat: 'reveal', ...reveal.beam },
    { light: 'room:fill', beat: 'reveal', ...reveal.fill },
    { light: 'room:spot:2', beat: 'reveal', ...reveal.tapes },
    { light: 'room:spot:3', beat: 'reveal', ...reveal.tapes },
  ],
  // The paused tape comes up on the screen, then the room: no sprint, no shake, no flash.
  reduced: {
    ...reduced,
    still: ['room:move:1', 'room:move:2', 'room:move:3', 'room:spot:1', 'room:drape'],
    cues: [
      { light: 'room:key', beat: 'sprint', at: 0, ...reduced.light },
      { light: 'room:rise', beat: 'pin', at: 0, ...reduced.light },
      { light: 'room:fill', beat: 'freeze', at: 0, ...reduced.light },
      { light: 'room:spot:2', beat: 'reveal', at: 0, ...reduced.light },
      { light: 'room:spot:3', beat: 'reveal', at: 0, ...reduced.light },
    ],
  },
});

export const buildResearch = walk.build;
export const RESEARCH_BEATS = walk.beats as Readonly<Record<'turn' | 'pull' | 'tunnel' | 'hold' | 'sprint' | 'pin' | 'freeze' | 'reveal' | 'end', number>>;
