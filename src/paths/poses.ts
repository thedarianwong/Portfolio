// Camera keys for the intro, and the M2 standing poses. src/paths may import only src/types, so the
// M2 end frames (src/scene/rig.ts) are copied here; tests/paths/poses.test.ts keeps them in step.
// Lens: vertical FOV in degrees; mm is the full-frame equivalent (24 mm sensor height).
import type { CameraPose, PlaceId, Vec3 } from '../types';

export const EYE_HEIGHT = 1.6;
/** The 3D rim is 3.05 m up; the drop starts just under it. */
export const DROP_TOP_Y = 2.9;
/** The centre-court ball (src/scene/arena.ts): the 3D frame centres on it, as the door's last frame does. */
export const BALL: Vec3 = { x: 0, y: 0.12, z: 0 };

/** Vertical FOV (deg) for a lens in mm on a 24 mm tall sensor. */
export function fovFromMm(mm: number): number {
  return (2 * Math.atan(12 / mm) * 180) / Math.PI;
}

/** Lens in mm (24 mm sensor height) for a vertical FOV in degrees. */
export function mmFromFov(fov: number): number {
  return 12 / Math.tan((fov * Math.PI) / 360);
}

function pose(origin: [number, number], pos: [number, number], target: Vec3, fov: number): CameraPose {
  return {
    position: { x: origin[0] + pos[0], y: EYE_HEIGHT, z: origin[1] + pos[1] },
    target: { x: origin[0] + target.x, y: target.y, z: origin[1] + target.z },
    fov,
  };
}

/** M2 standing poses (copy of src/scene/rig.ts END_FRAMES, origins from src/scene/layout.ts). */
export const PLACE_POSES: Record<PlaceId, CameraPose> = {
  court: pose([0, 0], [0, 8.5], { x: 0, y: 8.1, z: -11.5 }, 75),
  projects: pose([-80, 0], [0, 7.2], { x: 0, y: 1.9, z: -7.5 }, 70),
  work: pose([80, 0], [0, 7.6], { x: 0, y: 1.4, z: -4 }, 72),
  research: pose([0, 80], [0, 3.5], { x: 0, y: 1.5, z: -7.2 }, 55),
  education: pose([0, 0], [0, 4], { x: 0, y: 9, z: -6 }, 70),
  personal: pose([0, 0], [-5, 5.5], { x: 0, y: 0.5, z: 0 }, 60),
  press: pose([0, -80], [0, 5], { x: 0, y: 1.6, z: -4.5 }, 52),
};

/** Reveal end: standing at centre court, every destination in view (FR-26). 75 deg = 15.6 mm. */
export const COURT_POSE: CameraPose = PLACE_POSES.court;

/**
 * First 3D frame, under the crossfade: just under rim height, eyes on the ball (pitch -37.7 deg).
 * 50 deg (25.7 mm) matches the door's last frame (its focal is 1.2x fitFocal, about 50 deg at any
 * aspect). The drop is a pure crane down to DROP_LAND.
 */
export const DROP_TOP: CameraPose = {
  position: { x: 0, y: DROP_TOP_Y, z: 3.6 },
  target: { ...BALL },
  fov: 50,
};

/** Landed at eye height 1.6 m, still on the ball (pitch -22.3 deg). 58 deg = 21.7 mm. */
export const DROP_LAND: CameraPose = {
  position: { x: 0, y: EYE_HEIGHT, z: 3.6 },
  target: { ...BALL },
  fov: 58,
};
