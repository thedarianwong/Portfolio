// Standing visitor poses. Eye height 1.6 m everywhere (FR-26). No tweens in M2.
import type { CameraPose, PlaceId, Vec3 } from '../types';
import { hoopPose } from './courtLayout';
import { PLACE_ORIGIN } from './layout';

export const EYE_HEIGHT = 1.6;

function pose(place: PlaceId, pos: [number, number], target: Vec3, fov: number): CameraPose {
  const o = PLACE_ORIGIN[place];
  return {
    position: { x: o.x + pos[0], y: EYE_HEIGHT, z: o.z + pos[1] },
    target: { x: o.x + target.x, y: target.y, z: o.z + target.z },
    fov,
  };
}

export const END_FRAMES: Record<PlaceId, CameraPose> = {
  // Centre court (M5-C), looking at the front hoop, the jerseys and the jumbotron: the hoop view, the first one.
  court: hoopPose(),
  // Walk of Fame: standing on the carpet at the hall's door end, looking up the hall at the three frames (camera-dev's final pose, M4-1).
  projects: pose('projects', [0, 0.6], { x: 0, y: 3.4, z: -17.4 }, 62),
  // Locker room (M5, wide screens): inside the door, the ring of lockers from bay -4 to 4 in frame.
  work: pose('work', [0, 3.2], { x: 0, y: 1.3, z: -4.6 }, 52),
  // Film room (M5, wide screens): the screen, the tapes on their shelf and the whiteboard.
  research: pose('research', [0, 0], { x: 0, y: 2.1, z: -6 }, 50),
  // Education hangs in the rafters: look up from the court (M5-C: 6.8 m up the court with the rest).
  education: pose('education', [0, -2.8], { x: 0, y: 9, z: -12.8 }, 70),
  // Personal interests are played on the court floor: look at the ball at centre.
  personal: pose('personal', [-5, -1.3], { x: 0, y: 0.5, z: -6.8 }, 60),
  // Press room: podium and backdrop.
  press: pose('press', [0, 5], { x: 0, y: 1.6, z: -4.5 }, 52),
};

/** Phones held upright get their own standing pose in these two rooms (M5). The Walk of Fame keeps its single pose. */
export const END_FRAMES_TALL: Partial<Record<PlaceId, CameraPose>> = {
  // Locker room: the middle, bay 0 and about half of bays -1 and 1.
  work: pose('work', [0, 0], { x: 0, y: 1.25, z: -4.6 }, 56),
  // Film room: further forward and wider, so the screen and all four tapes fit.
  research: pose('research', [0, 1.7], { x: 0, y: 2.0, z: -6 }, 62),
};

/** `aspect` is width over height; below 1 the tall pose is used where there is one. */
export function endFrame(place: PlaceId, aspect = Infinity): CameraPose {
  const p = (aspect < 1 ? END_FRAMES_TALL[place] : undefined) ?? END_FRAMES[place];
  return { position: { ...p.position }, target: { ...p.target }, fov: p.fov };
}
