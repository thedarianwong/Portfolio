// The courtside audience as instances: one chair mesh, and four figure variants of three parts each (skin, hair, clothes),
// every instance tinted on its own. They idle with a slow sway in the vertex shader.
import * as THREE from 'three/webgpu';
import { attribute, float, instanceIndex, positionLocal, smoothstep, sin, time, vec3, vec4 } from 'three/tsl';
import type { QualityTier } from '../types';
import { audienceSeats, type Seat } from './courtAudience';
import { tagReveal, type RevealUniforms } from './revealNodes';

/** A model part with its node's transform baked in and float attributes (the glb's are quantised). */
function bake(mesh: THREE.Mesh, root: THREE.Object3D): THREE.BufferGeometry {
  root.updateMatrixWorld(true);
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color'] as const) {
    const a = src.getAttribute(name);
    if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  g.applyMatrix4(mesh.matrixWorld);
  g.computeBoundingSphere();
  return g;
}

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh);
  });
  return list;
};

export interface AudienceSet {
  chairs(model: THREE.Object3D): THREE.Object3D;
  people(model: THREE.Object3D): THREE.Object3D;
  setTier(tier: QualityTier): void;
  seats: readonly Seat[];
}

export function createAudience(tier: QualityTier, reveal: RevealUniforms): AudienceSet {
  const seats = audienceSeats('high');
  const seated = new Map<QualityTier, number>();
  const counts = (t: QualityTier): { chairs: number } => {
    if (!seated.has(t)) seated.set(t, audienceSeats(t).length);
    return { chairs: seated.get(t) as number };
  };
  const meshes: { mesh: THREE.InstancedMesh; seatOf: number[] }[] = [];
  const sway = (amount: number): ReturnType<typeof vec3> => {
    const phase = float(instanceIndex).mul(2.399);
    const h = smoothstep(0.35, 1.05, positionLocal.y);
    return vec3(sin(time.mul(1.1).add(phase)).mul(0.012 * amount).mul(h), sin(time.mul(2.3).add(phase.mul(1.7))).mul(0.005 * amount).mul(h), 0) as never;
  };
  const material = (swayAmount: number, k: number): THREE.MeshBasicNodeMaterial => {
    // Unlit: a dim, even light like the painted crowd's, scaled by the reveal's house level, each instance tinted on its own.
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
    const c = attribute('color', 'vec4');
    m.colorNode = vec4(c.x.mul(k), c.y.mul(k), c.z.mul(k), 1) as never;
    if (swayAmount > 0) m.positionNode = positionLocal.add(sway(swayAmount)) as never;
    return m;
  };
  const tmp = new THREE.Object3D();
  const color = new THREE.Color();
  const place = (mesh: THREE.InstancedMesh, i: number, s: Seat, mirror: boolean): void => {
    tmp.position.set(s.x, 0, s.z);
    tmp.rotation.set(0, s.yaw, 0);
    tmp.scale.set(mirror ? -1 : 1, 1, 1);
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
  };
  const apply = (): void => {
    const n = counts(current).chairs;
    for (const { mesh, seatOf } of meshes) mesh.count = seatOf.filter((s) => s < n).length;
  };
  let current = tier;
  return {
    seats,
    setTier(t) {
      current = t;
      apply();
    },
    chairs(model) {
      const group = new THREE.Group();
      for (const part of meshesOf(model)) {
        const mesh = new THREE.InstancedMesh(bake(part, model), material(0, 0.5), seats.length);
        mesh.frustumCulled = false;
        seats.forEach((s, i) => {
          place(mesh, i, s, false);
          mesh.setColorAt(i, color.setHex(0x2b3a5a));
        });
        mesh.castShadow = false;
        group.add(mesh);
        meshes.push({ mesh, seatOf: seats.map((_, i) => i) });
      }
      tagReveal(group, { kind: 'house' }, reveal);
      apply();
      return group;
    },
    people(model) {
      const group = new THREE.Group();
      const parts = meshesOf(model);
      for (let v = 0; v < 4; v++) {
        for (const kind of ['skin', 'hair', 'clothes'] as const) {
          const part = parts.find((p) => p.name === `p${v}_${kind}`);
          if (!part) continue;
          const seatOf: number[] = [];
          seats.forEach((s, i) => {
            if (s.person?.variant === v) seatOf.push(i);
          });
          if (!seatOf.length) continue;
          const mesh = new THREE.InstancedMesh(bake(part, model), material(kind === 'clothes' ? 1 : 0.8, kind === 'clothes' ? 0.42 : 0.4), seatOf.length);
          mesh.frustumCulled = false;
          seatOf.forEach((si, j) => {
            const s = seats[si] as Seat;
            const p = s.person as NonNullable<Seat['person']>;
            place(mesh, j, s, p.mirror);
            mesh.setColorAt(j, color.setHex(kind === 'skin' ? p.skin : kind === 'hair' ? p.hair : p.cloth));
          });
          group.add(mesh);
          meshes.push({ mesh, seatOf });
        }
      }
      tagReveal(group, { kind: 'house' }, reveal);
      apply();
      return group;
    },
  };
}
