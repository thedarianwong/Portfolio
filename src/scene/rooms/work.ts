// Locker room: two walls of lockers (work, captain's) that pick their exhibit.
import * as THREE from 'three/webgpu';
import { lockerSlots, ROOM_SIZE, type Slot } from '../layout';
import { box, glow, placeLights, setPick, shell, std, type BuildContext, type BuiltSet } from './common';

export function buildWork({ exhibits, palette, palettes }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  group.add(shell({ ...ROOM_SIZE, floor: 0x1c1a22, wall: 0x2a2433 }));

  const body = std(palette.field, 0.45, 0.5);
  const plate = glow(palette.accent, 1.2);
  const captainPlate = glow(palettes.education.accent, 1.6);
  const bench = std(0x3a3340, 0.8);

  const addLocker = (slot: Slot, plateMat: THREE.Material): void => {
    const locker = new THREE.Group();
    locker.position.set(slot.x, 0, slot.z);
    locker.rotation.y = slot.rotY;
    const b = box(body, 0.6, 2.1, 1.0, 0, 1.05, 0, locker);
    const p = box(plateMat, 0.04, 0.3, 0.5, 0.32, 1.7, 0, locker);
    for (const m of [b, p]) {
      setPick(m, { kind: 'exhibit', id: slot.id });
      pickables.push(m);
    }
    group.add(locker);
  };
  const slots = lockerSlots(exhibits);
  slots.work.forEach((s) => addLocker(s, plate));
  slots.captain.forEach((s) => addLocker(s, captainPlate));
  box(bench, 1.2, 0.45, 3, 0, 0.225, 1, group);

  const { group: lights, key } = placeLights(palette, {
    keyAt: [0, 3.9, 3],
    keyTo: [0, 1, -3],
    keyIntensity: 90,
    angle: 1.1,
    rimAt: [0, 3, -7],
    rimIntensity: 25,
    ambient: 0.45,
  });
  group.add(lights);
  return { group, pickables, shadowLights: [key] };
}
