// The courtside audience as instances: one chair mesh, and four figure variants of three parts each (skin, hair, clothes),
// every instance tinted on its own. They idle with a slow sway in the vertex shader.
import * as THREE from 'three/webgpu';
import { attribute, float, length, uniform, uv, instanceIndex, instancedBufferAttribute, mix, positionLocal, smoothstep, sin, step, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { QualityTier } from '../types';
import { audienceSeats, type Seat } from './courtAudience';
import { swayPhase } from './courtBowl';
import { tagReveal, type RevealUniforms } from './revealNodes';

/** A model part with its node's transform baked in and float attributes (the glb's are quantised). */
export function bake(mesh: THREE.Mesh, root: THREE.Object3D): THREE.BufferGeometry {
  root.updateMatrixWorld(true);
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'uv'] as const) {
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
  /** Chairs standing at the current tier. */
  chairCount(): number;
  seats: readonly Seat[];
}

export function createAudience(tier: QualityTier, reveal: RevealUniforms, contact: ReturnType<typeof uniform>): AudienceSet {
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
    // The look clock's phase (setLookTime), not TSL `time`: it holds when paused, seeking and under reduced motion. The second sway runs at
    // twice the first's rate (a whole multiple, so the phase wraps without a jump).
    return vec3(sin(swayPhase.add(phase)).mul(0.012 * amount).mul(h), sin(swayPhase.mul(2).add(phase.mul(1.7))).mul(0.005 * amount).mul(h), 0) as never;
  };
  const material = (swayAmount: number, k: number): THREE.MeshBasicNodeMaterial => {
    // Unlit: a dim, even light like the painted crowd's, scaled by the reveal's house level, each instance tinted on its own.
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
    const c = attribute('color', 'vec4');
    m.colorNode = vec4(c.x.mul(k), c.y.mul(k), c.z.mul(k), 1) as never;
    if (swayAmount > 0) m.positionNode = positionLocal.add(sway(swayAmount)) as never;
    return m;
  };
  const peopleMaterial = (skin: Float32Array, hair: Float32Array, cloth: Float32Array): THREE.MeshBasicNodeMaterial => {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
    const c = attribute('color', 'vec4');
    const part = attribute('part', 'float');
    const tint = (a: Float32Array): ReturnType<typeof vec3> => instancedBufferAttribute(new THREE.InstancedBufferAttribute(a, 3)) as never;
    const base = mix(tint(skin), tint(hair), step(0.5, part));
    const who = mix(base, tint(cloth), step(1.5, part));
    // Clothes a little darker than skin and hair, so trousers (baked near black) and tops read apart in the dim.
    const k = mix(float(0.4), float(0.42), step(1.5, part));
    m.colorNode = vec4(vec3(c.x, c.y, c.z).mul(who).mul(k), 1) as never;
    m.positionNode = positionLocal.add(sway(1)) as never;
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
  let blob: THREE.Mesh | null = null;
  const apply = (): void => {
    const n = counts(current).chairs;
    blob?.geometry.setDrawRange(0, n * 6);
    for (const { mesh, seatOf } of meshes) mesh.count = seatOf.filter((s) => s < n).length;
  };
  let current = tier;
  return {
    seats,
    chairCount: () => counts(current).chairs,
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
      // A soft dark blob under every chair, as many as the tier seats.
      const blobMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
      blobMat.colorNode = vec3(0, 0, 0) as never;
      blobMat.opacityNode = smoothstep(1, 0.15, length(uv().sub(0.5).abs().mul(2))).mul(contact as never) as never;
      const quads = seats.map((s) => new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2).translate(s.x, 0.012, s.z));
      blob = new THREE.Mesh(mergeGeometries(quads), blobMat);
      blob.frustumCulled = false;
      group.add(blob);
      tagReveal(group, { kind: 'house' }, reveal);
      apply();
      return group;
    },
    people(model) {
      const group = new THREE.Group();
      const parts = meshesOf(model);
      // One mesh per variant (its skin, hair and clothes merged, a `part` attribute telling them apart): three instance tints each.
      for (let v = 0; v < 4; v++) {
        const kinds = ['skin', 'hair', 'clothes'] as const;
        const geoms = kinds.flatMap((kind, k) => {
          const part = parts.find((p) => p.name === `p${v}_${kind}`);
          if (!part) return [];
          const g = bake(part, model);
          g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(k), 1));
          return [g];
        });
        const seatOf: number[] = [];
        seats.forEach((s, i) => {
          if (s.person?.variant === v) seatOf.push(i);
        });
        if (!geoms.length || !seatOf.length) continue;
        const skin = new Float32Array(seatOf.length * 3);
        const hair = new Float32Array(seatOf.length * 3);
        const cloth = new Float32Array(seatOf.length * 3);
        const geometry = mergeGeometries(geoms) as THREE.BufferGeometry;
        const mesh = new THREE.InstancedMesh(geometry, peopleMaterial(skin, hair, cloth), seatOf.length);
        mesh.frustumCulled = false;
        seatOf.forEach((si, j) => {
          const s = seats[si] as Seat;
          const p = s.person as NonNullable<Seat['person']>;
          place(mesh, j, s, p.mirror);
          color.setHex(p.skin).toArray(skin, j * 3);
          color.setHex(p.hair).toArray(hair, j * 3);
          color.setHex(p.cloth).toArray(cloth, j * 3);
        });
        group.add(mesh);
        meshes.push({ mesh, seatOf });
      }
      tagReveal(group, { kind: 'house' }, reveal);
      apply();
      return group;
    },
  };
}
