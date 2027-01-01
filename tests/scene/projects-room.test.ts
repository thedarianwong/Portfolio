// The dressed Hall of Fame: real sizes, three category frames, six flags with the project titles, and every
// walk light doing something with the room fully black when they are all 0. Builds without a renderer or a
// DOM (textures fall back to plain colours).
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { buildProjects } from '../../src/scene/rooms/projects';
import { FRAME_SIZE, frameSlots, HALL_SIZE } from '../../src/scene/layout';
import { WALK_LIGHTS } from '../../src/scene/walk';
import { FIXTURE_EXHIBITS } from './fixtures';

const CAM = new THREE.PerspectiveCamera();
type Uniform = { value: number };
interface Levels {
  fill: Uniform;
  rise: Uniform;
  drape: Uniform;
  edge: Uniform;
  spots: Map<number, Uniform>;
  hover: Map<number, Uniform>;
}

const build = (exhibits = FIXTURE_EXHIBITS) => buildProjects({ exhibits, palette: PALETTES.projects, palettes: PALETTES });
const levelsOf = (set: ReturnType<typeof build>) => set.group.userData.levels as Levels;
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
const instanced = (set: ReturnType<typeof build>) => meshes(set.group).filter((m) => (m as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
const flagsOf = (set: ReturnType<typeof build>) => meshes(set.group).filter((m) => (m.material as THREE.Material).side === THREE.DoubleSide && !(m as THREE.InstancedMesh).isInstancedMesh && !m.userData.pick && m.position.y === 8.5);
const widthOf = (m: THREE.Mesh) => {
  m.geometry.computeBoundingBox();
  return m.geometry.boundingBox!.max.x - m.geometry.boundingBox!.min.x;
};

describe('Hall of Fame dressing', () => {
  it('fills the hall: 14 wide, 36 long, vault peaking at 12 m', () => {
    const set = build();
    set.group.updateWorldMatrix(true, true);
    const all = new THREE.Box3().setFromObject(set.group);
    expect(all.min.x).toBeCloseTo(-HALL_SIZE.width / 2, 1);
    expect(all.max.x).toBeCloseTo(HALL_SIZE.width / 2, 1);
    expect(all.max.z).toBeCloseTo(18, 1);
    expect(all.min.z).toBeCloseTo(-18, 0);
    expect(all.max.y).toBeCloseTo(12, 1);
  });

  it('has five column pairs, five arches, six flags on rods, and floor pools and streaks at the column feet', () => {
    const set = build();
    const counts = instanced(set).map((m) => m.count).sort((a, b) => a - b);
    // arches 5; rods 6; shafts, plinths, gold parts, pools and floor streaks 10 each
    expect(counts).toEqual([5, 6, 10, 10, 10, 10, 10]);
    expect(flagsOf(set)).toHaveLength(6);
  });

  it('hangs the flags at the camera-tuned places: x +-2.6, z 6, -3, -12, top at y 8.5', () => {
    const set = build();
    const at = flagsOf(set).map((f) => [f.position.x, f.position.z]);
    expect(at).toEqual([[-2.6, 6], [2.6, 6], [-2.6, -3], [2.6, -3], [-2.6, -12], [2.6, -12]]);
    for (const f of flagsOf(set)) expect(widthOf(f)).toBeCloseTo(1.8, 5);
  });

  it('puts the first six project titles on six flags, and a short or long list does not break the build', () => {
    expect(() => build([])).not.toThrow();
    const many = Array.from({ length: 9 }, (_, i) => ({ ...FIXTURE_EXHIBITS.find((x) => x.room === 'projects')!, id: `p${i}`, title: `Title ${i}` }));
    const set = build(many);
    expect(flagsOf(set)).toHaveLength(6);
    expect(build(FIXTURE_EXHIBITS.filter((e) => e.room === 'projects').slice(0, 1)).pickables).toHaveLength(6);
  });

  it('keeps three pickable frames, left to right Real Consumers, Data, Software, at the spec sizes', () => {
    const set = build();
    expect(set.pickables.map((p) => (p.userData.pick as { category: string }).category)).toEqual(['real-consumers', 'real-consumers', 'data', 'data', 'software', 'software']);
    const frames = set.pickables.filter((_, i) => i % 2 === 0);
    expect(frames.map((f) => [f.position.x, f.position.z])).toEqual([[-3.3, -17.4], [0, -17.4], [3.3, -17.4]]);
    expect(frames.map((f) => [+widthOf(f).toFixed(2), +(f.geometry.boundingBox!.max.y - f.geometry.boundingBox!.min.y).toFixed(2)])).toEqual([[2.4, 3.4], [2.8, 4], [2.4, 3.4]]);
    expect(FRAME_SIZE.centre.height).toBe(4);
    expect(frameSlots().map((f) => f.spot)).toEqual([1, 3, 2]);
  });

  it('renders fully black with every walk light at 0: no light, no level, no edge', () => {
    const set = build();
    setAll(set, 0);
    for (const l of lights(set.group)) expect(l.intensity).toBe(0);
    const lv = levelsOf(set);
    expect([lv.fill.value, lv.rise.value, lv.drape.value, lv.edge.value]).toEqual([0, 0, 0, 0]);
    for (const u of lv.spots.values()) expect(u.value).toBe(0);
    // Standard materials carry no emissive colour of their own: any glow is a node scaled by a level above.
    for (const m of meshes(set.group)) {
      const e = (m.material as THREE.MeshStandardMaterial).emissive;
      if (e) expect(e.r + e.g + e.b).toBe(0);
    }
  });

  it('shows no haze: the only transparent things are additive effects tied to a level', () => {
    const set = build();
    for (const m of meshes(set.group)) {
      const mat = m.material as THREE.Material;
      // The one exception is the contact shadow under the cases: it only darkens the floor, and fades with the level.
      if (m.name === 'case-shadow') continue;
      if (mat.transparent) expect(mat.blending).toBe(THREE.AdditiveBlending);
    }
  });

  it('every light does something, and 1 is lit', () => {
    const set = build();
    const key = set.shadowLights[0]!;
    const fill = lights(set.group).find((l) => (l as THREE.HemisphereLight).isHemisphereLight)!;
    const rim = lights(set.group).find((l) => (l as THREE.PointLight).isPointLight)!;
    const lv = levelsOf(set);
    setAll(set, 0);
    set.setWalkLevel!('room:key', 1);
    expect(key.intensity).toBeGreaterThan(100);
    expect(rim.intensity).toBeGreaterThan(0);
    expect(fill.intensity).toBe(0);
    set.setWalkLevel!('room:fill', 1);
    expect(fill.intensity).toBeGreaterThan(0);
    expect(lv.fill.value).toBe(1);
    set.setWalkLevel!('room:rise', 0.5);
    expect(lv.rise.value).toBe(0.5);
    set.setWalkLevel!('room:drape', 0.5);
    expect(lv.drape.value).toBe(0.5);
    for (const [i, name] of (['room:spot:1', 'room:spot:3', 'room:spot:2'] as const).entries()) {
      set.setWalkLevel!(name, 1);
      expect([1, 3, 2].map((s) => lv.spots.get(s)!.value > 0)).toEqual([1, 3, 2].map((_, j) => j <= i));
    }
    setAll(set, 1);
    expect(key.intensity).toBeGreaterThan(100);
    expect(lv.drape.value).toBe(1);
  });

  it('frames and the end wall ignore key and fill; only rise or fill adds the faint gold edge', () => {
    const set = build();
    const lv = levelsOf(set);
    setAll(set, 0);
    for (const p of set.pickables) expect((p.material as THREE.MeshBasicNodeMaterial).isMeshBasicNodeMaterial).toBe(true);
    // The black before the swap, and the first moment of `hit`, show nothing on the frames.
    set.setWalkLevel!('room:key', 1);
    expect(lv.edge.value).toBe(0);
    set.setWalkLevel!('room:rise', 1);
    expect(lv.edge.value).toBeGreaterThan(0);
    set.setWalkLevel!('room:rise', 0);
    set.setWalkLevel!('room:fill', 0.6);
    expect(lv.edge.value).toBeGreaterThan(0);
    // A frame's own level is only its spot.
    for (const u of lv.spots.values()) expect(u.value).toBe(0);
    for (const p of set.pickables) expect(p.castShadow || p.receiveShadow).toBe(false);
  });

  it('the hover glow eases toward the frame under the pointer and back, with no shader change', () => {
    const set = build();
    const lv = levelsOf(set);
    set.setHover!({ kind: 'category', category: 'data' });
    for (let t = 0; t < 30; t++) set.update!(1000 + t * 16, CAM);
    expect(lv.hover.get(3)!.value).toBeGreaterThan(0.9);
    expect(lv.hover.get(1)!.value).toBe(0);
    set.setHover!(null);
    for (let t = 0; t < 60; t++) set.update!(2000 + t * 16, CAM);
    expect(lv.hover.get(3)!.value).toBeLessThan(0.05);
    set.setHover!({ kind: 'room', room: 'press' }); // not a frame: nothing glows
    set.update!(5000, CAM);
    for (const u of lv.hover.values()) expect(u.value).toBeLessThan(0.05);
  });

  it('ignores the court and reveal lights, and clamps levels', () => {
    const set = build();
    expect(() => set.setWalkLevel!('tunnel', 0)).not.toThrow();
    const key = set.shadowLights[0]!;
    set.setWalkLevel!('room:key', 5);
    const full = key.intensity;
    set.setWalkLevel!('room:key', 1);
    expect(key.intensity).toBe(full);
    set.setWalkLevel!('room:key', -2);
    expect(key.intensity).toBe(0);
  });

  it('stays within the draw call budget with shadows (medium 55) and the triangle budget (80k)', () => {
    const set = build();
    const draws = meshes(set.group).length;
    const casters = meshes(set.group).filter((m) => m.castShadow).length;
    expect(draws + casters).toBeLessThanOrEqual(55);
    let tris = 0;
    for (const m of meshes(set.group)) {
      const g = m.geometry;
      const n = (g.index ? g.index.count : g.attributes.position!.count) / 3;
      tris += n * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
    }
    expect(tris).toBeLessThanOrEqual(80000);
  });

  it('disposes its textures and has a ready promise', async () => {
    const set = build();
    await expect(set.ready).resolves.toBeUndefined();
    expect(() => set.dispose?.()).not.toThrow();
  });
});
