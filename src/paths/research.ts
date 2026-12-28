// The Film room walk-in, "The Layup" (docs/walkins/film-room/treatment.md), on the shared pattern
// (_template.ts) with its own camera keys. Every number is in WALK_TUNING.research.
import { buildWalkIn, type KeyedShot, type StandingPose } from './_template';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.research;
const { hold, drive, layup, score, freeze, reveal, end, endTall, reduced } = T;

/** The same tape on every screen; only the pull-back ends somewhere else on a phone. */
const shot = (stand: StandingPose): KeyedShot => ({
  from: { position: { x: 0, ...drive.eye }, target: { x: 0, ...drive.look }, lens: drive.lens },
  keys: [
    { beat: 'drive', ...drive.lookUp, target: { y: drive.lookUp.y } },
    { beat: 'drive', ...drive.gather, position: { y: drive.gather.y } },
    { beat: 'layup', ...layup.jump, position: { y: layup.jump.y } },
    { beat: 'layup', ...layup.look, target: { y: layup.look.y } },
    // Level at the top: the eye and its aim at one height.
    { beat: 'score', ...score.level, target: { y: layup.jump.y } },
    { beat: 'reveal', ...reveal.back, position: stand.position, target: stand.target, lens: stand.lens },
  ],
  shake: [{ beat: 'drive', ...drive.handheld, decay: false }],
});

const walk = buildWalkIn({
  room: 'research',
  timing: { ...T, beats: [['drive', drive.duration], ['layup', layup.duration], ['score', score.duration], ['freeze', freeze.duration], ['reveal', reveal.duration]] },
  keyed: { wide: shot(end), tall: shot(endTall) },
  end,
  endTall,
  // move:1 the court under the runner, move:2 the right hand and the ball, move:3 the tape goes flat (at
  // 0.5). spot:2 the tapes; the room has nothing on spot:1 and spot:3.
  cues: [
    { light: 'room:move:1', beat: 'hold', at: hold.swapAt, ...drive.run },
    { light: 'room:key', beat: 'drive', ...drive.key },
    { light: 'room:move:2', beat: 'layup', ...layup.lift },
    { light: 'room:move:2', beat: 'layup', ...layup.ball },
    { light: 'room:drape', beat: 'freeze', ...freeze.drain },
    { light: 'room:move:3', beat: 'freeze', ...freeze.flatten },
    { light: 'room:rise', beat: 'reveal', ...reveal.beam },
    { light: 'room:fill', beat: 'reveal', ...reveal.fill },
    { light: 'room:spot:2', beat: 'reveal', ...reveal.tapes },
    { light: 'room:spot:1', beat: 'reveal', ...reveal.tapes },
    { light: 'room:spot:3', beat: 'reveal', ...reveal.tapes },
  ],
  // The paused tape comes up on the screen, then the room: no drive, no jump.
  reduced: {
    ...reduced,
    still: ['room:move:1', 'room:move:2', 'room:move:3', 'room:drape'],
    cues: [
      { light: 'room:key', beat: 'drive', at: 0, ...reduced.light },
      { light: 'room:rise', beat: 'layup', at: 0, ...reduced.light },
      { light: 'room:fill', beat: 'score', at: 0, ...reduced.light },
      { light: 'room:spot:2', beat: 'reveal', at: 0, ...reduced.light },
      { light: 'room:spot:1', beat: 'reveal', at: 0, ...reduced.light },
      { light: 'room:spot:3', beat: 'reveal', at: 0, ...reduced.light },
    ],
  },
});

export const buildResearch = walk.build;
export const RESEARCH_BEATS = walk.beats as Readonly<Record<'turn' | 'pull' | 'tunnel' | 'hold' | 'drive' | 'layup' | 'score' | 'freeze' | 'reveal' | 'end', number>>;
