// The Press Conference's room around the stage: doors, a rail and a deeper blue below it on the back and left walls, ceiling lamps, an exit light.
// The step-and-repeat walls are in press.ts. Lit by the room's fill (hemisphere) and, for the lamps, by `fill` itself.
import * as THREE from 'three/webgpu';
import { uniform, vec3 } from 'three/tsl';
import { PRESS_SET } from '../../paths/roomSets';
import type { QualityTier } from '../../types';
import { box, std } from './common';
import { paintWood, tileTexture, TILE_METRES, worldTile } from './pressSurface';

const R = PRESS_SET.room;
/** The back wall (towards the reporters) and the left wall, where the room is not the step-and-repeat. */
export function buildPressRoom(tier: QualityTier = 'medium'): { group: THREE.Group; setFill(level: number): void; dispose(): void } {
  const group = new THREE.Group();
  const fill = uniform(0);
  const mats: THREE.Material[] = [];
  const keep = <T extends THREE.Material>(m: T): T => (mats.push(m), m);
  const backZ = PRESS_SET.stage.back - R.depth + 0.04;
  const leftX = -R.width / 2 + 0.04;
  // Out of the lights' reach, so each piece carries a little of its own colour, rising with the room's fill.
  const textures: THREE.Texture[] = [];
  // Wood grain and seams on the doors (pressSurface.ts); without a DOM they keep their plain colours.
  const woodOf = (hex: number, planks: number, seed: number, vertical: boolean): unknown => {
    const paint = paintWood(tier, hex, planks, seed);
    if (!paint) return null;
    const t = tileTexture(paint);
    textures.push(t);
    return worldTile(t, TILE_METRES.wood, vertical);
  };
  const lit = (hex: number, rough: number, share: number, painted: unknown = null): THREE.MeshStandardNodeMaterial => {
    const m = keep(std(hex, rough));
    const c = new THREE.Color(hex);
    if (painted) {
      m.colorNode = painted as never;
      m.emissiveNode = (painted as { mul(n: unknown): { mul(n: unknown): never } }).mul(fill).mul(share) as never;
    } else m.emissiveNode = vec3(c.r, c.g, c.b).mul(fill).mul(share) as never;
    return m;
  };
  // Blue like the room's other walls (Darian 2027-01-01: the wooden walls looked out of place); the wood is on the floor now.
  const upper = lit(0x8595a2, 0.95, 0.2); // the far wall gets less of the room's light than the side walls: this brings it to their blue
  const lower = lit(0x2f5278, 0.9, 0.34);
  const door = lit(0x3d3f86, 0.7, 0.75, woodOf(0x3d3f86, 6, 23, true)); // blue-purple wood, painted: the grain shows through
  const frame = lit(0x2a2454, 0.8, 0.6, woodOf(0x2a2454, 5, 24, false));
  const glass = lit(0xffd79a, 0.5, 1.1);
  const trim = lit(0xd8ecf4, 0.5, 0.6);
  const lamp = keep(new THREE.MeshBasicNodeMaterial({ fog: false }));
  lamp.colorNode = vec3(1.0, 0.92, 0.78).mul(fill).mul(1.1) as never;
  const exit = keep(new THREE.MeshBasicNodeMaterial({ fog: false }));
  exit.colorNode = vec3(0.2, 1.0, 0.45).mul(fill).mul(0.9) as never;

  // Back wall: two doors with an exit light over each, on the same blue wall as the rest of the room.
  for (const x of [-4.6, 4.6]) {
    box(frame, 2.0, 2.5, 0.16, x, 1.25, backZ + 0.05, group);
    for (const s of [-1, 1]) {
      box(door, 0.86, 2.3, 0.1, x + s * 0.445, 1.15, backZ + 0.12, group);
      box(glass, 0.3, 0.72, 0.03, x + s * 0.445, 1.68, backZ + 0.175, group);
      box(trim, 0.6, 0.07, 0.06, x + s * 0.445, 1.05, backZ + 0.2, group);
      box(trim, 0.7, 0.22, 0.02, x + s * 0.445, 0.16, backZ + 0.175, group);
    }
    box(exit, 0.44, 0.16, 0.05, x, 2.72, backZ + 0.06, group);
  }
  box(upper, R.width, R.height, 0.07, 0, R.height / 2, backZ - 0.01, group);
  box(lower, R.width, 1.16, 0.08, 0, 0.58, backZ, group);
  box(trim, R.width - 0.4, 0.05, 0.09, 0, 1.18, backZ + 0.05, group); // a rail along the wall
  // Left wall: the same deeper blue under the rail, the length of the room.
  box(lower, 0.07, 1.16, R.depth - 0.1, leftX, 0.58, PRESS_SET.stage.back - R.depth / 2, group).castShadow = false;
  box(trim, 0.09, 0.05, R.depth - 1, leftX, 1.18, PRESS_SET.stage.back - R.depth / 2, group);
  // Ceiling lamps: three bars over the reporters and two over the stage.
  for (const z of [3.2, 0.4, -3.2, -6.4, -9.6]) box(lamp, 5.2, 0.05, 0.22, 0, R.height - 0.04, z, group);
  return {
    group,
    setFill(level) {
      fill.value = level;
    },
    dispose() {
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    },
  };
}
