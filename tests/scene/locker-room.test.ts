// The Locker room set (rough): ring of lockers, hallway, door, phone. Every light and move does its job, all at 0 is black,
// lockers are picked by exhibit and plain ones never are. Builds without a renderer or a DOM.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { LOCKER_RING, lockerBays } from '../../src/scene/lockerLayout';
import { buildWork, jerseyColour, phonePlace, phoneShown } from '../../src/scene/rooms/work';
import { WALK_LIGHTS } from '../../src/scene/walk';
import type { Exhibit } from '../../src/types';
import { FIXTURE_EXHIBITS } from './fixtures';

type Uniform = { value: number };
interface Levels { rise: Uniform; phoneGlow: Uniform; spot2: Uniform; spot3: Uniform; door: Uniform }
const base = FIXTURE_EXHIBITS.find((e) => e.id === 'w-1') as Exhibit;
const roles = (work: number, lead: number): Exhibit[] => [
  ...Array.from({ length: work }, (_, i) => ({ ...base, id: `w${i}`, wall: 'work' as const })),
  ...Array.from({ length: lead }, (_, i) => ({ ...base, id: `l${i}`, wall: 'captain' as const })),
];
const build = (exhibits: Exhibit[] = roles(4, 2)) => buildWork({ exhibits, palette: PALETTES.work, palettes: PALETTES });
const lv = (set: ReturnType<typeof build>) => set.group.userData.levels as Levels;
const setAll = (set: ReturnType<typeof build>, level: number) => WALK_LIGHTS.forEach((l) => set.setWalkLevel?.(l, level));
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

describe('Locker room', () => {
  it('each exhibit locker is picked by its exhibit, and only the exhibit lockers are pickable', () => {
    const set = build();
    const ids = new Set(set.pickables.map((p) => (p.userData.pick as { kind: string; id: string }).id));
    expect(ids).toEqual(new Set(['w0', 'w1', 'w2', 'w3', 'l0', 'l1']));
    for (const p of set.pickables) expect((p.userData.pick as { kind: string }).kind).toBe('exhibit');
    // Two meshes a locker (the frame and the jersey); the plain lockers, divider and door have no pick.
    expect(set.pickables).toHaveLength(12);
    for (const m of meshes(set.group)) if (!set.pickables.includes(m)) expect(m.userData.pick).toBeUndefined();
  });
  it('lockers stand on the ring at radius 4.6, open face to the middle, in the bays the layout names', () => {
    const set = build();
    const frames = set.pickables.filter((p) => p.geometry.type === 'BufferGeometry');
    const bays = lockerBays(roles(4, 2));
    expect(frames).toHaveLength(6);
    frames.forEach((f, i) => {
      const parent = f.parent as THREE.Object3D;
      const b = bays[i] as (typeof bays)[number];
      expect(Math.hypot(parent.position.x, parent.position.z)).toBeCloseTo(LOCKER_RING.radius, 6);
      expect(parent.position.x).toBeCloseTo(b.x, 6);
      // local +z (the open face) points at the middle
      const face = new THREE.Vector3(0, 0, 1).applyQuaternion(parent.quaternion);
      expect(face.x * parent.position.x + face.z * parent.position.z).toBeLessThan(0);
      expect(f.userData.screenBox).toEqual([-0.5, 0, 0, 0.5, 2.2, 0]);
    });
  });
  it('rough jerseys are neutral; company colours are read only when the look allows and the data has one', () => {
    const e = { ...base, jersey: '#112233' };
    expect(jerseyColour(base, false)).toBe(jerseyColour(e, false));
    expect(jerseyColour(e, true)).toBe(0x112233);
    expect(jerseyColour(base, true)).toBe(jerseyColour(base, false));
    expect(jerseyColour({ ...base, jersey: 'blue' }, true)).toBe(jerseyColour(base, false));
    const set = build(roles(4, 2).map((x) => ({ ...x, jersey: '#aa0000' })));
    const colours = meshes(set.group).filter((m) => m.geometry.type === 'ShapeGeometry' && set.pickables.includes(m)).map((m) => (m.material as THREE.MeshStandardMaterial).color.getHex());
    expect(new Set(colours).size).toBe(1);
    expect(colours[0]).toBe(jerseyColour(base, false));
  });
  it('is fully black with every walk light at 0, wherever the props are', () => {
    for (const m of [0, 0.5, 1]) {
      const set = build();
      for (const k of ['room:move:1', 'room:move:2', 'room:move:3'] as const) set.setMoveLevel!(k, m);
      setAll(set, 0);
      for (const l of lights(set.group)) expect(l.intensity).toBe(0);
      const v = lv(set);
      expect([v.rise.value, v.phoneGlow.value, v.spot2.value, v.spot3.value]).toEqual([0, 0, 0, 0]);
      for (const mesh of meshes(set.group)) {
        const e = (mesh.material as THREE.MeshStandardMaterial).emissive;
        if (e) expect(e.r + e.g + e.b).toBe(0);
      }
    }
  });
  it('every light does its job', () => {
    const set = build();
    const v = lv(set);
    const [key, fill] = lights(set.group).filter((l) => (l as THREE.SpotLight).isSpotLight) as THREE.SpotLight[];
    const hemi = lights(set.group).find((l) => (l as THREE.HemisphereLight).isHemisphereLight)!;
    setAll(set, 0);
    set.setWalkLevel!('room:key', 1);
    expect(key!.intensity).toBeGreaterThan(0);
    expect(fill!.intensity).toBe(0);
    set.setWalkLevel!('room:fill', 1);
    expect(fill!.intensity).toBeGreaterThan(0);
    expect(hemi.intensity).toBeGreaterThan(0);
    set.setWalkLevel!('room:rise', 0.35);
    expect(v.rise.value).toBe(0.35);
    set.setMoveLevel!('room:move:1', 0.5); // the phone is up
    set.setWalkLevel!('room:spot:1', 1);
    expect(v.phoneGlow.value).toBeGreaterThan(0.9);
    set.setWalkLevel!('room:spot:2', 1);
    set.setWalkLevel!('room:spot:3', 1);
    expect([v.spot2.value, v.spot3.value]).toEqual([1, 1]);
    set.setWalkLevel!('room:key', -3);
    expect(key!.intensity).toBe(0);
  });
  it('the phone glow is off once the phone is below the view or away, so a finished room is not lit by it', () => {
    const set = build();
    const v = lv(set);
    setAll(set, 1);
    set.setMoveLevel!('room:move:1', 1);
    expect(v.phoneGlow.value).toBe(0);
    set.setMoveLevel!('room:move:1', 0);
    expect(v.phoneGlow.value).toBe(0);
    set.setMoveLevel!('room:move:1', 0.5);
    expect(v.phoneGlow.value).toBe(1);
    expect(phoneShown(1)).toBe(0);
    expect(phoneShown(0.5)).toBe(1);
  });
  it('move 1: the phone is below the view at 0, held up and read at 0.5, and away again at 1', () => {
    expect(phonePlace(0).y).toBeLessThan(-0.55);
    const held = phonePlace(0.5);
    expect(held.y).toBeCloseTo(-0.12, 2);
    expect(held.z).toBe(-0.5);
    expect(phonePlace(1).y).toBeLessThan(-0.55);
    // 0.155 m tall at 0.5 m is more than 25% of a 62 degree view, at both screen shapes (the lens is vertical)
    const tall = 2 * Math.atan(0.155 / 2 / 0.5);
    expect(tall / ((62 * Math.PI) / 180)).toBeGreaterThan(0.25);
  });
  it('the phone has two jolts on the way up: it moves between the positions the held pose alone would give', () => {
    const quiet = (m: number) => -0.62 + (m / 0.5) ** 2 * (3 - 2 * (m / 0.5)) * 0.5;
    const jolted = [0.22, 0.36].map((m) => Math.abs(phonePlace(m).y - quiet(m)));
    expect(Math.max(...jolted)).toBeGreaterThan(0.002);
    expect(Math.abs(phonePlace(0.05).y - quiet(0.05))).toBeLessThan(1e-9);
  });
  it('the phone follows the real camera, not a room position', () => {
    const set = build();
    set.setMoveLevel!('room:move:1', 0.5);
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(80, 1.6, 6);
    cam.lookAt(80, 1.6, 0);
    cam.updateMatrixWorld();
    set.update!(0, cam);
    const phone = set.group.children.find((c) => c.type === 'Group' && c.children.length === 3 && (c.children[0] as THREE.Mesh).geometry.type === 'BoxGeometry')!;
    const a = phone.position.clone();
    // A camera that lags a little (damping) puts it somewhere else: it follows the camera it is given.
    cam.position.set(80.04, 1.62, 5.9);
    cam.rotateY(0.05);
    cam.updateMatrixWorld();
    set.update!(16, cam);
    const b = phone.position.clone();
    expect(a.distanceTo(b)).toBeGreaterThan(0.03);
    // In front of the eyes and a little below, at arm's length.
    const rel = phone.position.clone().add(set.group.position).sub(cam.position).applyQuaternion(cam.quaternion.clone().invert());
    expect(rel.z).toBeCloseTo(-0.5, 1);
    expect(rel.y).toBeLessThan(0);
  });
  it('move 2 swings the door about its hinge at x = -0.6, into the room; move 3 lifts the plate out of the floor', () => {
    const set = build();
    const pivot = set.group.children.find((c) => c.type === 'Group' && c.position.x === -0.6)!;
    expect(pivot.position.z).toBeCloseTo(4.37, 2);
    set.setMoveLevel!('room:move:2', 0);
    expect(pivot.rotation.y).toBe(0);
    set.setMoveLevel!('room:move:2', 1);
    expect(pivot.rotation.y).toBeGreaterThan(1.5); // open, into the room (+y rotation swings the free edge to -z)
    const leaf = pivot.children[0] as THREE.Mesh;
    leaf.geometry.computeBoundingBox();
    const tip = new THREE.Vector3(leaf.geometry.boundingBox!.max.x, 1, 0).applyEuler(pivot.rotation);
    expect(tip.z).toBeLessThan(-0.5);
    const plateLocker = set.pickables.find((p) => (p.userData.pick as { id: string }).id === 'w0')!.parent as THREE.Group;
    const plate = plateLocker.children.find((c) => (c as THREE.Mesh).geometry?.type === 'BoxGeometry') as THREE.Mesh;
    set.setMoveLevel!('room:move:3', 0);
    expect(plate.position.y + 0.13).toBeLessThan(0); // wholly under the floor, so out of view without visible = false
    set.setMoveLevel!('room:move:3', 1);
    expect(plate.position.y).toBe(0.5);
    expect(plate.visible).toBe(true);
  });
  it('the plate that slides in is the plate exhibit’s: the one in bay -1, at least 0.7 m wide', () => {
    const set = build();
    const bay1 = set.pickables.find((p) => (p.userData.pick as { id: string }).id === 'w0')!;
    const plate = (bay1.parent as THREE.Group).children.find((c) => (c as THREE.Mesh).geometry?.type === 'BoxGeometry') as THREE.Mesh;
    expect(plate).toBeDefined();
    plate.geometry.computeBoundingBox();
    expect(plate.geometry.boundingBox!.max.x - plate.geometry.boundingBox!.min.x).toBeGreaterThanOrEqual(0.7);
  });
  it('the hallway is self-lit and ignores fill, key and the spots: it is a basic material with no lights', () => {
    const set = build();
    const hall = meshes(set.group).filter((m) => (m.material as THREE.MeshBasicNodeMaterial).isMeshBasicNodeMaterial && (m.material as THREE.MeshBasicNodeMaterial).colorNode);
    expect(hall.length).toBeGreaterThanOrEqual(2); // the hallway and the door leaf
  });
  it('nothing is hidden with visible = false (the pre-warm skips hidden meshes)', () => {
    const set = build();
    set.setMoveLevel!('room:move:1', 0);
    set.setMoveLevel!('room:move:3', 0);
    for (const m of meshes(set.group)) expect(m.visible).toBe(true);
  });
  it('stays within the draw call budget (low 40, high 70 with shadows) and the triangle budget (50k)', () => {
    const set = build();
    const all = meshes(set.group);
    const casters = all.filter((m) => m.castShadow).length;
    expect(all.length).toBeLessThanOrEqual(40);
    expect(all.length + casters).toBeLessThanOrEqual(70);
    let tris = 0;
    for (const m of all) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3;
    expect(tris).toBeLessThanOrEqual(50000);
  });
  it('with ten a side it still builds and each exhibit has its locker; more than ten are left to the list', () => {
    const set = build(roles(12, 11));
    expect(new Set(set.pickables.map((p) => (p.userData.pick as { id: string }).id)).size).toBe(20);
  });
  it('no exhibits is a plain room: no pickables, no throw', () => {
    expect(build([]).pickables).toHaveLength(0);
    expect(() => build([]).dispose?.()).not.toThrow();
  });
});
