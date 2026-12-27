// The court hub: floor, lines, hoops, tunnels with sign blocks, rafter jerseys, ball, jumbotron block.
import * as THREE from 'three/webgpu';
import { abs, float, fract, length, max, min, positionLocal, smoothstep, step, uniform, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { QualityTier, RoomId, WalkLight } from '../types';
import { TIER_SETTINGS } from './quality';
import { jerseySlots } from './layout';
import { signLight } from './reveal';
import { buildEffects, floorMaterial } from './lighting';
import { COURT_LOOK } from './look';
import { createRevealUniforms, tagReveal } from './revealNodes';
import { TUNNEL_FRONT, TUNNEL_STRIPS_FULL } from './walk';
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
  // Free-throw circles (r 1.8 on the free-throw line, the key's inner edge) and three-point lines (FIBA:
  // r 6.75 about the basket, 1.575 m from the end line, corner lines 0.9 m in from the sideline and 2.99 m
  // long), at both ends, as lines of the same width in this one mesh.
  const endX = COURT_LENGTH / 2;
  const basketX = endX - 1.575;
  const cornerZ = COURT_WIDTH / 2 - 0.9;
  const R3 = 6.75;
  const reach = Math.sqrt(R3 * R3 - cornerZ * cornerZ); // x distance from the basket to where the arc meets the corner lines
  const phi = Math.atan2(cornerZ, -reach); // arc spans phi..2 pi - phi, through the direction facing the court
  const extra: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    const ft = new THREE.RingGeometry(1.8 - LINE_W / 2, 1.8 + LINE_W / 2, 48).rotateX(-Math.PI / 2).translate(endX - 0.2 - 5.8, LINE_Y, 0);
    const arc = new THREE.RingGeometry(R3 - LINE_W / 2, R3 + LINE_W / 2, 64, 1, -(2 * Math.PI - phi), 2 * Math.PI - 2 * phi)
      .rotateX(-Math.PI / 2)
      .translate(basketX, LINE_Y, 0);
    const corners = [-1, 1].map((cz) => plane(2.99 - 0.2, LINE_W, endX - 0.2 - (2.99 - 0.2) / 2, cz * cornerZ));
    for (const g of [ft, arc, ...corners]) {
      if (side < 0) g.rotateY(Math.PI);
      extra.push(g);
    }
  }
  // mergeGeometries needs matching index state and attributes.
  const merged = mergeGeometries([...parts, ring, ...extra].map((g) => g.toNonIndexed()));
  parts.forEach((g) => g.dispose());
  ring.dispose();
  extra.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, std(0xf2f4f8, 0.6));
  mesh.receiveShadow = true;
  return mesh;
}

/** One box as geometry (rotated about z by `rz`, then moved), for merging. */
function bx(w: number, h: number, d: number, x: number, y: number, z: number, rz = 0): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z);
}

/** Pole, arm, brace, base pad, board frame and bracket as one dark mesh; the board, painted square, rim and net on top. Matches the door hoop (src/shot/arc.ts DOOR). */
function hoop(side: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const baseline = COURT_LENGTH / 2 + 0.6;
  const boardX = COURT_LENGTH / 2 - 1.2;
  const bY = RIM_HEIGHT + 0.3;
  const faceX = boardX - 0.04;
  const rimX = boardX - 0.38;
  const brace = Math.atan2(3.3 - 2.2, boardX + 0.4 - baseline);
  const parts = [
    bx(0.2, 3.6, 0.2, baseline, 1.8, 0),
    bx(baseline - boardX, 0.12, 0.12, (baseline + boardX) / 2, 3.4, 0),
    bx(Math.hypot(baseline - boardX - 0.4, 1.1), 0.07, 0.09, (baseline + boardX + 0.4) / 2, 2.75, 0, brace),
    bx(0.5, 1.2, 0.8, baseline, 0.6, 0),
    bx(0.1, 0.06, 1.86, boardX, bY - 0.54, 0),
    bx(0.1, 0.06, 1.86, boardX, bY + 0.54, 0),
    bx(0.1, 1.14, 0.06, boardX, bY, -0.93),
    bx(0.1, 1.14, 0.06, boardX, bY, 0.93),
    bx(0.3, 0.05, 0.05, rimX + 0.23, RIM_HEIGHT - 0.02, 0),
  ];
  const metal = new THREE.Mesh(mergeGeometries(parts), std(0x3a3f48, 0.4, 0.7));
  metal.castShadow = metal.receiveShadow = true;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 1.8), new THREE.MeshStandardNodeMaterial({ color: 0xdfe6ee, roughness: 0.3, transparent: true, opacity: 0.8 }));
  board.position.set(boardX, bY, 0);
  // Painted inner square, 0.59 x 0.45 above the rim, as in the door.
  const sq = (w: number, h: number, z: number, y: number): THREE.BufferGeometry => bx(0.01, h, w, faceX, y, z);
  const yc = RIM_HEIGHT + 0.375;
  const square = new THREE.Mesh(
    mergeGeometries([sq(0.59, 0.03, 0, yc - 0.225), sq(0.59, 0.03, 0, yc + 0.225), sq(0.03, 0.45, -0.295, yc), sq(0.03, 0.45, 0.295, yc)]),
    glow(0xf2f4f8, 1.2),
  );
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 10, 24), glow(0xff7a1a, 3));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(rimX, RIM_HEIGHT, 0);
  // Net: an open tapered tube drawn as white diamond strings, 0.42 deep like the door's.
  const netMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const k = uv().mul(vec2(12, 3));
  const strings = min(abs(fract(k.x.add(k.y)).sub(0.5)), abs(fract(k.x.sub(k.y)).sub(0.5)));
  netMat.colorNode = vec3(0.9, 0.92, 0.95) as never;
  netMat.opacityNode = float(1).sub(smoothstep(0.02, 0.09, strings)).mul(0.85) as never;
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.13, 0.42, 12, 3, true), netMat);
  net.position.set(rimX, RIM_HEIGHT - 0.21, 0);
  g.add(metal, board, square, rim, net);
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
  g.name = 'contact-shadows';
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
  // The walk-in's 'tunnel' level (M4): strips light from the mouth inward, the far-end glow returns above
  // TUNNEL_STRIPS_FULL. 1 leaves every output exactly as before. One uniform for all four corridors.
  const tunnel = uniform(1);
  const stripFront = tunnel.div(TUNNEL_STRIPS_FULL).clamp(0, 1);
  const glowGate = smoothstep(TUNNEL_STRIPS_FULL, 1, tunnel);

  // Lit court floor on a dark arena floor.
  const floorMat = floorMaterial(reveal);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(COURT_LENGTH, COURT_WIDTH), floorMat);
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
  // Each wall has one opening (4 x 3.2 at the floor) where its tunnel's corridor begins; `at` is its centre along the wall.
  for (const [w, x, z, ry, at] of [
    [WALL_X * 2, 0, -WALL_Z, 0, 0],
    [WALL_X * 2, 0, WALL_Z, Math.PI, 0],
    [WALL_Z * 2, -WALL_X, 0, Math.PI / 2, 6],
    [WALL_Z * 2, WALL_X, 0, -Math.PI / 2, -6],
  ] as const) {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, -wallH / 2);
    for (const [px, py] of [[at - 2, 0], [at - 2, 3.2], [at + 2, 3.2], [at + 2, 0], [w / 2, 0], [w / 2, wallH], [-w / 2, wallH]] as const) sh.lineTo(px, py - wallH / 2);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), wall);
    m.position.set(x, wallH / 2, z);
    m.rotation.y = ry;
    group.add(m);
  }

  // Tunnels: a real corridor behind the wall (floor, walls, ceiling, rib frames, light strips), a portal
  // frame, a floor spill and a walkway of court planks to the mouth. Geometry is shared by all four; the
  // materials differ only by room colour and sign level. No lights, no lettering.
  const frameMat = std(0x14171d, 0.6, 0.3);
  const DEPTH = 8;
  const ribs: THREE.BufferGeometry[] = [];
  for (const z of [-1.6, -3.6, -5.6, -7.6]) ribs.push(bx(4, 0.14, 0.14, 0, 3.13, z), bx(0.14, 3.2, 0.14, -1.93, 1.6, z), bx(0.14, 3.2, 0.14, 1.93, 1.6, z));
  const frame = mergeGeometries([bx(0.4, 3.55, 0.8, -2.2, 1.775, 0.4), bx(0.4, 3.55, 0.8, 2.2, 1.775, 0.4), bx(4.8, 0.4, 0.8, 0, 3.4, 0.4), ...ribs]);
  const trim = mergeGeometries([
    bx(0.05, 3.2, 0.1, -1.98, 1.6, 0.8), bx(0.05, 3.2, 0.1, 1.98, 1.6, 0.8), bx(3.9, 0.05, 0.1, 0, 3.18, 0.8),
    bx(0.08, 0.06, DEPTH - 0.4, -1.2, 3.15, -DEPTH / 2), bx(0.08, 0.06, DEPTH - 0.4, 1.2, 3.15, -DEPTH / 2),
    bx(0.08, 0.05, DEPTH - 0.4, -1.9, 0.03, -DEPTH / 2), bx(0.08, 0.05, DEPTH - 0.4, 1.9, 0.03, -DEPTH / 2),
  ]);
  const shell = new THREE.BoxGeometry(4, 3.2, DEPTH).translate(0, 1.6, -DEPTH / 2);
  const walkway = new THREE.PlaneGeometry(4.8, 2.6).rotateX(-Math.PI / 2).translate(0, 0.003, 1.3);
  const SPILL = { w: 6, d: 6.5 };
  const spillGeo = new THREE.PlaneGeometry(SPILL.w, SPILL.d).rotateX(-Math.PI / 2).translate(0, 0.02, SPILL.d / 2);
  for (const t of TUNNELS) {
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z);
    g.rotation.y = t.rotY;
    const c = new THREE.Color(palettes[t.fieldOf].field);
    const col3 = vec3(c.r, c.g, c.b);
    g.add(new THREE.Mesh(frame, frameMat), new THREE.Mesh(walkway, floorMat));
    const lit = new THREE.Group();
    // Corridor shell, seen from inside: dark at the mouth, the room's colour glowing from the far end and along the floor.
    const shellMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
    const far = positionLocal.z.negate().div(DEPTH).clamp(0, 1);
    // The walk-in's deep red walls: they light from the mouth inward with the tunnel level and give way to the
    // far-end glow above TUNNEL_STRIPS_FULL. The term is exactly 0 at level 1, so the standing court is unchanged.
    // Depth: brightest beside the light strips (ceiling x +-1.2, floor x +-1.9), darker toward the far end.
    const nearStrip = max(
      float(1).sub(smoothstep(0, 1.5, length(vec2(abs(positionLocal.x).sub(1.2), positionLocal.y.sub(3.15))))),
      float(1).sub(smoothstep(0, 1.3, length(vec2(abs(positionLocal.x).sub(1.9), positionLocal.y.sub(0.03))))),
    );
    const wallRed = stripFront.mul(1 + TUNNEL_FRONT).sub(far).div(TUNNEL_FRONT).clamp(0, 1).mul(float(1).sub(glowGate)).mul(nearStrip.mul(0.8).add(0.2)).mul(float(1).sub(far.mul(0.7)));
    shellMat.colorNode = col3.mul(smoothstep(0.4, 1, far).mul(0.7).add(smoothstep(0.7, 0, positionLocal.y).mul(far).mul(0.3)).mul(glowGate).add(0.012).add(wallRed.mul(0.75))) as never;
    const spillMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    spillMat.fog = false;
    const dist = positionLocal.z.div(SPILL.d);
    const across = float(1).sub(smoothstep(0.25, 1, abs(positionLocal.x).div(float(2.1).add(positionLocal.z.mul(0.35)))));
    spillMat.colorNode = col3 as never;
    spillMat.opacityNode = float(1).sub(dist).clamp(0, 1).pow(1.7).mul(across).mul(0.55) as never;
    const trimMesh = new THREE.Mesh(trim, glow(palettes[t.fieldOf].field, 2.2));
    lit.add(new THREE.Mesh(shell, shellMat), new THREE.Mesh(spillGeo, spillMat), trimMesh);
    g.add(lit);
    // Corridor strips (z < 0) follow the tunnel level from the mouth inward; the portal trim (z > 0) does not.
    const depthFar = positionLocal.z.negate().div(DEPTH).clamp(0, 1);
    const strips = max(stripFront.mul(1 + TUNNEL_FRONT).sub(depthFar).div(TUNNEL_FRONT).clamp(0, 1), step(0, positionLocal.z));
    tagReveal(trimMesh, { kind: 'light', light: signLight(t.fieldOf) }, reveal, strips as never);
    const sign = box(glow(palettes[t.fieldOf].field, 2.5), 3.2, 0.7, 0.2, 0, 3.9, 0.15, g);
    tagReveal(lit, { kind: 'light', light: signLight(t.fieldOf) }, reveal);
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
  const jumboBody = new THREE.MeshStandardNodeMaterial({ color: 0x5b6678, roughness: 0.55, emissive: 0x111c30, emissiveIntensity: 1 });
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
  const setWalkLevel = (light: WalkLight, level: number): void => {
    if (light === 'tunnel') tunnel.value = level;
  };
  return { group, pickables, shadowLights: [key], reveal, onTier, setWalkLevel };
}
