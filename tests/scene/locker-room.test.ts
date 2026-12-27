// The Locker room set (rough): ring of lockers, hallway, door, phone. Every light and move does its job, all at 0 is black,
// lockers are picked by exhibit and plain ones never are. Builds without a renderer or a DOM.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { LOCKER_RING, lockerBays } from '../../src/scene/lockerLayout';
import { buildWork, jerseyColour, phonePlace, phoneShown, plateBase, trimColour } from '../../src/scene/rooms/work';
import { LOCKER_LOOK } from '../../src/scene/rooms/workLook';
import { plateBox } from '../../src/scene/rooms/workShapes';
import { WALK_LIGHTS } from '../../src/scene/walk';
import type { Exhibit } from '../../src/types';
import { FIXTURE_EXHIBITS } from './fixtures';

type Uniform = { value: number };
interface Levels { rise: Uniform; phoneGlow: Uniform; spot2: Uniform; spot3: Uniform; door: Uniform; ring: Uniform }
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
    // One mesh a locker (the frame); the plate, jersey, plain lockers, divider and door have no pick of their own.
    expect(set.pickables).toHaveLength(6);
    for (const m of meshes(set.group)) if (!set.pickables.includes(m)) expect(m.userData.pick).toBeUndefined();
  });
  it('lockers stand on the ring at radius 4.6, open face to the middle, in the bays the layout names', () => {
    const set = build();
    const frames = set.pickables;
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
      expect(f.userData.screenBox).toEqual(plateBox()); // screenRect is the whole header plate
    });
  });
  it('jersey and plate take the exhibit’s colours, the trim its second colour; with none they are neutral', () => {
    const e = { ...base, jersey: '#112233', trim: '#abcdef' };
    expect(jerseyColour(e)).toBe(0x112233);
    expect(plateBase(e)).toBe(0x112233);
    expect(trimColour(e)).toBe(0xabcdef);
    expect(jerseyColour(base)).toBe(LOCKER_LOOK.colours.neutralJersey);
    expect(plateBase(base)).toBe(LOCKER_LOOK.colours.neutralPlate);
    expect(trimColour(base)).toBe(LOCKER_LOOK.colours.neutralTrim);
    expect(jerseyColour({ ...base, jersey: 'blue' })).toBe(LOCKER_LOOK.colours.neutralJersey);
  });
  it('builds with the spec’s six companies, each with its own plate material, and a logo that may be missing', () => {
    const table: Array<[string, string, string, string]> = [['bci', '#00365B', '#1BA1B4', 'bci.png'], ['translink', '#0179C1', '#FFFFFF', 'translink.png'], ['worksafebc', '#F79020', '#010101', 'worksafebc.png'], ['vancity', '#F04E39', '#FAF2E4', 'vancity.png'], ['malaysia-singaporean-club', '#BC292A', '#FEF6ED', 'mssc.png'], ['sfu-surge', '#3B4DB0', '#FFFFFF', 'surge.svg']];
    const ex = table.map(([id, jersey, trim, logo], i) => ({ ...base, id, wall: i < 4 ? ('work' as const) : ('captain' as const), org: id, role: 'Analytics Solutions Engineer', jersey, trim, logo }));
    const set = build(ex);
    expect(set.pickables).toHaveLength(6);
    expect(set.ready).toBeInstanceOf(Promise);
    const plates = meshes(set.group).filter((m) => m.geometry.attributes.zone);
    expect(plates).toHaveLength(6);
    expect(new Set(plates.map((p) => p.material)).size).toBe(6);
  });
  it('is fully black with every walk light at 0, wherever the props are', () => {
    for (const m of [0, 0.5, 1]) {
      const set = build();
      for (const k of ['room:move:1', 'room:move:2', 'room:move:3'] as const) set.setMoveLevel!(k, m);
      setAll(set, 0);
      for (const l of lights(set.group)) expect(l.intensity).toBe(0);
      const v = lv(set);
      expect([v.rise.value, v.phoneGlow.value, v.spot2.value, v.spot3.value, v.ring.value]).toEqual([0, 0, 0, 0, 0]);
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
    expect(v.ring.value).toBe(1); // the ceiling ring light comes with the fill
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
    expect(held.y).toBeCloseTo(LOCKER_LOOK.phone3d.heldY, 2);
    expect(held.x).toBeCloseTo(0, 6); // centred
    expect(held.z).toBe(-0.5);
    expect(phonePlace(1).y).toBeLessThan(-0.55);
    // The lens is vertical, so one share holds at both screen shapes: 45% of the height at 62 degrees, 0.5 m away.
    const share = LOCKER_LOOK.phone3d.height / (2 * 0.5 * Math.tan((31 * Math.PI) / 180));
    expect(share).toBeGreaterThanOrEqual(0.45);
    // On a 390 x 844 screen it still fits across (width of the view at 0.5 m is 0.278 m).
    expect(LOCKER_LOOK.phone3d.width + 0.04).toBeLessThan(2 * 0.5 * Math.tan((31 * Math.PI) / 180) * (390 / 844));
  });
  it('the phone has two jolts on the way up: it moves between the positions the held pose alone would give', () => {
    const { away, heldY } = LOCKER_LOOK.phone3d;
    const quiet = (m: number) => away + (m / 0.5) ** 2 * (3 - 2 * (m / 0.5)) * (heldY - away);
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
    const phone = set.group.children.find((c) => c.type === 'Group' && c.children.length === 2 && (c.children[0] as THREE.Mesh).geometry.type === 'ExtrudeGeometry')!;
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
  it('move 2 swings the door about its hinge at x = -0.6, into the room; move 3 drops the whole plate in from above the ceiling', () => {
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
    const plate = plateLocker.children.find((c) => (c as THREE.Mesh).geometry?.attributes.zone) as THREE.Mesh;
    set.setMoveLevel!('room:move:3', 0);
    expect(plate.position.y).toBeGreaterThanOrEqual(LOCKER_RING.ceiling); // wholly above the ceiling, so out of view without visible = false
    set.setMoveLevel!('room:move:3', 1);
    expect(plate.position.y).toBe(LOCKER_LOOK.plate.bottomAt);
    expect(plate.visible).toBe(true);
  });
  it('the plate that slides in is the plate exhibit’s: the one in bay -1, at least 0.7 m wide', () => {
    const set = build();
    const bay1 = set.pickables.find((p) => (p.userData.pick as { id: string }).id === 'w0')!;
    const plate = (bay1.parent as THREE.Group).children.find((c) => (c as THREE.Mesh).geometry?.attributes.zone) as THREE.Mesh;
    expect(plate).toBeDefined();
    plate.geometry.computeBoundingBox();
    expect(plate.geometry.boundingBox!.max.x - plate.geometry.boundingBox!.min.x).toBeGreaterThanOrEqual(0.7);
  });
  it('the hallway is self-lit and ignores fill, key and the spots: it is a basic material with no lights', () => {
    const set = build();
    const hall = meshes(set.group).filter((m) => (m.material as THREE.MeshBasicNodeMaterial).isMeshBasicNodeMaterial && (m.material as THREE.MeshBasicNodeMaterial).colorNode);
    expect(hall.length).toBeGreaterThanOrEqual(2); // the hallway and the door leaf
  });
  it('the floor stops at the door wall: it never shares a plane with the hallway floor', () => {
    const set = build();
    const floor = meshes(set.group).find((m) => m.geometry.attributes.glow && m.geometry.attributes.position!.count > 100 && m.receiveShadow)!;
    floor.geometry.computeBoundingBox();
    expect(floor.geometry.boundingBox!.max.z).toBeLessThan(4.34);
    expect(floor.geometry.boundingBox!.min.z).toBeLessThan(-5);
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
