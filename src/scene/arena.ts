// The court hub: floor, lines, hoops, tunnels with sign blocks, rafter jerseys, ball, jumbotron block.
import * as THREE from 'three/webgpu';
import { length, smoothstep, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { QualityTier, RoomId } from '../types';
import { TIER_SETTINGS } from './quality';
import { jerseySlots } from './layout';
import { signLight } from './reveal';
import { buildEffects, floorMaterial } from './lighting';
import { COURT_LOOK } from './look';
import { createRevealUniforms, tagReveal } from './revealNodes';
import { box, glow, placeLights, setPick, std, type BuildContext, type BuiltSet } from './rooms/common';

export const COURT_LENGTH = 28;
export const COURT_WIDTH = 15;
export const RIM_HEIGHT = 3.05;
const WALL_X = 16.5;
const WALL_Z = 9.5;
const LINE_Y = 0.006;
const LINE_W = 0.07;

function plane(w: number, d: number, x: number, z: number): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  g.translate(x, LINE_Y, z);
  return g;
}

function outline(cx: number, cz: number, w: number, d: number): THREE.BufferGeometry[] {
  return [
    plane(w + LINE_W, LINE_W, cx, cz - d / 2),
    plane(w + LINE_W, LINE_W, cx, cz + d / 2),
    plane(LINE_W, d, cx - w / 2, cz),
    plane(LINE_W, d, cx + w / 2, cz),
  ];
}

/** All court lines merged into one mesh (one draw call). */
function courtLines(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [
    ...outline(0, 0, COURT_LENGTH - 0.4, COURT_WIDTH - 0.4),
    plane(LINE_W, COURT_WIDTH - 0.4, 0, 0),
  ];
  for (const side of [-1, 1]) parts.push(...outline(side * (COURT_LENGTH / 2 - 0.2 - 2.9), 0, 5.8, 4.9));
  const ring = new THREE.RingGeometry(1.8 - LINE_W / 2, 1.8 + LINE_W / 2, 48);
  ring.rotateX(-Math.PI / 2);
  ring.translate(0, LINE_Y, 0);
  // mergeGeometries needs matching index state and attributes.
  const merged = mergeGeometries([...parts, ring].map((g) => g.toNonIndexed()));
  parts.forEach((g) => g.dispose());
  ring.dispose();
  const mesh = new THREE.Mesh(merged, std(0xf2f4f8, 0.6));
  mesh.receiveShadow = true;
  return mesh;
}

function hoop(side: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const metal = std(0x3a3f48, 0.4, 0.7);
  const baseline = COURT_LENGTH / 2 + 0.6;
  const boardX = COURT_LENGTH / 2 - 1.2;
  box(metal, 0.2, 3.6, 0.2, baseline, 1.8, 0, g);
  box(metal, baseline - boardX, 0.12, 0.12, (baseline + boardX) / 2, 3.4, 0, g);
  box(new THREE.MeshStandardNodeMaterial({ color: 0xdfe6ee, roughness: 0.3, transparent: true, opacity: 0.85 }), 0.05, 1.05, 1.8, boardX, RIM_HEIGHT + 0.3, 0, g);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 10, 24), glow(0xff7a1a, 3));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(boardX - 0.38, RIM_HEIGHT, 0);
  g.add(rim);
  g.scale.x = side;
  return g;
}

/** Jersey silhouette: tank top with armholes and a scooped neck, centred, about 1.1 x 1.5 m. */
function jerseyGeometry(): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.75);
  s.lineTo(0.5, -0.75);
  s.lineTo(0.5, 0.05);
  s.quadraticCurveTo(0.34, 0.2, 0.4, 0.75);
  s.lineTo(0.22, 0.75);
  s.quadraticCurveTo(0.15, 0.3, 0, 0.3);
  s.quadraticCurveTo(-0.15, 0.3, -0.22, 0.75);
  s.lineTo(-0.4, 0.75);
  s.quadraticCurveTo(-0.34, 0.2, -0.5, 0.05);
  s.closePath();
  return new THREE.ShapeGeometry(s, 8);
}

interface TunnelDef {
  room: RoomId;
  x: number;
  z: number;
  rotY: number;
  fieldOf: 'projects' | 'work' | 'research' | 'press';
}

// PRD Experience map: Press north, Walk of Fame west, Locker east, Film south.
const TUNNELS: readonly TunnelDef[] = [
  { room: 'press', x: 0, z: -WALL_Z, rotY: 0, fieldOf: 'press' },
  { room: 'projects', x: -WALL_X, z: -6, rotY: Math.PI / 2, fieldOf: 'projects' },
  { room: 'work', x: WALL_X, z: -6, rotY: -Math.PI / 2, fieldOf: 'work' },
  { room: 'research', x: 0, z: WALL_Z, rotY: Math.PI, fieldOf: 'research' },
];

/** Dark radial blobs under the ball and the hoop bases (shown only where shadow maps are off). */
function contactShadows(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  mat.colorNode = vec3(0, 0, 0) as never;
  mat.opacityNode = smoothstep(0.5, 0.05, length(uv().sub(0.5))).mul(0.7) as never;
  const spots: Array<[number, number, number]> = [[0, 0, 0.7], [COURT_LENGTH / 2 + 0.6, 0, 1.1], [-(COURT_LENGTH / 2 + 0.6), 0, 1.1]];
  for (const [x, z, r] of spots) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), mat);
    m.position.set(x, 0.012, z);
    g.add(m);
  }
  return g;
}

export function buildArena({ exhibits, palette, palettes }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  const reveal = createRevealUniforms();

  // Lit court floor on a dark arena floor.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(COURT_LENGTH, COURT_WIDTH), floorMaterial(reveal));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const surround = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2, WALL_Z * 2), std(0x15171d, 0.9));
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.01;
  surround.receiveShadow = true;
  group.add(floor, surround, courtLines(), hoop(1), hoop(-1));

  // Arena walls.
  const wall = std(0x0e1015, 0.95);
  const wallH = 12;
  for (const [w, x, z, ry] of [
    [WALL_X * 2, 0, -WALL_Z, 0],
    [WALL_X * 2, 0, WALL_Z, Math.PI],
    [WALL_Z * 2, -WALL_X, 0, Math.PI / 2],
    [WALL_Z * 2, WALL_X, 0, -Math.PI / 2],
  ] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, wallH), wall);
    m.position.set(x, wallH / 2, z);
    m.rotation.y = ry;
    group.add(m);
  }

  // Tunnels: a dark mouth and an emissive sign block in the room's field colour.
  const mouth = std(0x000000, 1);
  for (const t of TUNNELS) {
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z);
    g.rotation.y = t.rotY;
    box(mouth, 4, 3.2, 0.3, 0, 1.6, 0.05, g);
    const sign = box(glow(palettes[t.fieldOf].field, 2.5), 3.2, 0.7, 0.2, 0, 3.9, 0.15, g);
    tagReveal(sign, { kind: 'light', light: signLight(t.fieldOf) }, reveal);
    setPick(sign, { kind: 'room', room: t.room });
    pickables.push(sign);
    group.add(g);
  }

  // Rafters and education jerseys.
  const rafters = new THREE.Group();
  group.add(rafters);
  const beam = std(0x15181e, 0.85);
  box(beam, COURT_LENGTH - 4, 0.3, 0.3, 0, 10.1, -4.5, rafters);
  box(beam, COURT_LENGTH - 4, 0.3, 0.3, 0, 10.1, -6.1, rafters);
  const jGeo = jerseyGeometry();
  // Jerseys are far from the key pool: they carry their own pale glow so the rafters level lights them.
  const jMat = new THREE.MeshStandardNodeMaterial({ color: palettes.education.field, roughness: 0.7, side: THREE.DoubleSide, emissive: palettes.education.field, emissiveIntensity: 0.55 });
  const trimMat = new THREE.MeshStandardNodeMaterial({ color: palettes.education.accent, roughness: 0.6, side: THREE.DoubleSide, emissive: palettes.education.accent, emissiveIntensity: 0.4 });
  for (const s of jerseySlots(exhibits)) {
    const trim = new THREE.Mesh(jGeo, trimMat);
    trim.scale.setScalar(1.09);
    trim.position.set(s.x, s.y, s.z - 0.02);
    const body = new THREE.Mesh(jGeo, jMat);
    body.position.set(s.x, s.y, s.z);
    for (const m of [trim, body]) {
      m.rotation.y = s.rotY;
      setPick(m, { kind: 'jersey', id: s.id });
      pickables.push(m);
      rafters.add(m);
    }
  }
  tagReveal(rafters, { kind: 'light', light: 'rafters' }, reveal);

  // Centre-court ball, with an invisible larger hit proxy so it is easy to tap.
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), std(0xd9631c, 0.6));
  ball.position.set(0, 0.12, 0);
  ball.castShadow = true;
  const proxy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6));
  proxy.visible = false;
  proxy.userData.pickProxy = true;
  proxy.position.set(0, 0.3, 0);
  for (const m of [ball, proxy]) setPick(m, { kind: 'room', room: 'personal' });
  group.add(ball, proxy);
  pickables.push(ball, proxy);

  // Jumbotron block: no text, no pick.
  const jumbo = new THREE.Group();
  jumbo.position.set(0, 6, -7.5); // behind the rafter jerseys, above the north tunnel sign
  // A solid, slightly lit body with a faint blue edge glow, so beams passing it never erase it.
  const jumboBody = new THREE.MeshStandardNodeMaterial({ color: 0x3a4351, roughness: 0.6, emissive: 0x0b1424, emissiveIntensity: 1 });
  // Self-lit block: it must not cast a rectangular shadow onto the court floor.
  for (const m of [box(jumboBody, 5, 2.4, 2.4, 0, 0, 0, jumbo), box(glow(palettes.court.field, 1.4), 5.02, 1.5, 2.42, 0, 0, 0, jumbo)]) m.castShadow = false;
  group.add(jumbo);
  tagReveal(jumbo, { kind: 'light', light: 'jumbotron' }, reveal);

  const K = COURT_LOOK;
  const { group: lights, key } = placeLights(palette, {
    keyAt: [...K.key.at],
    keyTo: [...K.key.to],
    keyIntensity: K.key.intensity,
    angle: K.key.angle,
    penumbra: K.key.penumbra,
    rimAt: [...K.rim.at],
    rimIntensity: K.rim.intensity,
    ambient: K.ambient,
  });
  group.add(lights);
  const effects = buildEffects(reveal);
  group.add(effects.group);
  // Low tier has no shadow maps: soft blobs ground the ball and the hoop bases instead.
  const blobs = contactShadows();
  group.add(blobs);
  // Everything not claimed above belongs to a house section by where it sits on the court.
  tagReveal(group, { kind: 'house' }, reveal);
  const onTier = (tier: QualityTier): void => {
    effects.setTier(tier);
    blobs.visible = TIER_SETTINGS[tier].shadowMapSize === 0;
  };
  return { group, pickables, shadowLights: [key], reveal, onTier };
}
