// Standing visitor poses. Eye height 1.6 m everywhere (FR-26). No tweens in M2.
import type { CameraPose, PlaceId, Vec3 } from '../types';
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
  // Centre court, looking across at the north tunnel and the jumbotron.
  court: pose('court', [0, 8.8], { x: 0, y: 8.4, z: -10 }, 75),
  // Walk of Fame: standing on the carpet at the hall's door end, looking up the hall at the three frames (camera-dev's final pose, M4-1).
  projects: pose('projects', [0, 0.6], { x: 0, y: 3.4, z: -17.4 }, 62),
  // Locker room: down the aisle between the two walls.
  work: pose('work', [0, 7.6], { x: 0, y: 1.4, z: -4 }, 72),
  // Film room: the tape shelf in the dark.
  research: pose('research', [0, 3.5], { x: 0, y: 1.5, z: -7.2 }, 55),
  // Education hangs in the rafters: look up from the court.
  education: pose('education', [0, 4], { x: 0, y: 9, z: -6 }, 70),
  // Personal interests are played on the court floor: look at the ball at centre.
  personal: pose('personal', [-5, 5.5], { x: 0, y: 0.5, z: 0 }, 60),
  // Press room: podium and backdrop.
  press: pose('press', [0, 5], { x: 0, y: 1.6, z: -4.5 }, 52),
};

export function endFrame(place: PlaceId): CameraPose {
  const p = END_FRAMES[place];
  return { position: { ...p.position }, target: { ...p.target }, fov: p.fov };
}
