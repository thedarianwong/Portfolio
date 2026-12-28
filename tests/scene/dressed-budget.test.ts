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
import { buildArena } from '../../src/scene/arena';
import { dressCourtModel } from '../../src/scene/courtModels';
import { FIXTURE_EXHIBITS } from './fixtures';

const DIR = join(__dirname, '../../public/assets/court');
// Low is held at what it was before the cut became part of the stands (66 calls, 86.3k triangles by this count); the target is 58 / 75k,
// and the cut brings it to 65 / 83.8k. Medium and high are inside their targets.
const LIMIT = { low: [66, 86_300], medium: [68, 110_000], high: [76, 135_000] } as const;

async function load(name: string): Promise<THREE.Group> {
  const buf = readFileSync(join(DIR, `${name}.glb`));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(ab, '');
  return dressCourtModel(gltf.scene, name);
}

describe('the dressed court stays within the budgets', () => {
  for (const tier of ['low', 'medium', 'high'] as const) {
    it(`${tier}: calls and triangles within ${LIMIT[tier][0]} / ${LIMIT[tier][1]}`, async () => {
      const set = buildArena({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.court, palettes: PALETTES, roomNames: ROOM_NAMES });
      set.onTier!(tier);
      for (const slot of set.models!) slot.apply(await load(slot.name));
      let calls = 0;
      let tris = 0;
      set.group.traverseVisible((o) => {
        const m = o as THREE.InstancedMesh;
        if (!m.isMesh || (m.isInstancedMesh && m.count === 0)) return;
        calls++;
        const g = m.geometry;
        tris += ((g.index ? g.index.count : g.getAttribute('position').count) / 3) * (m.isInstancedMesh ? m.count : 1);
      });
      console.log(`dressed ${tier}: ${calls} calls, ${Math.round(tris)} triangles`);
      expect(calls).toBeLessThanOrEqual(LIMIT[tier][0]);
      expect(tris).toBeLessThanOrEqual(LIMIT[tier][1]);
    });
  }
});
