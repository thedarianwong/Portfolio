// Press room: podium and backdrop. Nothing here is pickable.
import * as THREE from 'three/webgpu';
import { ROOM_SIZE } from '../layout';
import { box, glow, placeLights, shell, std, type BuildContext, type BuiltSet } from './common';

export function buildPress({ palette }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  group.add(shell({ ...ROOM_SIZE, floor: 0x2a2d33, wall: 0x1b1d22 }));

  const panel = std(palette.field, 0.6);
  const stripe = glow(palette.accent, 0.8);
  for (let i = -2; i <= 2; i++) box(i % 2 === 0 ? panel : std(0x8d96a3, 0.6), 1.9, 3.4, 0.08, i * 1.95, 1.9, -7.8, group);
  box(stripe, 9.8, 0.08, 0.1, 0, 3.7, -7.7, group);

  const wood = std(0x5a4636, 0.6);
  box(wood, 1.1, 1.1, 0.7, 0, 0.55, -5, group);
  box(std(0x2a2d33, 0.3, 0.6), 1.3, 0.06, 0.9, 0, 1.13, -5, group);
  const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 8), std(0x111111, 0.4, 0.8));
  mic.position.set(0.2, 1.36, -5);
  group.add(mic);

  const { group: lights, key } = placeLights(palette, {
    keyAt: [0, 3.9, -1],
    keyTo: [0, 1.2, -5.5],
    keyIntensity: 110,
    angle: 0.9,
    rimAt: [0, 3, -7],
    rimIntensity: 0,
    ambient: 0.5,
  });
  group.add(lights);
  return { group, pickables: [], shadowLights: [key] };
}
