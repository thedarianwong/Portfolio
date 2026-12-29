// Camera keys for the intro, and the standing poses. src/paths may import only src/types, so the
// end frames (src/scene/rig.ts) are copied here; tests/paths/poses.test.ts keeps them in step.
// Lens: vertical FOV in degrees; mm is the full-frame equivalent (24 mm sensor height).
import type { CameraPose, PlaceId, RoomStop, Vec3 } from '../types';
import { REVEAL_TUNING, WALK_ROUTES, WALK_TUNING } from './tuning';

export const EYE_HEIGHT = 1.6;
/** The ball at the top of the key: the 3D frame centres on it, as the door's last frame does. */
export const BALL: Vec3 = { ...REVEAL_TUNING.ball };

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

/** A pose given in the court's coordinates, for a room that is part of the court. */
const onCourt = ({ position, target, lens }: { position: Vec3; target: Vec3; lens: number }): CameraPose => ({ position: { ...position }, target: { ...target }, fov: lens });

const copy = (p: CameraPose): CameraPose => ({ position: { ...p.position }, target: { ...p.target }, fov: p.fov });

/**
 * Standing poses (copy of src/scene/rig.ts END_FRAMES, origins from src/scene/layout.ts). The court
 * is REVEAL_TUNING.end, a room with a walk-in is its WALK_TUNING.<room>.end; the others are the M2 frames.
 */
export const PLACE_POSES: Record<PlaceId, CameraPose> = {
  court: copy(REVEAL_TUNING.end),
  projects: inRoom('projects', WALK_TUNING.projects.end),
  work: inRoom('work', WALK_TUNING.work.end),
  research: inRoom('research', WALK_TUNING.research.end),
  education: onCourt(WALK_TUNING.education.end),
  personal: pose([0, 0], [-5, -1.3], { x: 0, y: 0.5, z: -6.8 }, 60),
  press: pose([0, -80], [0, 5], { x: 0, y: 1.6, z: -4.5 }, 52),
};

/** A phone held upright stands somewhere else in these rooms (M5). The others keep their one pose. */
export const TALL_POSES: Partial<Record<PlaceId, CameraPose>> = {
  work: inRoom('work', WALK_TUNING.work.endTall),
  research: inRoom('research', WALK_TUNING.research.endTall),
  education: onCourt(WALK_TUNING.education.endTall),
};

/** Reveal end: the court's standing visitor pose (FR-26). */
export const COURT_POSE: CameraPose = PLACE_POSES.court;

/** Degrees from the front hoop to a tunnel, + right, seen from the standing spot. Its corridor runs the same way. */
export function headingTo(room: TunnelRoom): number {
  const { mouth } = WALK_ROUTES[room];
  const spot = COURT_POSE.position;
  return (Math.atan2(mouth.x - spot.x, spot.z - mouth.z) * 180) / Math.PI;
}

/** From the standing spot, facing a tunnel's mouth. */
function facingTunnel(room: TunnelRoom): RoomStop {
  const { mouth } = WALK_ROUTES[room];
  const { lookHeight, lens } = WALK_TUNING.every.tunnelStop;
  return { id: room, pose: { position: { ...COURT_POSE.position }, target: { x: mouth.x, y: lookHeight, z: mouth.z }, fov: lens } };
}

/** The court's five stops, left to right; the last leads to the first. The app gets them from roomStops('court'); here for the harness and the tests. */
export const COURT_STOPS: readonly RoomStop[] = [
  facingTunnel('press'),
  facingTunnel('projects'),
  { id: null, pose: copy(COURT_POSE) },
  facingTunnel('work'),
  facingTunnel('research'),
];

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
 * ball dead centre from 3.0 m, 47 deg above the floor, south-south-west of it. 36 deg = 36.9 mm.
 */
export const DROP_TOP: CameraPose = {
  position: TOP_POS,
  target: mmVec(along(TOP_POS, FACING, D.pitchDeg, D.lookDistance)),
  fov: D.fov,
};

/** Landed at eye height 1.6 m, eyes lifting off the ball to 28 deg below level. 50 deg = 25.7 mm. */
export const DROP_LAND: CameraPose = {
  position: LAND_POS,
  target: mmVec(along(LAND_POS, FACING, D.landPitchDeg, D.lookDistance)),
  fov: D.landFov,
};
