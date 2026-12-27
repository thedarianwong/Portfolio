// The Locker room walk-in, "Got Traded" (docs/walkins/locker-room/treatment.md), on the shared pattern
// (_template.ts) with its own camera keys. Every number is in WALK_TUNING.work.
import { buildWalkIn, type KeyedShot, type StandingPose } from './_template';
import { WALK_TUNING } from './tuning';

const T = WALK_TUNING.work;
const { hold, buzz, door, locker, end, endTall, reduced } = T;

/** The same walk on every screen; a phone goes on to the centre of the ring. */
const shot = (stand: StandingPose): KeyedShot => ({
  from: { position: { x: 0, y: stand.position.y, z: buzz.fromZ }, target: { x: 0, y: buzz.eyesFrom, z: stand.target.z }, lens: buzz.lens },
  keys: [
    { beat: 'hold', at: hold.swapAt, duration: buzz.walk.duration, ease: buzz.walk.ease, position: { z: buzz.walk.toZ } },
    { beat: 'buzz', ...buzz.dip, target: { y: buzz.dip.y } },
    { beat: 'door', ...door.gap, target: { y: door.gap.y } },
    { beat: 'door', ...door.step, position: { z: door.step.toZ } },
    { beat: 'door', ...door.lift, target: { y: door.lift.y } },
    { beat: 'door', ...door.walk, position: { z: stand.position.z } },
    { beat: 'locker', ...locker.look },
    { beat: 'locker', ...locker.lens, lens: locker.lens.fov },
    { beat: 'locker', ...locker.widen, target: stand.target, lens: stand.lens },
  ],
});

const walk = buildWalkIn({
  room: 'work',
  timing: { ...T, beats: [['buzz', buzz.duration], ['door', door.duration], ['locker', locker.duration]] },
  keyed: { wide: shot(end), tall: shot(endTall) },
  end,
  endTall,
  // move:1 the phone (0.5 is up, 1 is away), move:2 the door, move:3 the plate. spot:1 the phone's glow,
  // spot:3 that plate's lamp and jersey, spot:2 the other lockers. The room has nothing on `drape`.
  cues: [
    { light: 'room:spot:1', beat: 'buzz', ...buzz.glow },
    { light: 'room:move:1', beat: 'buzz', ...buzz.phone },
    { light: 'room:move:1', beat: 'door', ...door.phone },
    { light: 'room:rise', beat: 'door', ...door.line },
    { light: 'room:move:2', beat: 'door', ...door.swing },
    { light: 'room:rise', beat: 'door', ...door.spill },
    { light: 'room:fill', beat: 'door', ...door.fill },
    { light: 'room:key', beat: 'locker', ...locker.key },
    { light: 'room:move:3', beat: 'locker', ...locker.plate },
    { light: 'room:spot:3', beat: 'locker', ...locker.lampAndJersey },
    { light: 'room:spot:2', beat: 'locker', ...locker.others },
    { light: 'room:drape', beat: 'locker', ...locker.others },
    { light: 'room:fill', beat: 'locker', ...locker.fill },
  ],
  // The finished room fades up: no phone, no door, no plate.
  reduced: {
    ...reduced,
    still: ['room:move:1', 'room:move:2', 'room:move:3'],
    cues: [
      { light: 'room:fill', beat: 'buzz', at: 0, ...reduced.fill },
      { light: 'room:rise', beat: 'buzz', at: 0, ...reduced.light },
      { light: 'room:spot:1', beat: 'buzz', at: 0, ...reduced.light },
      { light: 'room:key', beat: 'door', at: 0, ...reduced.light },
      { light: 'room:spot:3', beat: 'door', at: 0, ...reduced.light },
      { light: 'room:spot:2', beat: 'locker', at: 0, ...reduced.light },
      { light: 'room:drape', beat: 'locker', at: 0, ...reduced.light },
    ],
  },
});

export const buildWork = walk.build;
export const WORK_BEATS = walk.beats as Readonly<Record<'turn' | 'pull' | 'tunnel' | 'hold' | 'buzz' | 'door' | 'locker' | 'end', number>>;
