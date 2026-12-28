// Pure camera maths for tests and layout checks: where a point lands on screen for a pose. No three.js import.
import type { CameraPose, Vec3 } from '../types';

export interface Ndc {
  /** -1 .. 1, +x right, +y up. */
  x: number;
  y: number;
  /** Distance in front of the camera along its view direction; at or below 0 means behind it. */
  depth: number;
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/** Same convention as THREE.PerspectiveCamera.lookAt with +y up: `fov` is the vertical field of view in degrees. */
export function project(pose: CameraPose, aspect: number, p: Vec3): Ndc {
  const forward = unit(sub(pose.target, pose.position));
  const right = unit(cross(forward, { x: 0, y: 1, z: 0 }));
  const up = cross(right, forward);
  const d = sub(p, pose.position);
  const depth = dot(d, forward);
  const t = Math.tan((pose.fov * Math.PI) / 360);
  return { x: dot(d, right) / (depth * t * aspect), y: dot(d, up) / (depth * t), depth };
}

/** Horizontal angle between the two poses' view directions in degrees, about the vertical axis. */
export function yawBetween(a: CameraPose, b: CameraPose): number {
  const ya = Math.atan2(a.target.x - a.position.x, -(a.target.z - a.position.z));
  const yb = Math.atan2(b.target.x - b.position.x, -(b.target.z - b.position.z));
  let d = ((yb - ya) * 180) / Math.PI;
  while (d > 180) d -= 360;
  while (d <= -180) d += 360;
  return d;
}
