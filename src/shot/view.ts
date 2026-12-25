// The front door's straight-on camera: a tiny pinhole projection from door metres to CSS pixels.
// Pure; draw.ts uses it and tests can too. The camera only pitches (no yaw, no roll).
import { DOOR, type Vec3 } from './arc';

export interface DoorCamera {
  pos: Vec3;
  /** Radians, positive looks up. */
  pitch: number;
  /** Focal length in CSS pixels. */
  focal: number;
  cx: number;
  cy: number;
}

export interface Projected {
  x: number;
  y: number;
  /** CSS pixels per door metre at this depth. */
  scale: number;
  depth: number;
}

export const NEAR = 0.05;

const EYE: Vec3 = { x: 0, y: 1.55, z: -0.5 };
const PITCH = 0.2;
/** Optical centre as a share of the height: a little above middle, so the arc's top fits. */
const CY = 0.37;

/** Focal length that keeps the hands, the arc's top and the backboard in frame at any aspect. */
export function fitFocal(width: number, height: number): number {
  return Math.max(1, Math.min(height * 0.9, width * 2));
}

export function doorCamera(width: number, height: number): DoorCamera {
  return { pos: { ...EYE }, pitch: PITCH, focal: fitFocal(width, height), cx: width / 2, cy: height * CY };
}

/** Camera-space coordinates: x right, y up, z forward along the view. */
export function toCamera(cam: DoorCamera, p: Vec3): Vec3 {
  const dx = p.x - cam.pos.x;
  const dy = p.y - cam.pos.y;
  const dz = p.z - cam.pos.z;
  const s = Math.sin(cam.pitch);
  const c = Math.cos(cam.pitch);
  return { x: dx, y: dy * c - dz * s, z: dy * s + dz * c };
}

function screen(cam: DoorCamera, q: Vec3): Projected {
  const k = cam.focal / q.z;
  return { x: cam.cx + q.x * k, y: cam.cy - q.y * k, scale: k, depth: q.z };
}

/** Screen position, or null when the point is behind the near plane. */
export function project(cam: DoorCamera, p: Vec3): Projected | null {
  const q = toCamera(cam, p);
  return q.z < NEAR ? null : screen(cam, q);
}

/** Both ends of a segment clipped to the near plane, or null when it is wholly behind. */
export function projectSegment(cam: DoorCamera, a: Vec3, b: Vec3): [Projected, Projected] | null {
  let qa = toCamera(cam, a);
  let qb = toCamera(cam, b);
  if (qa.z < NEAR && qb.z < NEAR) return null;
  if (qa.z < NEAR || qb.z < NEAR) {
    const t = (NEAR - qa.z) / (qb.z - qa.z);
    const cut = { x: qa.x + (qb.x - qa.x) * t, y: qa.y + (qb.y - qa.y) * t, z: NEAR };
    if (qa.z < NEAR) qa = cut;
    else qb = cut;
  }
  return [screen(cam, qa), screen(cam, qb)];
}

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** The ball during the follow-through: resting in the net, then dropping out of it. */
export function followBall(progress: number): Vec3 {
  const p = clamp01(progress);
  const fall = Math.max(0, (p - 0.4) / 0.6);
  // A little forward drift as it drops, so it stays ahead of the camera and in frame at the end.
  return { x: DOOR.rim.x, y: DOOR.rim.y - DOOR.netDepth * 0.7 - 2.3 * fall * fall, z: DOOR.rim.z + 0.7 * fall * fall };
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/**
 * The follow-through camera for progress 0..1: rushes toward the hoop while rising over the rim,
 * then drops through the ring after the ball, eyes on the ball the whole way down to the floor.
 * Pure in progress, so a timeline can seek it.
 */
export function followCamera(progress: number, width: number, height: number): DoorCamera {
  const p = clamp01(progress);
  const rim = DOOR.rim;
  const reach = 1 - Math.pow(1 - p, 2.2);
  const pos: Vec3 = {
    x: 0,
    y: EYE.y + (3.7 - EYE.y) * smooth(0, 0.5, p) - (3.7 - (rim.y - 0.75)) * smooth(0.55, 1, p),
    z: EYE.z + (rim.z - 0.02 - EYE.z) * reach,
  };
  const ball = followBall(p);
  const look = Math.atan2(ball.y - pos.y, Math.max(1e-3, ball.z - pos.z));
  // Starts exactly on the door camera (no jump on the first frame), then hands over to the look.
  const settle = smooth(0, 0.3, p);
  const pitch = PITCH + (look - PITCH) * settle;
  const focal = fitFocal(width, height) * (1 + 0.2 * smooth(0, 0.45, p));
  return { pos, pitch, focal, cx: width / 2, cy: height * (CY + (0.5 - CY) * settle) };
}
