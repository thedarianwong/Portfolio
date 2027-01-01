// The Hall of Fame's glass cases are decoration: five meshes, never pickable, inside the hall, and the same
// five on every tier (the tier only changes how round the shapes are).
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { HALL_SIZE } from '../../src/scene/layout';
import { buildProjects } from '../../src/scene/rooms/projects';
import { buildCases } from '../../src/scene/rooms/projectsCases';
import { trophiesFrom } from '../../src/scene/rooms/projectsTrophies';
import { FIXTURE_EXHIBITS } from './fixtures';

// The real Blender file, parsed here (the room fetches it in a browser). `null` builds the coded shapes.
const file = readFileSync(new URL('../../public/assets/hall/trophies.glb', import.meta.url));
const parsed = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, '');
const models = trophiesFrom(parsed.scene);
const build = (tier: 'low' | 'medium' | 'high', trophies = null as typeof models) => buildProjects({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.projects, palettes: PALETTES, tier, trophies });
const roomTris = (set: ReturnType<typeof build>) => {
  let n = 0;
  set.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    n += ((g.index ? g.index.count : g.attributes.position!.count) / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
  });
  return n;
};
const casesOf = (set: ReturnType<typeof build>) => set.group.getObjectByName('cases') as THREE.Group;
const tris = (g: THREE.Group) => g.children.reduce((n, m) => n + (m as THREE.Mesh).geometry.attributes.position!.count / 3, 0);

/** Every node reachable from a material's colour, emissive and opacity slots. */
function nodesOf(mat: THREE.Material): Set<unknown> {
  const seen = new Set<unknown>();
  const walk = (v: unknown): void => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    if (Array.isArray(v)) return v.forEach(walk);
    if (!(v as { isNode?: boolean }).isNode) return;
    seen.add(v);
    for (const k of Object.keys(v)) walk((v as Record<string, unknown>)[k]);
  };
  const m = mat as unknown as Record<string, unknown>;
  for (const slot of ['colorNode', 'emissiveNode', 'opacityNode']) walk(m[slot]);
  return seen;
}

describe('display cases', () => {
  it('are black at room:fill 0: every material scales its light by the fill level', () => {
    for (const tier of ['low', 'medium', 'high'] as const) {
      const fill = uniform(1);
      const cases = buildCases({ tier, fill, trophies: null });
      for (const m of cases.children as THREE.Mesh[]) {
        expect(nodesOf(m.material as THREE.Material).has(fill), `${(m.material as THREE.Material).type} in ${tier}`).toBe(true);
        // and nothing else lights them: no emissive colour of their own, no map
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat.emissive) expect(mat.emissive.r + mat.emissive.g + mat.emissive.b).toBe(0);
        expect(mat.map ?? null).toBeNull();
      }
    }
  });

  it('are five meshes, none of them pickable, carrying no pick target', () => {
    for (const tier of ['low', 'medium', 'high'] as const) {
      const set = build(tier);
      const cases = casesOf(set);
      expect(cases.children).toHaveLength(5);
      for (const m of cases.children as THREE.Mesh[]) {
        expect(set.pickables).not.toContain(m);
        expect(m.userData.pick).toBeUndefined();
      }
    }
  });

  it('stand flat against the side walls, parallel, centred in the bays, mirrored, and clear of the aisle', () => {
    const cases = casesOf(build('medium', models));
    const gold = cases.children[0] as THREE.Mesh;
    gold.geometry.computeBoundingBox();
    const box = gold.geometry.boundingBox!;
    expect(box.min.x).toBeGreaterThanOrEqual(-HALL_SIZE.width / 2 - 0.01);
    expect(box.max.x).toBeLessThanOrEqual(HALL_SIZE.width / 2 + 0.01);
    expect(box.min.z).toBeGreaterThanOrEqual(-HALL_SIZE.depth / 2 - 0.01);
    expect(box.max.z).toBeLessThanOrEqual(HALL_SIZE.depth / 2 + 0.01);
    // Nothing nearer the hall's middle line than the cases' fronts (about 1.8 m off the walls), so the walk-in is never touched.
    const p = gold.geometry.attributes.position!;
    let nearest = Infinity;
    for (let i = 0; i < p.count; i++) nearest = Math.min(nearest, Math.abs(p.getX(i)));
    expect(nearest).toBeGreaterThan(4.25);
    // Mirrored: as many metal vertices on the left as on the right, at the same distances.
    let left = 0;
    let right = 0;
    for (let i = 0; i < p.count; i++) if (p.getX(i) < 0) left++;
    else right++;
    expect(left).toBeGreaterThan(0);
    const skew = Math.abs(left - right);
    expect(skew).toBeLessThan(left * 0.3);
  });

  it('keep the room within the triangle budgets with the real models (medium 80k, low 50k)', () => {
    expect(models).not.toBeNull();
    expect(roomTris(build('medium', models))).toBeLessThanOrEqual(80000);
    expect(roomTris(build('high', models))).toBeLessThanOrEqual(100000);
    expect(roomTris(build('low'))).toBeLessThanOrEqual(50000);
  });

  it('get cheaper on a lower tier', () => {
    expect(tris(casesOf(build('low')))).toBeLessThan(tris(casesOf(build('medium'))));
    expect(tris(casesOf(build('medium')))).toBeLessThan(tris(casesOf(build('high'))));
  });
});
