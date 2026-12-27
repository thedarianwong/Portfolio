// Film room (M5-A rough): a dark screening room whose end wall holds the screen. The screen is the tape (researchTape.ts):
// real geometry that flattens onto it at room:move:3. Tapes on a shelf pick their study.
import * as THREE from 'three/webgpu';
import type { RoomMove, WalkLight } from '../../types';
import { clampLevel } from '../reveal';
import { TAPE } from '../tape';
import type { BuiltSet } from './common';
import { FILM_LOOK as L } from './researchLook';
import { buildTape } from './researchTape';

const R = L.room;
const mat = (hex: number, roughness = 0.9): THREE.MeshStandardNodeMaterial => new THREE.MeshStandardNodeMaterial({ color: hex, roughness });

export function buildResearch(): BuiltSet {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const own = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);

  // Everything but the tape and the lights. Before the tape flattens it is carried out of view (never hidden: a hidden mesh
  // is skipped by the pre-warm), and it comes back at the same moment as the flat picture.
  const room = new THREE.Group();
  group.add(room);
  const depth = R.back - R.front;
  const cz = (R.back + R.front) / 2;
  const floor = new THREE.Mesh(own(new THREE.PlaneGeometry(R.halfWidth * 2, depth).rotateX(-Math.PI / 2).translate(0, 0, cz)), mat(L.colours.floor, 0.8));
  const ceiling = new THREE.Mesh(own(new THREE.PlaneGeometry(R.halfWidth * 2, depth).rotateX(Math.PI / 2).translate(0, R.height, cz)), mat(L.colours.ceiling));
  const side = (x: number, ry: number): THREE.Mesh => new THREE.Mesh(own(new THREE.PlaneGeometry(depth, R.height).rotateY(ry).translate(x, R.height / 2, cz)), mat(L.colours.wall));
  const back = new THREE.Mesh(own(new THREE.PlaneGeometry(R.halfWidth * 2, R.height).rotateY(Math.PI).translate(0, R.height / 2, R.back)), mat(L.colours.wall));
  // The wall with the screen's opening, facing the room.
  const wall = new THREE.Shape();
  wall.moveTo(-R.halfWidth, 0);
  wall.lineTo(R.halfWidth, 0);
  wall.lineTo(R.halfWidth, R.height);
  wall.lineTo(-R.halfWidth, R.height);
  wall.closePath();
  const hole = new THREE.Path();
  const sw = TAPE.screen.width / 2;
  const sh = TAPE.screen.height / 2;
  hole.moveTo(-sw, TAPE.eye.y - sh);
  hole.lineTo(-sw, TAPE.eye.y + sh);
  hole.lineTo(sw, TAPE.eye.y + sh);
  hole.lineTo(sw, TAPE.eye.y - sh);
  hole.closePath();
  wall.holes.push(hole);
  const endWall = new THREE.Mesh(own(new THREE.ShapeGeometry(wall)), mat(L.colours.wall));
  endWall.position.z = R.front;
  for (const m of [floor, ceiling, side(-R.halfWidth, Math.PI / 2), side(R.halfWidth, -Math.PI / 2), back, endWall]) {
    m.receiveShadow = true;
    room.add(m);
  }

  const tape = buildTape();
  group.add(tape.group);
  const lv = tape.levels;

  const setWalkLevel = (light: WalkLight, raw: number): void => {
    const level = clampLevel(raw);
    switch (light) {
      case 'room:key':
        lv.key.value = level;
        break;
      case 'room:drape':
        lv.drape.value = level;
        break;
      case 'room:spot:1':
        lv.flash.value = Math.sin(Math.PI * level);
        break;
      default:
        break;
    }
  };
  const setMoveLevel = (move: RoomMove, raw: number): void => {
    const level = clampLevel(raw);
    if (move === 'room:move:1') lv.m1.value = level;
    else if (move === 'room:move:2') lv.m2.value = level;
    else {
      lv.m3.value = level;
      room.position.y = level < 0.5 ? -400 : 0;
    }
  };

  group.userData.levels = lv;
  return {
    group,
    pickables: [],
    shadowLights: [],
    setWalkLevel,
    setMoveLevel,
    dispose() {
      tape.dispose();
      geos.forEach((g) => g.dispose());
    },
  };
}
