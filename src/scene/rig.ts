// Standing visitor poses. Eye height 1.6 m everywhere (FR-26). No tweens in M2.
import type { CameraPose, PlaceId, RetireLevel, RevealLight, RoomMove, ShootLevel, Vec3, WalkLight } from '../types';
import { PRESS_SET, SHOOT_LOOK, SHOOT_LOOK_TALL, SHOOT_STAND } from '../paths/roomSets';
import { hoopPose } from './courtLayout';
import { PLACE_ORIGIN } from './layout';
import { REVEAL_LIGHTS } from './reveal';

export const EYE_HEIGHT = 1.6;

function pose(place: PlaceId, pos: [number, number], target: Vec3, fov: number): CameraPose {
  const o = PLACE_ORIGIN[place];
  return {
    position: { x: o.x + pos[0], y: EYE_HEIGHT, z: o.z + pos[1] },
    target: { x: o.x + target.x, y: target.y, z: o.z + target.z },
    fov,
  };
}

function roomPose(place: PlaceId, eyes: Vec3, target: Vec3, fov: number): CameraPose {
  const o = PLACE_ORIGIN[place];
  return { position: { x: o.x + eyes.x, y: eyes.y, z: o.z + eyes.z }, target: { x: o.x + target.x, y: target.y, z: o.z + target.z }, fov };
}

export const END_FRAMES: Record<PlaceId, CameraPose> = {
  // Centre court (M5-C), looking at the front hoop, the jerseys and the jumbotron: the hoop view, the first one.
  court: hoopPose(),
  // Hall of Fame: standing on the carpet at the hall's door end, looking up the hall at the three frames (camera-dev's final pose, M4-1).
  projects: pose('projects', [0, 0.6], { x: 0, y: 3.4, z: -17.4 }, 62),
  // Locker room (M5, wide screens): inside the door, the ring of lockers from bay -4 to 4 in frame.
  work: pose('work', [0, 3.2], { x: 0, y: 1.3, z: -4.6 }, 52),
  // Film room (M5, wide screens): the screen, the tapes on their shelf and the whiteboard.
  research: pose('research', [0, 0], { x: 0, y: 2.1, z: -6 }, 50),
  // Education hangs in the rafters: look up from the court (M5-C: 6.8 m up the court with the rest).
  // The Retirement's end view: standing at the spot of the walk-in's end, looking up at the three jerseys (WALK_TUNING.education.end).
  education: pose('education', [0, 0.8], { x: 0, y: 8.74, z: -10.2 }, 40),
  // Shoot Around: standing behind the arc, looking up along it at every sign and the rim (WALK_TUNING.personal.end).
  personal: { position: { ...SHOOT_STAND.end }, target: { ...SHOOT_LOOK }, fov: 54 },
  // Press Conference: the view from the chair, over the mic (WALK_TUNING.press.end).
  press: roomPose('press', PRESS_SET.seat.eyes, { x: 0, y: 1.35, z: -4.5 }, 52),
};

/** Phones held upright get their own standing pose in these two rooms (M5). The Hall of Fame keeps its single pose. */
export const END_FRAMES_TALL: Partial<Record<PlaceId, CameraPose>> = {
  // Locker room: the middle, bay 0 and about half of bays -1 and 1.
  work: pose('work', [0, 0], { x: 0, y: 1.25, z: -4.6 }, 56),
  // Film room: further forward and wider, so the screen and all four tapes fit.
  research: pose('research', [0, 1.7], { x: 0, y: 2.0, z: -6 }, 67),
  // The Retirement on a phone held upright (WALK_TUNING.education.endTall).
  education: pose('education', [0, 0.8], { x: 0, y: 7.95, z: -10.2 }, 70),
  // Shoot Around and the Press Conference on a phone: a wider lens, and the press view looks lower (the panel covers the bottom 45%).
  personal: { position: { ...SHOOT_STAND.endTall }, target: { ...SHOOT_LOOK_TALL }, fov: 74 },
  press: roomPose('press', PRESS_SET.seat.eyes, { x: 0, y: 0.45, z: -4.5 }, 66),
};

/** A level the scene holds: a reveal light, a walk light, a room move or one of the Retirement's. */
export type LevelName = RevealLight | WalkLight | RoomMove | RetireLevel | ShootLevel;

/**
 * The light a room stands in at its end, and on a deep link (no timeline plays there). Keyed by level name; a level not listed is 1
 * (spot, 0). Copied from WALK_TUNING.education.light (a test keeps them equal).
 */
export const STANDING_LIGHT: Partial<Record<PlaceId, Partial<Record<LevelName, number>>>> = {
  education: Object.fromEntries([
    ...['house:1', 'house:2', 'house:3', 'house:4'].map((l) => [l, 0.35]),
    ...['sign:projects', 'sign:work', 'sign:research', 'sign:press'].map((l) => [l, 0.3]),
    ['jumbotron', 0.35],
    ['retire:spot', 0.7],
  ]),
  // Shoot Around (WALK_TUNING.personal.light): the house is out, one light, the ball down and the arc lit.
  personal: Object.fromEntries([...REVEAL_LIGHTS.map((l) => [l, 0.16]), ['tunnel', 0.16], ['shoot:key', 1], ['shoot:play', 1], ['shoot:flight', 1]]),
};

/** `aspect` is width over height; below 1 the tall pose is used where there is one. */
export function endFrame(place: PlaceId, aspect = Infinity): CameraPose {
  const p = (aspect < 1 ? END_FRAMES_TALL[place] : undefined) ?? END_FRAMES[place];
  return { position: { ...p.position }, target: { ...p.target }, fov: p.fov };
}
