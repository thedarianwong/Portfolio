// Frame-rate-independent exponential smoothing: a = target + (a - target) * exp(-lambda * dt).
// The same lambda gives the same curve at 30, 60 or 144 fps. Pure, no three.js.
import type { CameraPose, Vec3 } from '../types';

/** lambda (1/s) that halves the remaining distance every `halfLife` seconds. */
export function lambdaFromHalfLife(halfLife: number): number {
  return Math.LN2 / Math.max(1e-6, halfLife);
}

export function damp(a: number, target: number, lambda: number, dt: number): number {
  return target + (a - target) * Math.exp(-lambda * Math.max(0, dt));
}

export function dampVec3(a: Vec3, target: Vec3, lambda: number, dt: number, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const k = Math.exp(-lambda * Math.max(0, dt));
  out.x = target.x + (a.x - target.x) * k;
  out.y = target.y + (a.y - target.y) * k;
  out.z = target.z + (a.z - target.z) * k;
  return out;
}

export interface PoseLambdas {
  position: number;
  target: number;
  fov: number;
}

/** Damps `a` toward `target` in place and returns it. */
export function dampPose(a: CameraPose, target: CameraPose, lambdas: PoseLambdas, dt: number): CameraPose {
  dampVec3(a.position, target.position, lambdas.position, dt, a.position);
  dampVec3(a.target, target.target, lambdas.target, dt, a.target);
  a.fov = damp(a.fov, target.fov, lambdas.fov, dt);
  return a;
}

export function copyPose(from: CameraPose, to?: CameraPose): CameraPose {
  if (!to) return { position: { ...from.position }, target: { ...from.target }, fov: from.fov };
  Object.assign(to.position, from.position);
  Object.assign(to.target, from.target);
  to.fov = from.fov;
  return to;
}
