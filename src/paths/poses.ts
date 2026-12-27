// Camera keys for the intro, and the M2 standing poses. src/paths may import only src/types, so the
// M2 end frames (src/scene/rig.ts) are copied here; tests/paths/poses.test.ts keeps them in step.
// Lens: vertical FOV in degrees; mm is the full-frame equivalent (24 mm sensor height).
import type { CameraPose, PlaceId, Vec3 } from '../types';
import { REVEAL_TUNING, WALK_TUNING } from './tuning';

export const EYE_HEIGHT = 1.6;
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

/** The rooms with a tunnel, and where they stand in the scene (src/scene/layout.ts PLACE_ORIGIN). */
export type TunnelRoom = 'projects' | 'work' | 'research' | 'press';
const ROOM_ORIGIN: Record<TunnelRoom, Vec3> = {
  projects: { x: -80, y: 0, z: 0 },
  work: { x: 80, y: 0, z: 0 },
  research: { x: 0, y: 0, z: 80 },
  press: { x: 0, y: 0, z: -80 },
};

/** A pose given in a room's own coordinates. */
export function inRoom(room: TunnelRoom, { position, target, lens }: { position: Vec3; target: Vec3; lens: number }): CameraPose {
  const o = ROOM_ORIGIN[room];
  const at = (v: Vec3): Vec3 => ({ x: o.x + v.x, y: o.y + v.y, z: o.z + v.z });
  return { position: at(position), target: at(target), fov: lens };
}

const copy = (p: CameraPose): CameraPose => ({ position: { ...p.position }, target: { ...p.target }, fov: p.fov });

/**
 * Standing poses (copy of src/scene/rig.ts END_FRAMES, origins from src/scene/layout.ts). The court
 * is camera-dev's REVEAL_TUNING.end (M3-L), the Walk of Fame is WALK_TUNING.projects.end (M4-1); the
 * other rooms are the M2 frames.
 */
export const PLACE_POSES: Record<PlaceId, CameraPose> = {
  court: copy(REVEAL_TUNING.end),
  projects: inRoom('projects', WALK_TUNING.projects.end),
  work: pose([80, 0], [0, 7.6], { x: 0, y: 1.4, z: -4 }, 72),
  research: pose([0, 80], [0, 3.5], { x: 0, y: 1.5, z: -7.2 }, 55),
  education: pose([0, 0], [0, 4], { x: 0, y: 9, z: -6 }, 70),
  personal: pose([0, 0], [-5, 5.5], { x: 0, y: 0.5, z: 0 }, 60),
  press: pose([0, -80], [0, 5], { x: 0, y: 1.6, z: -4.5 }, 52),
};

/** Reveal end: the court's standing visitor pose (FR-26). */
export const COURT_POSE: CameraPose = PLACE_POSES.court;

const D = REVEAL_TUNING.drop;
const toRad = Math.PI / 180;
/** Millimetre grid, so a seek back to the first frame gives back exactly these numbers. */
const mm = (v: number): number => Math.round(v * 1000) / 1000;
const mmVec = (v: Vec3): Vec3 => ({ x: mm(v.x), y: mm(v.y), z: mm(v.z) });

/** A point `dist` metres from `from` along yaw (0 = north, +right) and pitch (+up), in degrees. */
export function along(from: Vec3, yawDeg: number, pitchDeg: number, dist: number): Vec3 {
  const y = yawDeg * toRad;
  const p = pitchDeg * toRad;
  return { x: from.x + dist * Math.sin(y) * Math.cos(p), y: from.y + dist * Math.sin(p), z: from.z - dist * Math.cos(y) * Math.cos(p) };
}

/** Facing the ball from the drop's azimuth. */
const FACING = -D.azimuthDeg;
const TOP_POS = mmVec(along(BALL, FACING + 180, -D.pitchDeg, D.ballDistance));
const LAND_POS: Vec3 = { ...TOP_POS, y: EYE_HEIGHT };

/**
 * First 3D frame, under the crossfade: the door's last frame copied (REVEAL_TUNING.drop): the
 * ball dead centre from 1.98 m, 68.7 deg above the floor, south-south-west of it. 50 deg = 25.7 mm.
 */
export const DROP_TOP: CameraPose = {
  position: TOP_POS,
  target: mmVec(along(TOP_POS, FACING, D.pitchDeg, D.lookDistance)),
  fov: D.fov,
};

/** Landed at eye height 1.6 m, eyes lifting off the ball to 40 deg below level. 58 deg = 21.7 mm. */
export const DROP_LAND: CameraPose = {
  position: LAND_POS,
  target: mmVec(along(LAND_POS, FACING, D.landPitchDeg, D.lookDistance)),
  fov: D.landFov,
};
