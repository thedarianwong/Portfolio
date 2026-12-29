// The dressed court (every Blender model swapped in, the audience instanced) against the budgets: calls and triangles per tier,
// drawn without culling (the worst case). Models are read from public/assets/court exactly as the browser would load them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { ROOM_NAMES } from '../../src/data/schema';
import type { CameraPose } from '../../src/types';
import { buildArena } from '../../src/scene/arena';
import { courtStops } from '../../src/scene/courtLayout';
import { dressCourtModel } from '../../src/scene/courtModels';
import { FIXTURE_EXHIBITS } from './fixtures';

const DIR = join(__dirname, '../../public/assets/court');
const LIMIT = { low: [58, 75_000], medium: [68, 110_000], high: [76, 135_000] } as const;

async function load(name: string): Promise<THREE.Group> {
  const buf = readFileSync(join(DIR, `${name}.glb`));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(ab, '');
  return dressCourtModel(gltf.scene, name);
}

/** What the renderer would draw for one camera: every visible mesh whose bounding sphere touches the view (or that is never culled). */
function drawn(root: THREE.Object3D, pose: CameraPose, aspect: number): { calls: number; tris: number } {
  const cam = new THREE.PerspectiveCamera(pose.fov, aspect, 0.1, 200);
  cam.position.set(pose.position.x, pose.position.y, pose.position.z);
  cam.lookAt(pose.target.x, pose.target.y, pose.target.z);
  cam.updateMatrixWorld(true);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  root.updateMatrixWorld(true);
  let calls = 0;
  let tris = 0;
  const sphere = new THREE.Sphere();
  root.traverseVisible((o) => {
    const m = o as THREE.InstancedMesh;
    if (!m.isMesh || (m.isInstancedMesh && m.count === 0)) return;
    if (m.frustumCulled) {
      if (m.isInstancedMesh) {
        if (m.boundingSphere === null) m.computeBoundingSphere();
        sphere.copy(m.boundingSphere as THREE.Sphere);
      } else {
        if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
        sphere.copy(m.geometry.boundingSphere as THREE.Sphere);
      }
      sphere.applyMatrix4(m.matrixWorld);
      if (!frustum.intersectsSphere(sphere)) return;
    }
    calls++;
    const g = m.geometry;
    tris += ((g.index ? g.index.count : g.getAttribute('position').count) / 3) * (m.isInstancedMesh ? m.count : 1);
  });
  return { calls, tris };
}

/** The five court stops and the turns between them, at both screen shapes. */
function views(): Array<{ pose: CameraPose; aspect: number }> {
  const stops = courtStops();
  const out: CameraPose[] = [];
  stops.forEach((s, i) => {
    out.push(s.pose);
    const next = stops[(i + 1) % stops.length]!;
    for (const k of [0.25, 0.5, 0.75]) {
      // Mid-turn: the aim swings round the standing spot at the same height.
      const a = new THREE.Vector3(s.pose.target.x - s.pose.position.x, 0, s.pose.target.z - s.pose.position.z);
      const b = new THREE.Vector3(next.pose.target.x - next.pose.position.x, 0, next.pose.target.z - next.pose.position.z);
      const ang = Math.atan2(a.x, -a.z);
      let d = Math.atan2(b.x, -b.z) - ang;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const h = ang + d * k;
      const len = Math.hypot(a.x, a.z);
      out.push({ position: s.pose.position, target: { x: s.pose.position.x + Math.sin(h) * len, y: s.pose.target.y, z: s.pose.position.z - Math.cos(h) * len }, fov: s.pose.fov });
    }
  });
  return out.flatMap((pose) => [{ pose, aspect: 1280 / 800 }, { pose, aspect: 390 / 844 }]);
}

describe('the dressed court stays within the budgets', () => {
  for (const tier of ['low', 'medium', 'high'] as const) {
    it(`${tier}: what is drawn at the five stops and mid-turn (frustum culled) is within ${LIMIT[tier][0]} / ${LIMIT[tier][1]}`, async () => {
      const set = buildArena({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.court, palettes: PALETTES, roomNames: ROOM_NAMES });
      set.onTier!(tier);
      for (const slot of set.models!) slot.apply(await load(slot.name));
      let calls = 0;
      let tris = 0;
      for (const v of views()) {
        const d = drawn(set.group, v.pose, v.aspect);
        calls = Math.max(calls, d.calls);
        tris = Math.max(tris, d.tris);
      }
      console.log(`dressed ${tier}, worst view: ${calls} calls, ${Math.round(tris)} triangles`);
      expect(calls).toBeLessThanOrEqual(LIMIT[tier][0]);
      expect(tris).toBeLessThanOrEqual(LIMIT[tier][1]);
    });
  }
});
