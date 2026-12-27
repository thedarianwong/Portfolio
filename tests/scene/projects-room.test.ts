// The Walk of Fame greybox: real sizes, three category frames, and every walk light doing something,
// with the room fully black when they are all 0. Builds without a renderer.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { buildProjects } from '../../src/scene/rooms/projects';
import { FRAME_SIZE, frameSlots, HALL_SIZE } from '../../src/scene/layout';
import { WALK_LIGHTS } from '../../src/scene/walk';
import { FIXTURE_EXHIBITS } from './fixtures';

const build = () => buildProjects({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.projects, palettes: PALETTES });
const setAll = (set: ReturnType<typeof build>, level: number) => WALK_LIGHTS.forEach((l) => set.setWalkLevel?.(l, level));

function meshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}
function lights(root: THREE.Object3D): THREE.Light[] {
  const out: THREE.Light[] = [];
  root.traverse((o) => {
    if ((o as THREE.Light).isLight) out.push(o as THREE.Light);
  });
  return out;
}
/** Height of the instanced mesh's first instance on y, from its matrix. */
function scaleY(m: THREE.InstancedMesh, i = 0): number {
  const mat = new THREE.Matrix4();
  m.getMatrixAt(i, mat);
  return new THREE.Vector3().setFromMatrixColumn(mat, 1).length();
}
const instanced = (set: ReturnType<typeof build>) => meshes(set.group).filter((m) => (m as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];

describe('Walk of Fame greybox', () => {
  it('has the hall, five column pairs, three banner pairs, a carpet and three frames at the spec sizes', () => {
    const set = build();
    set.group.updateWorldMatrix(true, true);
    const all = new THREE.Box3().setFromObject(set.group);
    expect(all.min.x).toBeCloseTo(-HALL_SIZE.width / 2);
    expect(all.max.z).toBeCloseTo(18);
    expect(all.min.z).toBeCloseTo(-18);
    expect(all.max.y).toBeCloseTo(12);
    const [columns, sleeves, banners] = instanced(set);
    expect([columns!.count, sleeves!.count, banners!.count]).toEqual([10, 10, 6]);
    const frames = set.pickables.filter((p) => (p.geometry as THREE.BoxGeometry).parameters.depth === 0.12);
    expect(frames.map((f) => [f.position.x, f.position.z])).toEqual([[-3.3, -17.4], [0, -17.4], [3.3, -17.4]]);
    expect(frames.map((f) => (f.geometry as THREE.BoxGeometry).parameters.width)).toEqual([2.4, 2.8, 2.4]);
    expect(frames.map((f) => (f.geometry as THREE.BoxGeometry).parameters.height)).toEqual([3.4, 4.0, 3.4]);
    expect(FRAME_SIZE.centre.height).toBe(4);
    const carpet = meshes(set.group).find((m) => (m.geometry as THREE.PlaneGeometry).parameters?.width === 3.2)!;
    expect((carpet.geometry as THREE.PlaneGeometry).parameters.height).toBe(36);
  });

  it('keeps the three frames pickable by category, left to right Real Consumers, Data, Software', () => {
    const set = build();
    const cats = set.pickables.map((p) => (p.userData.pick as { category: string }).category);
    expect(cats).toEqual(['real-consumers', 'real-consumers', 'data', 'data', 'software', 'software']);
    expect(frameSlots().map((f) => f.spot)).toEqual([1, 3, 2]);
  });

  it('renders fully black with every walk light at 0: no light, no emissive, no sleeve, banner or pool', () => {
    const set = build();
    setAll(set, 0);
    for (const l of lights(set.group)) expect(l.intensity).toBe(0);
    for (const m of meshes(set.group)) {
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const e = mat as THREE.MeshStandardMaterial;
        // A default material has a black emissive colour at intensity 1: only colour times intensity counts.
        if ('emissiveIntensity' in e) expect(e.emissive.r + e.emissive.g + e.emissive.b === 0 || e.emissiveIntensity === 0).toBe(true);
      }
    }
    const [, sleeves, banners] = instanced(set);
    expect(scaleY(sleeves!)).toBeLessThan(0.01);
    expect(scaleY(banners!)).toBeLessThan(0.01);
  });

  it('shows no haze: nothing in the room is a transparent cone or fog', () => {
    const set = build();
    for (const m of meshes(set.group)) {
      const mat = m.material as THREE.Material;
      if (mat.transparent) expect((mat as THREE.MeshBasicNodeMaterial).blending).toBe(THREE.AdditiveBlending); // only the floor pools
    }
  });

  it('every light does something, and 1 is lit', () => {
    const set = build();
    const [, sleeves, banners] = instanced(set);
    const sleeveMat = sleeves!.material as THREE.MeshStandardNodeMaterial;
    const key = set.shadowLights[0]!;
    const fill = lights(set.group).find((l) => (l as THREE.HemisphereLight).isHemisphereLight)!;
    setAll(set, 0);
    set.setWalkLevel!('room:key', 1);
    expect(key.intensity).toBeGreaterThan(100);
    set.setWalkLevel!('room:fill', 1);
    expect(fill.intensity).toBeGreaterThan(0);
    set.setWalkLevel!('room:rise', 0.5);
    const half = scaleY(sleeves!);
    set.setWalkLevel!('room:rise', 1);
    expect(scaleY(sleeves!)).toBeGreaterThan(half * 1.9);
    expect(sleeveMat.emissiveIntensity).toBeGreaterThan(0);
    set.setWalkLevel!('room:drape', 0.5);
    const hang = scaleY(banners!);
    set.setWalkLevel!('room:drape', 1);
    expect(scaleY(banners!)).toBeCloseTo(3.5, 5); // y 8.5 down to 5.0
    expect(scaleY(banners!)).toBeGreaterThan(hang * 1.9);
    const levels = set.pickables.filter((p) => (p.geometry as THREE.BoxGeometry).parameters.depth === 0.06).map((f) => (f.material as THREE.Material).userData.level as { value: number });
    expect(levels.map((l) => l.value)).toEqual([0, 0, 0]);
    for (const [i, name] of (['room:spot:1', 'room:spot:3', 'room:spot:2'] as const).entries()) {
      // frames are built left, centre, right: the left is spot 1, the centre is spot 3, the right is spot 2
      set.setWalkLevel!(name, 1);
      expect(levels.map((l) => l.value > 0)).toEqual([0, 1, 2].map((j) => j <= i));
    }
    setAll(set, 1);
    expect(key.intensity).toBe(900);
  });

  it('frames and the end wall ignore the key and the fill: they are self-lit and follow only their spot', () => {
    const set = build();
    for (const p of set.pickables) {
      const mat = p.material as THREE.Material;
      expect((mat as THREE.MeshBasicNodeMaterial).isMeshBasicNodeMaterial).toBe(true);
      expect(p.castShadow || p.receiveShadow).toBe(false);
    }
    const wall = meshes(set.group).find((m) => (m.geometry as THREE.PlaneGeometry).parameters?.width === 14 && Math.abs(m.position.z + 17.98) < 1e-6)!;
    expect((wall.material as THREE.MeshBasicNodeMaterial).isMeshBasicNodeMaterial).toBe(true);
    // Key and fill at 1 with the spots at 0 change nothing a frame shows: every frame level stays 0.
    setAll(set, 0);
    set.setWalkLevel!('room:key', 1);
    set.setWalkLevel!('room:fill', 1);
    for (const p of set.pickables) expect(((p.material as THREE.Material).userData.level as { value: number }).value).toBe(0);
  });

  it('ignores the court and reveal lights, and clamps levels', () => {
    const set = build();
    expect(() => set.setWalkLevel!('tunnel', 0)).not.toThrow();
    set.setWalkLevel!('room:key', 5);
    expect(set.shadowLights[0]!.intensity).toBe(900);
    set.setWalkLevel!('room:key', -2);
    expect(set.shadowLights[0]!.intensity).toBe(0);
  });

  it('stays within the draw call budget for the greybox, shadows included', () => {
    const set = build();
    const draws = meshes(set.group).length;
    const casters = meshes(set.group).filter((m) => m.castShadow).length;
    expect(draws + casters).toBeLessThanOrEqual(40);
  });
});
