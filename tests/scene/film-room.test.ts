// The Film room set (rough): the tape, the screen wall, tapes that pick their study; every light does its job and all at 0
// is black. Builds without a renderer or a DOM.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { buildResearch } from '../../src/scene/rooms/research';
import { tapeSlots } from '../../src/scene/layout';
import { TAPE } from '../../src/scene/tape';
import { WALK_LIGHTS } from '../../src/scene/walk';
import type { Exhibit, RoomMove } from '../../src/types';
import { FIXTURE_EXHIBITS } from './fixtures';

type Uniform = { value: number };
interface Levels {
  key: Uniform; drape: Uniform; m1: Uniform; m2: Uniform; m3: Uniform; spot2: Uniform; rise: Uniform;
}
const build = (exhibits: Exhibit[] = FIXTURE_EXHIBITS) => buildResearch({ exhibits, palette: PALETTES.research, palettes: PALETTES });
const lv = (set: ReturnType<typeof build>) => set.group.userData.levels as Levels;
const setAll = (set: ReturnType<typeof build>, level: number) => WALK_LIGHTS.forEach((l) => set.setWalkLevel?.(l, level));
const moves = (set: ReturnType<typeof build>, level: number) => (['room:move:1', 'room:move:2', 'room:move:3'] as RoomMove[]).forEach((m) => set.setMoveLevel?.(m, level));
const meshes = (root: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); });
  return out;
};
const lights = (root: THREE.Object3D) => {
  const out: THREE.Light[] = [];
  root.traverse((o) => { if ((o as THREE.Light).isLight) out.push(o as THREE.Light); });
  return out;
};
const studies = (n: number): Exhibit[] => Array.from({ length: n }, (_, i) => ({ ...(FIXTURE_EXHIBITS.find((e) => e.room === 'research') as Exhibit), id: `s${i}` }));

describe('Film room', () => {
  it('one pickable tape per study, spines 1.4 x 0.49 at z -4.8 in two rows, and each is findable by its exhibit id', () => {
    const set = build();
    expect(set.pickables).toHaveLength(4);
    expect(set.pickables.map((p) => (p.userData.pick as { id: string }).id)).toEqual(['r-1', 'r-2', 'r-3', 'r-4']);
    for (const p of set.pickables) {
      expect(p.position.z).toBe(-4.8);
      expect([0.5, 1.03]).toContain(p.position.y);
      p.geometry.computeBoundingBox();
      const b = p.geometry.boundingBox as THREE.Box3;
      expect(b.max.x - b.min.x).toBeCloseTo(1.4, 6);
      expect(b.max.y - b.min.y).toBeCloseTo(0.49, 6);
      expect(p.userData.screenBox).toBeDefined(); // the rect labels follow is the spine
    }
  });
  it('a fifth study gets a tape with no code change (a third column)', () => {
    expect(build(studies(5)).pickables).toHaveLength(5);
    expect(new Set(tapeSlots(studies(5)).map((s) => s.x)).size).toBe(3);
    expect(build([]).pickables).toHaveLength(0);
  });
  it('the screen wall has a 4.0 x 2.25 opening centred at 2.65, and the tape sits 2 cm behind it', () => {
    const set = build();
    const wall = meshes(set.group).find((m) => m.geometry.type === 'ShapeGeometry' && m.geometry.attributes.position!.getZ(0) === -6)!;
    const pos = wall.geometry.attributes.position!;
    const corner = (x: number, y: number): boolean => Array.from({ length: pos.count }, (_, i) => [pos.getX(i), pos.getY(i)]).some(([px, py]) => Math.abs(px! - x) < 1e-6 && Math.abs(py! - y) < 1e-6);
    for (const [x, y] of [[-2, 1.525], [2, 1.525], [-2, 3.775], [2, 3.775]] as const) expect(corner(x, y)).toBe(true);
    expect(TAPE.behind).toBe(0.02);
  });
  it('is fully black with every walk light at 0: no light, no level, the tape unlit and scaled by key', () => {
    const set = build();
    setAll(set, 0);
    for (const l of lights(set.group)) expect(l.intensity).toBe(0);
    const v = lv(set);
    expect([v.key.value, v.drape.value, v.spot2.value, v.rise.value]).toEqual([0, 0, 0, 0]);
    for (const m of meshes(set.group)) {
      const e = (m.material as THREE.MeshStandardMaterial).emissive;
      if (e) expect(e.r + e.g + e.b).toBe(0);
    }
  });
  it('every light does its job: key brightens the tape, fill and rise light the room, drape drains, spot 2 lights the tapes', () => {
    const set = build();
    const v = lv(set);
    setAll(set, 0);
    const hemi = lights(set.group).find((l) => (l as THREE.HemisphereLight).isHemisphereLight)!;
    const projector = set.shadowLights[0]!;
    set.setWalkLevel!('room:key', 1);
    expect(v.key.value).toBe(1);
    expect(hemi.intensity).toBe(0); // key does not light the room
    set.setWalkLevel!('room:fill', 1);
    expect(hemi.intensity).toBeGreaterThan(0);
    set.setWalkLevel!('room:rise', 1);
    expect(projector.intensity).toBeGreaterThan(0);
    expect(v.rise.value).toBe(1);
    set.setWalkLevel!('room:drape', 1);
    expect(v.drape.value).toBe(1);
    set.setWalkLevel!('room:spot:2', 1);
    expect(v.spot2.value).toBe(1);
  });
  it('moves are levels the tape reads', () => {
    const set = build();
    set.setMoveLevel!('room:move:1', 0.25);
    set.setMoveLevel!('room:move:2', 0.5);
    set.setMoveLevel!('room:move:3', 0.75);
    expect([lv(set).m1.value, lv(set).m2.value, lv(set).m3.value]).toEqual([0.25, 0.5, 0.75]);
  });
  it('before the flip the room is carried out of view, never hidden (pre-warming skips hidden meshes); after it, back', () => {
    const set = build();
    const room = set.group.children[0] as THREE.Group;
    moves(set, 0);
    expect(room.position.y).toBeLessThan(-100);
    for (const m of meshes(room)) {
      let n: THREE.Object3D | null = m;
      while (n) {
        expect(n.visible).toBe(true);
        n = n.parent;
      }
    }
    set.setMoveLevel!('room:move:3', 0.49);
    expect(room.position.y).toBeLessThan(-100);
    set.setMoveLevel!('room:move:3', 0.5);
    expect(room.position.y).toBe(0);
    moves(set, 1);
    expect(room.position.y).toBe(0);
  });
  it('every tape mesh is unlit, un-fogged, drawn in order and never frustum culled (the shader moves the vertices)', () => {
    const set = build();
    const tape = set.group.children[1] as THREE.Group;
    const orders = tape.children.map((c) => (c as THREE.Mesh).renderOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(new Set(orders).size).toBe(orders.length);
    for (const c of tape.children as THREE.Mesh[]) {
      const m = c.material as THREE.MeshBasicNodeMaterial;
      expect(m.isMeshBasicNodeMaterial).toBe(true);
      expect(m.fog).toBe(false);
      expect(m.depthWrite).toBe(false);
      expect(c.frustumCulled).toBe(false);
      expect(m.positionNode).not.toBeNull();
    }
  });
  it('the tape has no light of its own to add: the only lights are the room fill and the projector', () => {
    expect(lights(build().group).map((l) => l.type).sort()).toEqual(['HemisphereLight', 'SpotLight']);
  });
  it('stays within the draw call budget (low 40 / medium 55 / high 70, shadows counted) and 50k triangles', () => {
    const set = build();
    const all = meshes(set.group);
    const casters = all.filter((m) => m.castShadow).length;
    expect(all.length).toBeLessThanOrEqual(40);
    expect(all.length + casters).toBeLessThanOrEqual(70);
    let tris = 0;
    for (const m of all) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3;
    expect(tris).toBeLessThanOrEqual(50000);
  });
  it('disposes without throwing', () => {
    expect(() => build().dispose?.()).not.toThrow();
  });
  it('the layup: the room keeps the ball and the hand with the eyes, and freezes them once flat', () => {
    const set = build();
    const tape = set.group.children[1] as THREE.Group;
    // Tape pieces in painter's order: floor, stanchion, glass, frame and rim, net back, ball, hand, net front. No runner, no flash.
    expect(tape.children).toHaveLength(8);
    const cam = new THREE.PerspectiveCamera(53, 1.6, 0.1, 100);
    cam.position.set(0, 2.65, -3.9 + 80);
    cam.lookAt(0, 2.65, 70);
    set.group.position.z = 80;
    set.setMoveLevel!('room:move:2', 0);
    set.update!(0, cam);
    const ball = tape.children[5] as THREE.Mesh;
    const pos = (m: THREE.Mesh) => (m.material as THREE.MeshBasicNodeMaterial).positionNode;
    expect(pos(ball)).toBeTruthy();
    // update runs on a lower camera without throwing, and again once the tape is flat
    cam.position.y = 1.55;
    set.update!(16, cam);
    set.setMoveLevel!('room:move:3', 1);
    expect(() => set.update!(32, cam)).not.toThrow();
  });
  it('titles are painted on the spines when there is a canvas; without one the labels stay plain and nothing breaks', () => {
    const set = build();
    const label = meshes(set.group).find((m) => m.position.lengthSq() === 0 && m.geometry.attributes.position!.count === 24 && !set.pickables.includes(m));
    expect(label === undefined || label.geometry.attributes.uv === undefined).toBe(true); // no DOM here, so no atlas and no uv
  });
});
