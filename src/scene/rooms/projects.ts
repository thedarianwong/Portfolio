// Walk of Fame: a carpet hall ending in three frames that pick their category.
import * as THREE from 'three/webgpu';
import { frameSlots, ROOM_SIZE } from '../layout';
import { box, glow, placeLights, setPick, shell, std, type BuildContext, type BuiltSet } from './common';

export function buildProjects({ palette }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  group.add(shell({ ...ROOM_SIZE, floor: palette.field, wall: 0x1b1214 }));

  const gold = std(palette.accent, 0.35, 0.8);
  const canvasMat = glow(palette.field, 0.9);
  for (const slot of frameSlots()) {
    const target = { kind: 'category', category: slot.category } as const;
    const frame = box(gold, 2.5, 3.2, 0.12, slot.x, slot.y, slot.z);
    const inner = box(canvasMat, 2.1, 2.8, 0.06, slot.x, slot.y, slot.z + 0.08);
    setPick(frame, target);
    setPick(inner, target);
    group.add(frame, inner);
    pickables.push(frame, inner);
  }
  // Runner carpet stripe down the hall in the accent colour.
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(2, ROOM_SIZE.depth - 1), std(palette.accent, 0.9));
  runner.rotation.x = -Math.PI / 2;
  runner.position.y = 0.01;
  runner.receiveShadow = true;
  group.add(runner);

  const { group: lights, key } = placeLights(palette, {
    keyAt: [0, 3.9, 2],
    keyTo: [0, 1.5, -6],
    keyIntensity: 90,
    angle: 1.0,
    rimAt: [0, 3, -6.5],
    rimIntensity: 25,
    ambient: 0.5,
  });
  group.add(lights);
  return { group, pickables, shadowLights: [key] };
}
