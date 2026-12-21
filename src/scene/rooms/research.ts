// Film room: a tape shelf in the dark, one tape per study, each picks its exhibit.
import * as THREE from 'three/webgpu';
import { ROOM_SIZE, TAPE_COLUMNS, TAPE_ROW_HEIGHT, tapeSlots } from '../layout';
import { box, glow, placeLights, setPick, shell, std, type BuildContext, type BuiltSet } from './common';

export function buildResearch({ exhibits, palette }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  group.add(shell({ ...ROOM_SIZE, floor: 0x0d0f14, wall: 0x14161c }));

  const slots = tapeSlots(exhibits);
  const rows = Math.max(1, Math.ceil(slots.length / TAPE_COLUMNS));
  const wood = std(0x2b2a33, 0.8);
  for (let r = 0; r < rows; r++) {
    box(wood, TAPE_COLUMNS * 1.15 + 0.4, 0.08, 0.8, 0, 0.5 + r * TAPE_ROW_HEIGHT, -7.5, group);
  }
  const shellMat = std(0x1e2027, 0.5, 0.3);
  const labelMat = glow(palette.field, 1.8);
  for (const s of slots) {
    const tape = box(shellMat, 0.9, 0.55, 0.14, s.x, s.y, s.z + 0.2, group);
    const label = box(labelMat, 0.6, 0.12, 0.02, s.x, s.y + 0.1, s.z + 0.28, group);
    for (const m of [tape, label]) {
      setPick(m, { kind: 'exhibit', id: s.id });
      pickables.push(m);
    }
  }
  // A dim projector screen over the shelf for something to read in the haze.
  box(glow(palette.keyLight, 0.5), 4, 1.4, 0.04, 0, 3.2, -7.9, group);

  const { group: lights, key } = placeLights(palette, {
    keyAt: [0, 3.9, -1],
    keyTo: [0, 1.2, -7.2],
    keyIntensity: 70,
    angle: 0.7,
    rimAt: [0, 3, -5],
    rimIntensity: 30,
    ambient: 0.2,
  });
  group.add(lights);
  return { group, pickables, shadowLights: [key] };
}
