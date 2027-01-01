// The net's swish when Shoot Around's ball drops through the front hoop: it bulges round the ball, is pulled down a little, snaps up
// and out as the ball leaves it, and swings to rest. The hoop's model carries the net (courtModels.ts marks its points); Shoot
// Around says how far its ball has dropped. At rest every value is 0 and the net is exactly as modelled.
import type * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { DROP_SECONDS } from '../paths/roomSets';

/** The net of public/assets/court/hoop.glb (src/scene/blender/hoop.py), metres: how deep it hangs, and its radius at the rim and at its bottom ring. */
export const NET = { depth: 0.43, top: 0.228, ring: 0.13 } as const;
const BALL = 0.12;
const DROP_SPEED = 2.5;

export interface NetPose {
  /** Where the ball is down the net: 0 at the rim, 1 at the net's bottom ring. */
  ball: number;
  /** How far the net is pushed out round the ball, metres. */
  bulge: number;
  /** The bottom ring's rise, metres (down is negative). */
  lift: number;
  /** How far the bottom ring opens (negative: closes), metres. */
  flare: number;
  /** 0 .. 1: the net catches the light as the ball goes through. */
  shine: number;
}

/** The net `t` seconds after the ball meets the rim. Pure. */
export function netAt(t: number): NetPose {
  if (t <= 0 || t >= DROP_SECONDS) return { ball: 0, bulge: 0, lift: 0, flare: 0, shine: 0 };
  const down = DROP_SPEED * t + 4.905 * t * t;
  const ball = down / NET.depth;
  const inside = Math.max(0, Math.min(1, down / 0.1, (NET.depth + BALL - down) / 0.12));
  const out = 0.14; // the ball is leaving the bottom ring
  const calm = (1 - t / DROP_SECONDS) ** 2;
  const s = t - out;
  // Up in about 0.1 s, then a swing that dies away.
  const snap = s <= 0 ? 0 : Math.sin(Math.min(s / 0.1, 1) * (Math.PI / 2)) * Math.exp(-3.2 * Math.max(0, s - 0.1)) * Math.cos(Math.max(0, s - 0.1) * 13) * calm;
  return { ball, bulge: 0.055 * inside, lift: 0.27 * snap - 0.05 * inside, flare: 0.1 * snap, shine: Math.max(inside, Math.abs(snap)) };
}

type U = ReturnType<typeof uniform<'float'>>;
export const netUniforms = Object.fromEntries((['ball', 'bulge', 'lift', 'flare', 'shine'] as const).map((k) => [k, uniform(0)])) as unknown as Record<keyof NetPose, U>;

export function setNet(t: number): void {
  const p = netAt(t);
  for (const k of Object.keys(p) as (keyof NetPose)[]) netUniforms[k].value = p[k];
}

/**
 * Marks the net's points on the hoop model: `net` = the way out from the net's axis (x, z) and how far down the net the point is
 * (0 at the rim, 1 at the bottom ring; 0 for every other part), and the model's metres per local unit.
 */
export function markNet(mesh: THREE.Mesh, root: THREE.Object3D, rim: { y: number; z: number }, Attribute: typeof THREE.BufferAttribute, v: THREE.Vector3): number {
  root.updateMatrixWorld(true);
  const pos = mesh.geometry.getAttribute('position');
  const net = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    const dz = v.z - rim.z;
    const r = Math.hypot(v.x, dz);
    const k = (rim.y - 0.012 - v.y) / (NET.depth - 0.012);
    // The net narrows from the rim to its ring; the rim's bracket beside it must stay still.
    if (Math.abs(r - (NET.top + (NET.ring - NET.top) * k)) > 0.022 || k <= 0 || k > 1.05) continue;
    net.set([v.x / r, dz / r, Math.min(1, k)], i * 3);
  }
  mesh.geometry.setAttribute('net', new Attribute(net, 3));
  return mesh.getWorldScale(v).x;
}
