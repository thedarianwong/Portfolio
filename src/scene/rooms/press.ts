// The Press Conference (M5-B2): a stage with side steps, the painted step-and-repeat wall, a table with a black cloth, a mic, water
// and a name plate, and four rows of reporters (the court's own people) with cameras and phones. Every light is a level and rests
// at 0 = black: fill (the room), key (the table), rise (the stage and the wall), drape (the flashes), spot:1 (the asker),
// move:1 (their hand). Positions are PRESS_SET in src/paths/roomSets.ts.
import * as THREE from 'three/webgpu';
import { texture, uniform, vec3 } from 'three/tsl';
import type { RoomMove, WalkLight } from '../../types';
import { PRESS_SET } from '../../paths/roomSets';
import { clampLevel } from '../reveal';
import { box, std, type BuildContext, type BuiltSet } from './common';
import { shell } from './shell';
import { flashAt, PRESS_FLASH_TIMES } from './pressFlash';
import { paintPlate, paintWall } from './pressPaint';
import { buildPressRoom } from './pressRoom';
import { buildPressPeople, reporterSeats, type PressPeople } from './pressPeople';
import { markReadable } from '../readable';
import { paintCarpet, paintPlaster, paintWood, tileTexture, TILE_METRES, worldTile } from './pressSurface';

const S = PRESS_SET;
const WALL_W = 9;
const WALL_H = 3.2;
const reduced = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function buildPress({ palette, tier }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const own: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => (own.push(x), x);
  const fill = uniform(0);
  const rise = uniform(0);
  const keyU = uniform(0);

  // Painted surfaces (pressSurface.ts): each is one tile laid by world position; without a DOM the plain colours stay.
  const surface = (paint: HTMLCanvasElement | null, metres: number, vertical = false): unknown => {
    if (!paint) return undefined;
    return worldTile(keep(tileTexture(paint)), metres, vertical);
  };

  // The room: 14 wide, 16 deep, 4.6 high, from the wall behind the stage (z = 4.2) towards the reporters.
  const room = shell({ width: S.room.width, depth: S.room.depth, height: S.room.height, floor: 0x3a5f80,
    wall: 0x557da0,
    floorNode: surface(paintCarpet(tier ?? 'medium', 0x3a5f80), TILE_METRES.carpet),
    wallNode: surface(paintPlaster(tier ?? 'medium', 0x557da0), TILE_METRES.plaster),
  });
  room.position.z = S.stage.back - S.room.depth / 2;
  group.add(room);

  // The stage, its lit front edge, and three steps up its left side.
  const stageMat = std(0xa87850, 0.7);
  const stageWood = surface(paintWood(tier ?? 'medium', 0xa87850, 5, 31), TILE_METRES.wood);
  if (stageWood) stageMat.colorNode = stageWood as never;
  const top = S.stage.height;
  box(stageMat, S.stage.width, top, S.stage.back - S.stage.front, 0, top / 2, (S.stage.front + S.stage.back) / 2, group);
  const edge = new THREE.MeshStandardNodeMaterial({ color: 0x10131a, emissive: new THREE.Color(0xffe0a0), emissiveIntensity: 0, roughness: 0.4 });
  edge.emissiveNode = (rise as never as { mul(n: number): never }).mul(0.9) as never;
  box(edge, S.stage.width, 0.04, 0.05, 0, top - 0.02, S.stage.front - 0.02, group);
  const stepW = (S.steps.toX - S.steps.fromX) / S.steps.count;
  for (let i = 0; i < S.steps.count; i++) {
    const h = (top * (i + 1)) / S.steps.count;
    box(stageMat, stepW, h, S.steps.toZ - S.steps.fromZ, S.steps.fromX + stepW * (i + 0.5), h / 2, (S.steps.fromZ + S.steps.toZ) / 2, group);
  }

  // The wall behind: the step-and-repeat, painted, lit by itself and a wash.
  const wallTex = paintWall(tier ?? 'medium', { width: WALL_W, height: WALL_H });
  const wallMat = new THREE.MeshStandardNodeMaterial({ color: 0x1f6a9c, roughness: 0.8 });
  if (wallTex) {
    keep(wallTex);
    wallMat.colorNode = texture(wallTex) as never;
    wallMat.emissiveNode = (texture(wallTex) as never as { mul(n: unknown): never }).mul((rise as never as { mul(n: number): never }).mul(0.55)) as never;
  }
  keep(wallMat);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W, WALL_H), wallMat);
  wall.position.set(0, top + WALL_H / 2, S.stage.back - 0.02);
  wall.rotation.y = Math.PI;
  keep(wall.geometry);
  group.add(wall);

  // The same wall again down the right side of the stage and room, so the walk up the steps passes it: seen behind the table from the steps.
  const SIDE = { length: 13, z0: S.stage.back, height: 3.4 };
  const sideTex = paintWall(tier ?? 'medium', { width: SIDE.length, height: SIDE.height });
  const sideMat = new THREE.MeshStandardNodeMaterial({ color: 0x1f6a9c, roughness: 0.8 });
  if (sideTex) {
    keep(sideTex);
    sideMat.colorNode = texture(sideTex) as never;
    sideMat.emissiveNode = (texture(sideTex) as never as { mul(n: unknown): never }).mul((rise as never as { mul(n: number): never }).mul(0.6)) as never;
  }
  keep(sideMat);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(SIDE.length, SIDE.height), sideMat);
  side.position.set(S.room.width / 2 - 0.03, SIDE.height / 2 + 0.05, SIDE.z0 - SIDE.length / 2);
  side.rotation.y = -Math.PI / 2;
  keep(side.geometry);
  group.add(side);
  const dressing = buildPressRoom(tier ?? 'medium');
  group.add(dressing.group);

  // The table: a black cloth to the floor, a top slab, one mic, a glass of water and the name plate facing the room.
  const T = S.table;
  const cloth = std(0x1c4462, 0.95);
  box(cloth, T.width - 0.04, T.top - 0.04, T.depth - 0.04, T.x, top + (T.top - 0.04) / 2, T.z, group);
  const topMat = std(0xb98250, 0.35, 0.2);
  const topWood = surface(paintWood(tier ?? 'medium', 0xb98250, 3, 41), TILE_METRES.wood);
  if (topWood) topMat.colorNode = topWood as never;
  box(keep(topMat), T.width, 0.04, T.depth + 0.1, T.x, top + T.top - 0.02, T.z, group);
  const deck = top + T.top;
  const micMat = std(0x0d0e11, 0.35, 0.7);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.02, 14), micMat);
  stand.position.set(0.35, deck + 0.01, T.z - 0.05);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), micMat);
  neck.position.set(0.35, deck + 0.12, T.z - 0.05);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.07, 4, 10), micMat);
  // The head's back end sits on the neck's top (a gooseneck bend): the capsule is 0.11 long, tilted towards -z and slightly up.
  head.rotation.x = -Math.PI / 2.6;
  head.position.set(0.35, deck + 0.22 + Math.cos(Math.PI / 2.6) * 0.055, T.z - 0.05 - Math.sin(Math.PI / 2.6) * 0.055);
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), micMat);
  joint.position.set(0.35, deck + 0.22, T.z - 0.05);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.03, 0.1, 14),
    new THREE.MeshStandardNodeMaterial({ color: 0x9fc4d6, roughness: 0.1, transparent: true, opacity: 0.55 }),
  );
  glass.position.set(0.85, deck + 0.05, T.z - 0.15);
  const plateTex = paintPlate('DARIAN WONG');
  const plateMat = std(0x8d96a3, 0.5);
  if (plateTex) {
    keep(plateTex);
    plateMat.colorNode = texture(plateTex) as never;
  }
  // Half the old size, on a small foot so it stands up off the cloth: high enough to be seen above the question panel.
  const plate = markReadable(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.085, 0.01), plateMat));
  plate.position.set(0.02, deck + 0.125, T.z - T.depth / 2 + 0.05);
  plate.rotation.x = -0.2;
  const foot = std(0x15171c, 0.6);
  keep(foot);
  const toe = box(foot, 0.1, 0.08, 0.025, 0.02, deck + 0.04, T.z - T.depth / 2 + 0.05);
  group.add(stand, neck, joint, head, glass, plate, toe);
  [micMat, plateMat].forEach(keep);

  // The chair behind the table: the visitor sits in it.
  const leather = std(0x28506c, 0.6);
  box(leather, 0.52, 0.08, 0.5, S.seat.x, top + 0.45, S.seat.z, group);
  box(leather, 0.52, 0.58, 0.07, S.seat.x, top + 0.78, S.seat.z + 0.27, group);
  box(std(0x0d0e11, 0.5, 0.6), 0.06, 0.42, 0.06, S.seat.x, top + 0.22, S.seat.z, group);

  // Lights: a hemisphere for the room, a key over the table, a wash for the stage and wall, a pool on the asker, one local flash.
  const hemi = new THREE.HemisphereLight(0xffdcb8, 0x6a7c84, 0);
  const key = new THREE.SpotLight(palette.keyLight, 0, 0, 0.62, 0.6, 2);
  key.position.set(0, 4.4, S.seat.z + 0.9);
  key.target.position.set(0, top + T.top, T.z);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 14;
  const wash = new THREE.SpotLight(0xfff0d4, 0, 0, 0.8, 0.7, 2);
  wash.position.set(0, 4.4, -1.8);
  wash.target.position.set(0, top + 1.4, S.stage.back - 0.4);
  const asker = new THREE.SpotLight(0xffe2b0, 0, 0, 0.26, 0.7, 2);
  asker.position.set(S.asker.x + 0.6, 4.2, S.asker.z + 3.0);
  asker.target.position.set(S.asker.x, 1.2, S.asker.z);
  const flashLight = new THREE.PointLight(0xdfe8ff, 0, 5.5, 2);
  flashLight.visible = true;
  group.add(hemi, key, key.target, wash, wash.target, asker, asker.target, flashLight);

  // The flash itself: a small soft glow where one camera is, never more than one at a time.
  const glowMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const glowLevel = uniform(0);
  glowMat.colorNode = vec3(1.4, 1.3, 1.2) as never;
  const radial = new THREE.PlaneGeometry(0.5, 0.5);
  const glow = new THREE.Mesh(radial, glowMat);
  glow.position.set(0, -50, 0);
  glow.frustumCulled = false;
  group.add(glow);
  [glowMat, radial].forEach(keep);
  glowMat.opacityNode = (() => {
    // A soft round spot: bright in the middle, gone at the edge.
    const u = texture(softSpot());
    keep(u.value as THREE.Texture);
    return (u as never as { r: { mul(n: unknown): never } }).r.mul(glowLevel) as never;
  })();

  // The reporters come in with the court's two people models (their own lazy chunk); without them the room has none, never a stand-in.
  let people: PressPeople | null = null;
  let fillNow = 0;
  let handNow = 0;
  let drapeNow = 0;
  const flashes = (): void => {
    const f = reduced() || !people ? null : flashAt(drapeNow);
    flashLight.intensity = f ? 70 * f.level : 0;
    glowLevel.value = f ? f.level : 0;
    const cams = people?.cameras ?? [];
    if (f && cams.length) {
      // A fixed choice of camera for each flash, spread over the room.
      const c = cams[f.index % cams.length] as { x: number; y: number; z: number };
      flashLight.position.set(c.x, c.y + 0.1, c.z + 0.35);
      glow.position.set(c.x, c.y, c.z + 0.15);
    } else glow.position.set(0, -50, 0);
  };
  const ready = (async (): Promise<void> => {
    try {
      const m = await import('../courtModels');
      const [peopleModel, chairModel] = await Promise.all([m.loadCourtModel('courtside_people'), m.loadCourtModel('courtside_chair')]);
      people = buildPressPeople(peopleModel, chairModel, reporterSeats());
      group.add(people.group);
      people.setHand(handNow);
      people.setFill(fillNow);
      flashes();
    } catch {
      // no reporters this visit
    }
  })();

  const setWalkLevel = (light: WalkLight, raw: number): void => {
    const v = clampLevel(raw);
    switch (light) {
      case 'room:fill':
        fillNow = v;
        hemi.intensity = 3.4 * v;
        dressing.setFill(v);
        fill.value = v;
        people?.setFill(v);
        break;
      case 'room:key':
        keyU.value = v;
        key.intensity = 80 * v;
        break;
      case 'room:rise':
        rise.value = v;
        wash.intensity = 110 * v;
        break;
      case 'room:drape':
        drapeNow = v;
        flashes();
        break;
      case 'room:spot:1':
        asker.intensity = 90 * v;
        break;
      default:
        break;
    }
  };
  const setMoveLevel = (move: RoomMove, raw: number): void => {
    if (move !== 'room:move:1') return;
    handNow = clampLevel(raw);
    people?.setHand(handNow);
  };
  void PRESS_FLASH_TIMES;

  return {
    group,
    pickables: [],
    shadowLights: [key],
    setWalkLevel,
    setMoveLevel,
    ready,
    dispose() {
      people?.dispose();
      dressing.dispose();
      own.forEach((d) => d.dispose());
    },
  };
}

/** A small white soft-edged round spot, for the flash. */
function softSpot(): THREE.Texture {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (canvas) {
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d');
    if (c) {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
  }
  if (canvas) return new THREE.CanvasTexture(canvas);
  const flat = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  flat.needsUpdate = true;
  return flat;
}
