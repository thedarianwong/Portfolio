// The round court (M5-C): an oval bowl of two tiers of seats round a floor turned a quarter, four tunnels cut in at about 26 and 149
// degrees from the long axis, a truss ring, jerseys over the front hoop, a jumbotron and the ball at the top of the key. All numbers
// are in courtLayout.ts. Coded shapes stand in first; the Blender models (public/assets/court/) replace them while the court is covered.
import * as THREE from 'three/webgpu';
import { abs, attribute, clamp, dot, float, fract, length, max, min, normalWorld, output, positionLocal, positionWorld, smoothstep, step, texture as tslTexture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from './merge';
import type { QualityTier, RetireLevel, RoomId, WalkLight } from '../types';
import { TIER_SETTINGS } from './quality';
import { bodyShape, jerseyShape } from './jerseyShape';
import { createShootLink } from './shootLink';
import { JERSEY_SCALE, JERSEY_SIZE, liftPose, retireSlots, swayOf, type Hang, type RetireDress } from './retireLayout';
import { signLight } from './reveal';
import { buildEffects, floorMaterial, retirePool } from './lighting';
import { COURT_LOOK } from './look';
import { SITE_NAME } from './names';
import { createRevealUniforms, shootKeyOf, tagReveal } from './revealNodes';
import { TUNNEL_FRONT, TUNNEL_STRIPS_FULL } from './walk';
import { alongAtWall, bowlGeometry, bowlMaterial, crowdPaint } from './courtBowl';
import {
  BALL_AT, BEAM_Y, CUT, OVAL_LONGER, rowIsCut, rowR, rowTread, FLOOR, HOOP, JERSEY_ROWS, JUMBO, LOWER, FACE, SIGN, CORRIDOR_END, PORTAL, RIM_HEIGHT as RIM, TUNNELS, UPPER, WALKWAY,
  headingVec, SIDE, tunnelRotY, walkwayLength, type TunnelSpot,
} from './courtLayout';
import { DOORS } from '../data/doors';
import { FILM_LOOK } from './film';
import { paintJumbotron, paintLabels, paintLedBoard, paintScreens, type Atlas } from './courtPaint';
import type { ModelSlot } from './modelSwap';
import type { AudienceSet, createAudience } from './courtAudienceMesh';
import type { createBoards } from './courtBoards';
import { box, glow, placeLights, setPick, std, type BuildContext, type BuiltSet, type StagedBuild } from './rooms/common';
import { markReadable } from './readable';

/** What the court needs beyond a room: the words painted over the tunnels and on the jumbotron (both optional: plain boards without). */
export interface ArenaContext extends BuildContext {
  roomNames?: Readonly<Record<RoomId, string>>;
  hallOf?: string;
}

export const COURT_LENGTH = FLOOR.length;
export const COURT_WIDTH = FLOOR.width;
export const RIM_HEIGHT = RIM;
const LINE_Y = 0.006;
/** The jumbotron model's origin is its body's centre less this: its body (screens, ring, speakers) spans -1.55 to 1.45 about it. */
const JUMBO_MODEL_DY = -0.2;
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
  const metal = new THREE.Mesh(mergeGeometries(parts), std(0x4f769a, 0.4, 0.7));
  metal.castShadow = metal.receiveShadow = true;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 1.8), new THREE.MeshStandardNodeMaterial({ color: 0xeef8fc, roughness: 0.3, transparent: true, opacity: 0.8 }));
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

/** Scale that brings a colour's brightness down to that of the red room's (a bright colour is dimmed, a dark one left alone). */
export function washScale(c: THREE.Color): number {
  const luma = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return Math.min(1, 0.3 / Math.max(luma, 1e-4));
}

type N = ReturnType<typeof float>;
/** From the mouth to the corridor's end; the face stands CUT.face behind the mouth, so the corridor proper starts at FACE_BACK. */
const DEPTH = CORRIDOR_END;
const FACE_BACK = CUT.face + FACE.thick;
const CORR_LEN = CORRIDOR_END - FACE_BACK;
const SPILL = { w: 9, d: 7.5 };
const HALO = { r: 6, at: 2 };

/** Bakes a tunnel's local pieces into world space: each vertex keeps its local position (`aLocal`) and its room's number (`aRoom`). */
function baked(parts: THREE.BufferGeometry[], t: TunnelSpot, k: number): THREE.BufferGeometry[] {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(t.x, 0, t.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), tunnelRotY(t)), new THREE.Vector3(1, 1, 1));
  return parts.map((p) => {
    const g = p.clone();
    const pos = g.getAttribute('position');
    g.setAttribute('aLocal', new THREE.Float32BufferAttribute(Float32Array.from(pos.array), 3));
    g.setAttribute('aRoom', new THREE.Float32BufferAttribute(new Float32Array(pos.count).fill(k), 1));
    return g.applyMatrix4(m);
  });
}

/** How dark a contact shadow is: strong on low (no shadow maps), a light touch where the key's shadows exist. */
const contactStrength = (tier: QualityTier): number => (TIER_SETTINGS[tier].shadowMapSize === 0 ? 0.7 : 0.35);

/**
 * Soft dark blobs that sit things on the floor: under the ball and the hoop bases (round) and under the benches and tables (soft boxes).
 * Two draws (the audience's chairs bring their own); `strength` is the shared darkness.
 */
function contactShadows(strength: ReturnType<typeof uniform>): { round: THREE.Mesh; ball: THREE.Mesh } {
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  mat.colorNode = vec3(0, 0, 0) as never;
  // A circle (exponent 2) for the round ones, a rounded box (exponent 4) for the furniture: one attribute tells them apart.
  const n = attribute('aShape', 'float') as unknown as N;
  const c = uv().sub(0.5).abs().mul(2);
  const d = c.x.pow(n).add(c.y.pow(n)).pow(float(1).div(n));
  mat.opacityNode = smoothstep(1, 0.15, d).mul(strength as never) as never;
  const quad = (x: number, z: number, w: number, dz: number, shape: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(w, dz).rotateX(-Math.PI / 2).translate(x, 0.012, z);
    g.setAttribute('aShape', new THREE.Float32BufferAttribute(new Array(4).fill(shape), 1));
    return g;
  };
  const parts = [quad(0, HOOP.baseline, 2.2, 2.2, 2), quad(0, -HOOP.baseline, 2.2, 2.2, 2), quad(9.0, 7.6, 2.4, 7.6, 4), quad(9.0, -7.6, 2.4, 7.6, 4), quad(9.4, 0, 2.4, 4.4, 4), quad(-9.4, 0, 2.4, 4.4, 4)];
  const round = new THREE.Mesh(mergeGeometries(parts), mat);
  round.frustumCulled = false;
  round.name = 'contact-shadows';
  // The ball's own blob is a mesh of its own: it goes with the ball while Shoot Around plays one.
  const ball = new THREE.Mesh(quad(0, BALL_AT.z, 1.4, 1.4, 2), mat);
  ball.frustumCulled = false;
  ball.name = 'contact-shadow-ball';
  return { round, ball };
}

/** A quad facing `normal`-ward with u running along `right`: the jumbotron's faces, with their atlas cell's uv. */
function faceQuad(c: THREE.Vector3, right: THREE.Vector3, hw: number, hh: number, cell: readonly [number, number, number, number]): THREE.BufferGeometry {
  const up = new THREE.Vector3(0, 1, 0);
  const p = [
    c.clone().addScaledVector(right, -hw).addScaledVector(up, -hh),
    c.clone().addScaledVector(right, hw).addScaledVector(up, -hh),
    c.clone().addScaledVector(right, hw).addScaledVector(up, hh),
    c.clone().addScaledVector(right, -hw).addScaledVector(up, hh),
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((v) => [v.x, v.y, v.z]), 3));
  const [u0, v0, u1, v1] = cell;
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** The whole court at once (tests, tools). The hall builds it in stages instead, so no one task runs long on a slow phone. */
export function buildArena(ctx: ArenaContext): BuiltSet {
  const steps = buildArenaStaged(ctx);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** The court, built in slices: a `yield` between the heavy parts lets the page breathe (the hall waits a frame at each). */
export function* buildArenaStaged({ exhibits, palette, palettes, roomNames, hallOf, tier }: ArenaContext): StagedBuild {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  const reveal = createRevealUniforms();
  // The walk-in's 'tunnel' level (M4): strips light from the mouth inward, the far-end glow returns above
  // TUNNEL_STRIPS_FULL. 1 leaves every output exactly as before. One uniform for all four corridors.
  const tunnel = uniform(1);
  const stripFront = tunnel.div(TUNNEL_STRIPS_FULL).clamp(0, 1);
  const glowGate = smoothstep(TUNNEL_STRIPS_FULL, 1, tunnel);

  // Lit court floor on a dark arena floor that runs out to the bowl's front wall.
  const floorMat = floorMaterial(reveal, COURT_LOOK.tiers[tier ?? 'high'].clusters);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.width, FLOOR.length), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const surround = new THREE.Mesh(new THREE.CircleGeometry(1, 96).scale(LOWER.r0 + 0.01, LOWER.r0 + 0.01 + OVAL_LONGER, 1), std(0x17344e, 0.9));
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.01;
  surround.receiveShadow = true;
  // Lines and hoops are built along x, then the whole set is turned a quarter: the hoops end up at z = +-12.42.
  const turned = new THREE.Group();
  turned.rotation.y = Math.PI / 2;
  const codedHoops = [hoop(1), hoop(-1)];
  turned.add(courtLines(), ...codedHoops);
  group.add(floor, surround, turned);

  // The bowl: both tiers, concourse and fascia, with the crowd painted on its seats.
  const washes = TUNNELS.map((t) => {
    const c = new THREE.Color(DOORS[t.room].light);
    const w = washScale(c);
    // The light comes out of the opening, at the face.
    const d = headingVec(t.heading);
    return { x: t.x + d.x * CUT.face, z: t.z + d.z * CUT.face, rgb: [c.r * w, c.g * w, c.b * w] as const, level: reveal[signLight(t.room)] };
  });
  yield;
  const bowlMesh = new THREE.Mesh(bowlGeometry(), bowlMaterial(reveal, washes));
  group.add(bowlMesh);
  // A faint ceiling: the dark above the upper bowl catches a little of the house light, so the top of the room is a roof and not a hole.
  const outerR = UPPER.r0 + UPPER.rows * UPPER.depth;
  const roofMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, depthWrite: false });
  roofMat.fog = false;
  const roofR = length(vec2(positionWorld.x.div(outerR), positionWorld.z.div(outerR + OVAL_LONGER)));
  roofMat.colorNode = vec3(0.2, 0.38, 0.62).mul(smoothstep(0.3, 0.95, roofR).mul(0.07).add(0.012)) as never;
  const roof = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(Math.PI / 2).scale(outerR, 1, outerR + OVAL_LONGER).translate(0, UPPER.y0 + UPPER.rows * UPPER.rise + 3.9, 0), roofMat);
  roof.frustumCulled = false;
  group.add(roof);

  // Tunnels. Every corridor, frame, light strip and panel of the four is baked into one mesh per material, so
  // the whole set costs a handful of draws; a vertex knows its room (aRoom) and its place in its corridor (aLocal).
  yield;
  const roomIdx = attribute('aRoom', 'float') as unknown as N;
  const local = attribute('aLocal', 'vec3');
  const share = (k: number): N => clamp(float(1).sub(abs(roomIdx.sub(k))), 0, 1) as unknown as N;
  const fieldOf = (t: TunnelSpot): THREE.Color => new THREE.Color(DOORS[t.room].light);
  type V3N = ReturnType<typeof vec3>;
  let signLevel = float(0) as unknown as N;
  let roomColour = vec3(0, 0, 0) as unknown as V3N;
  // The floor pools and wall washes use the room's colour at an even brightness: a white room (press) would otherwise glare beside the red, violet and pink.
  let washColour = vec3(0, 0, 0) as unknown as V3N;
  TUNNELS.forEach((t, k) => {
    const c = fieldOf(t);
    signLevel = signLevel.add(share(k).mul(reveal[signLight(t.room)])) as unknown as N;
    roomColour = roomColour.add(vec3(c.r, c.g, c.b).mul(share(k))) as unknown as V3N;
    const w = washScale(c);
    washColour = washColour.add(vec3(c.r * w, c.g * w, c.b * w).mul(share(k))) as unknown as V3N;
  });
  /** The part is its room's sign: black at that room's level 0, untouched at 1 (times `extra`). */
  const bySign = <M extends THREE.Material>(m: M, extra?: N): M => {
    m.userData.revealPart = { kind: 'own' };
    const k = extra ? signLevel.mul(extra) : signLevel;
    (m as unknown as { outputNode: unknown }).outputNode = vec4(output.rgb.mul(k), output.a);
    return m;
  };

  // The coded cut (the fallback without models): a face wall across the cut with the 4 x 3.2 opening and the sign's place on it, the
  // corridor behind it with its ribs, strips and light, and the cut's stepped side walls below. Same opening and sign as the model.
  const ribs: THREE.BufferGeometry[] = [];
  for (const z of [-5.5, -7.1, -8.7]) ribs.push(bx(4, 0.14, 0.14, 0, 3.13, z), bx(0.14, 3.2, 0.14, -1.93, 1.6, z), bx(0.14, 3.2, 0.14, 1.93, 1.6, z));
  const jambW = CUT.halfW + CUT.wall - PORTAL.openW / 2;
  const zFace = -CUT.face - FACE.thick / 2;
  const frame = mergeGeometries([
    bx(jambW, FACE.h, FACE.thick, -(PORTAL.openW / 2 + jambW / 2), FACE.h / 2, zFace),
    bx(jambW, FACE.h, FACE.thick, PORTAL.openW / 2 + jambW / 2, FACE.h / 2, zFace),
    bx(PORTAL.openW, FACE.h - PORTAL.openH, FACE.thick, 0, (PORTAL.openH + FACE.h) / 2, zFace),
    ...ribs,
  ]);
  const trim = mergeGeometries([
    bx(0.05, PORTAL.openH, 0.1, -PORTAL.openW / 2 + 0.02, PORTAL.openH / 2, zFace), bx(0.05, PORTAL.openH, 0.1, PORTAL.openW / 2 - 0.02, PORTAL.openH / 2, zFace),
    bx(PORTAL.openW - 0.1, 0.05, 0.1, 0, PORTAL.openH - 0.02, zFace),
    bx(0.08, 0.06, CORR_LEN - 0.4, -1.2, 3.15, -(FACE_BACK + CORR_LEN / 2)), bx(0.08, 0.06, CORR_LEN - 0.4, 1.2, 3.15, -(FACE_BACK + CORR_LEN / 2)),
    bx(0.08, 0.05, CORR_LEN - 0.4, -1.9, 0.03, -(FACE_BACK + CORR_LEN / 2)), bx(0.08, 0.05, CORR_LEN - 0.4, 1.9, 0.03, -(FACE_BACK + CORR_LEN / 2)),
  ]);
  const shell = new THREE.BoxGeometry(PORTAL.openW, PORTAL.openH, CORR_LEN).translate(0, PORTAL.openH / 2, -(FACE_BACK + CORR_LEN / 2));
  const spillGeo = new THREE.PlaneGeometry(SPILL.w, SPILL.d).rotateX(-Math.PI / 2).translate(0, 0.02, SPILL.d / 2 - CUT.face);
  // A round pool of the room's light on the floor in front of the face, so the light reaches out from inside the cut.
  const haloGeo = new THREE.CircleGeometry(HALO.r, 32).rotateX(-Math.PI / 2).translate(0, 0.024, HALO.at - CUT.face);
  const trimParts: THREE.BufferGeometry[] = [];
  const kinds: Record<'frame' | 'walkway' | 'shell' | 'spill' | 'halo' | 'trim', THREE.BufferGeometry[]> = { frame: [], walkway: [], shell: [], spill: [], halo: [], trim: [] };
  // The gap's finished sides: a wall on each side that steps up with the cut rows, meeting the seats where the oval crosses
  // it, plus a floor for the strip beside the walkway. A thin strip of the room's colour runs along each wall.
  const wallParts: THREE.BufferGeometry[] = [];
  TUNNELS.forEach((t, k) => {
    const flat: number[] = [];
    const idx: number[] = [];
    const quad = (x: number, y0: number, y1: number, z0: number, z1: number): void => {
      const b = flat.length / 3;
      flat.push(x, y0, z0, x, y0, z1, x, y1, z1, x, y1, z0);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    for (const side of [-1, 1] as const) {
      let first = 0;
      for (let i = 0; i < LOWER.rows && rowIsCut(LOWER, i); i++) {
        const a0 = alongAtWall(t, side, rowR(LOWER, i));
        const a1 = Math.min(alongAtWall(t, side, rowR(LOWER, i) + LOWER.depth), CUT.face);
        if (i === 0) first = a0;
        if (a0 < CUT.face && a1 > a0) quad(side * CUT.halfW, 0, rowTread(LOWER, i), -a0, -a1);
      }
      // Local z is minus `along`; the strip runs from the first row's front to the face, a little in from the wall.
      trimParts.push(...baked([bx(0.05, 0.08, CUT.face - first, side * (CUT.halfW - 0.04), 0.9, -(first + CUT.face) / 2)], t, k));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const strip = (p: THREE.BufferGeometry): THREE.BufferGeometry => (p.deleteAttribute('aLocal'), p.deleteAttribute('aRoom'), p.deleteAttribute('uv'), p);
    wallParts.push(...baked([g], t, k).map(strip));
  });
  TUNNELS.forEach((t, k) => {
    const len = walkwayLength(t);
    // From the court end to the face: the cut's floor is the walkway's, in the floor's own material.
    const walkway = new THREE.PlaneGeometry(WALKWAY.w, len + CUT.face).rotateX(-Math.PI / 2).translate(0, -0.006, (len - CUT.face) / 2);
    kinds.frame.push(...baked([frame], t, k));
    kinds.walkway.push(...baked([walkway], t, k));
    kinds.shell.push(...baked([shell], t, k));
    kinds.spill.push(...baked([spillGeo], t, k));
    kinds.halo.push(...baked([haloGeo], t, k));
    kinds.trim.push(...baked([trim], t, k));
  });
  kinds.trim.push(...trimParts);
  const join = (parts: THREE.BufferGeometry[], keep: string[]): THREE.BufferGeometry => {
    // mergeGeometries wants the same attributes everywhere: keep only the ones named.
    for (const g of parts) for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return g;
  };
  yield;
  const frames = new THREE.Mesh(join(kinds.frame, ['position', 'normal', 'uv']), std(0x20465f, 0.6, 0.3));
  const walkways = new THREE.Mesh(join(kinds.walkway, ['position', 'normal', 'uv']), surround.material);
  walkways.receiveShadow = true;

  // Corridor shell, seen from inside: dark at the mouth, the room's colour glowing from the far end and along the floor.
  const shellMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  // The corridor's light by its tunnel-local position: the room's colour glowing from the far end, the walk-in's red walls from the mouth.
  const corridorLight = (at: ReturnType<typeof vec3>, tint: ReturnType<typeof vec3>): N => {
    const farK = at.z.negate().sub(FACE_BACK).div(CORR_LEN).clamp(0, 1);
    // The walk-in's deep red walls: they light from the mouth inward with the tunnel level and give way to the far-end glow above
    // TUNNEL_STRIPS_FULL. The term is exactly 0 at level 1, so the standing court is unchanged. Brightest beside the light strips.
    const nearStripK = max(
      float(1).sub(smoothstep(0, 1.5, length(vec2(abs(at.x).sub(1.2), at.y.sub(3.15))))),
      float(1).sub(smoothstep(0, 1.3, length(vec2(abs(at.x).sub(1.9), at.y.sub(0.03))))),
    );
    const red = stripFront.mul(1 + TUNNEL_FRONT).sub(farK).div(TUNNEL_FRONT).clamp(0, 1).mul(float(1).sub(glowGate)).mul(nearStripK.mul(0.8).add(0.2)).mul(float(1).sub(farK.mul(0.7)));
    return tint.mul(smoothstep(0.4, 1, farK).mul(0.7).add(smoothstep(0.7, 0, at.y).mul(farK).mul(0.3)).mul(glowGate).add(0.012).add(red.mul(0.75))) as unknown as N;
  };
  /** Corridor strips (z < 0) follow the tunnel level from the mouth inward; the portal trim (z > 0) does not. */
  const stripGate = (at: ReturnType<typeof vec3>): N => max(stripFront.mul(1 + TUNNEL_FRONT).sub(at.z.negate().div(DEPTH).clamp(0, 1)).div(TUNNEL_FRONT).clamp(0, 1), step(0, at.z)) as unknown as N;
  shellMat.colorNode = corridorLight(local as never, roomColour) as never;
  const shells = new THREE.Mesh(join(kinds.shell, ['position', 'aLocal', 'aRoom']), bySign(shellMat));
  const spillMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  spillMat.fog = false;
  const fromFace = local.z.add(CUT.face);
  const across = float(1).sub(smoothstep(0.25, 1, abs(local.x).div(float(2.1).add(fromFace.mul(0.35)))));
  spillMat.colorNode = washColour as never;
  spillMat.opacityNode = float(1).sub(fromFace.div(SPILL.d)).clamp(0, 1).pow(1.7).mul(across).mul(0.4) as never;
  const spills = new THREE.Mesh(join(kinds.spill, ['position', 'aLocal', 'aRoom']), bySign(spillMat));
  const haloMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  haloMat.fog = false;
  haloMat.colorNode = washColour as never;
  haloMat.opacityNode = float(1).sub(smoothstep(0, HALO.r, length(vec2(local.x, local.z.sub(HALO.at - CUT.face))))).pow(1.6).mul(0.18) as never;
  const halos = new THREE.Mesh(join(kinds.halo, ['position', 'aLocal', 'aRoom']), bySign(haloMat));
  halos.frustumCulled = false;
  group.add(halos);
  // Corridor strips (z < 0) follow the tunnel level from the mouth inward; the portal trim (z > 0) does not.
  const strips = stripGate(local as never);
  const trimMat = new THREE.MeshBasicNodeMaterial();
  trimMat.colorNode = roomColour.mul(2.2) as never;
  const trims = new THREE.Mesh(join(kinds.trim, ['position', 'aLocal', 'aRoom']), bySign(trimMat, strips as unknown as N));
  for (const m of [shells, spills, trims]) m.frustumCulled = false;
  const gapMat = std(0x50789c, 0.8);
  gapMat.side = THREE.DoubleSide;
  const gapWalls = new THREE.Mesh(join(wallParts, ['position', 'normal']), gapMat);
  gapWalls.receiveShadow = true;
  group.add(frames, walkways, gapWalls, shells, spills, trims);

  // Labels: the room's name on a plate above each mouth, one mesh each (its own pick), sharing one painted atlas.
  yield;
  const atlas: Atlas | null = roomNames
    ? paintLabels(TUNNELS.map((t) => ({ key: t.room, text: roomNames[t.room], ...DOORS[t.room] })))
    : null;
  const labelMeshes = new Map<string, THREE.Mesh>();
  for (const t of TUNNELS) {
    const g = new THREE.PlaneGeometry(SIGN.w, SIGN.h);
    const mat = new THREE.MeshBasicNodeMaterial();
    const cell = atlas?.rects[t.room];
    if (cell) {
      const [u0, v0, u1, v1] = cell;
      const uvs = g.getAttribute('uv');
      for (let i = 0; i < uvs.count; i++) uvs.setXY(i, u0 + uvs.getX(i) * (u1 - u0), v0 + uvs.getY(i) * (v1 - v0));
      mat.map = (atlas as Atlas).texture;
      // Shown as painted: this undoes the film's contrast (film.ts FILM_LOOK), so the plate looks like the button and the letters stay white.
      const painted = tslTexture((atlas as Atlas).texture).rgb;
      mat.colorNode = painted.mul(max(dot(painted, vec3(0.3, 0.55, 0.15)), 0.001).pow(1 / FILM_LOOK.contrast - 1)).mul(smoothstep(0.35, 0.8, painted.g).mul(0.75).add(0.47)) as never;
    } else mat.color.copy(fieldOf(t)).multiplyScalar(1.4);
    const label = markReadable(new THREE.Mesh(g, mat));
    const rot = tunnelRotY(t);
    const at = new THREE.Vector3(0, SIGN.y, -CUT.face + SIGN.proud - 0.01).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    label.position.set(t.x + at.x, at.y, t.z + at.z);
    labelMeshes.set(t.room, label);
    label.rotation.y = rot;
    setPick(label, { kind: 'room', room: t.room });
    tagReveal(label, { kind: 'light', light: signLight(t.room) }, reveal);
    group.add(label);
    pickables.push(label);
    // Mouth and frame take a tap too: invisible proxies of the same size (a proxy is never drawn, but is hit).
    const proxyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(PORTAL.openW, PORTAL.openH), proxyMat);
    // The whole cut takes a tap too: the box between its walls, from the mouth plane to the face.
    const post = new THREE.Mesh(new THREE.BoxGeometry(CUT.halfW * 2, FACE.h, CUT.face), proxyMat);
    const mAt = new THREE.Vector3(0, PORTAL.openH / 2, -CUT.face + 0.05).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    const pAt = new THREE.Vector3(0, FACE.h / 2, -CUT.face / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    mouth.position.set(t.x + mAt.x, mAt.y, t.z + mAt.z);
    post.position.set(t.x + pAt.x, pAt.y, t.z + pAt.z);
    for (const m of [mouth, post]) {
      m.rotation.y = rot;
      m.visible = false;
      m.userData.pickProxy = true;
      setPick(m, { kind: 'room', room: t.room });
      group.add(m);
      pickables.push(m);
    }
  }

  yield;
  // Rafters and education jerseys over the front hoop. One mesh per jersey (body and trim share a geometry).
  const rafters = new THREE.Group();
  group.add(rafters);
  const beamGeos = JERSEY_ROWS.map((z) => new THREE.BoxGeometry(17, 0.3, 0.3).translate(0, BEAM_Y, z));
  const beams = new THREE.Mesh(mergeGeometries(beamGeos), std(0x1b3c58, 0.85));
  beamGeos.forEach((g) => g.dispose());
  rafters.add(beams);
  // The Retirement's three jerseys at 2.2 x 3.0 m, each in its own colours and on its own level, hung from its bar (the group's origin is the
  // jersey's top edge, so a lift, a fold and a swing all work about the bar). The coded shape stays as the hit target and as the fallback.
  const retire = { left: uniform(1), right: uniform(1), middle: uniform(1), spot: uniform(0) };
  const hangs: Hang[] = [];
  const jerseyGeo = (hex: string, trimHex: string): THREE.BufferGeometry => {
    const paint = (g: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry => {
      const n = g.getAttribute('position').count;
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      return g;
    };
    // The same silhouette as the model, the trim colour all over it, and the body inside the one even band (jerseyShape.ts) on top.
    const outline = new THREE.ShapeGeometry(jerseyShape(), 12).translate(0, 0, -0.01);
    const body = new THREE.ShapeGeometry(bodyShape(), 12);
    return mergeGeometries([paint(outline, new THREE.Color(trimHex)), paint(body, new THREE.Color(hex))]);
  };
  const codedJerseys: THREE.Mesh[] = [];
  for (const slot of retireSlots(exhibits)) {
    const hang = new THREE.Group();
    hang.position.set(slot.x, slot.y + JERSEY_SIZE.h / 2, slot.z);
    // Self-lit (the jerseys are far from the key pool): own level, the spotlight on the middle one, and the rafters level after (tagReveal).
    const level = retire[slot.slot];
    const boost = slot.slot === 'middle' ? retire.spot : undefined;
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, vertexColors: true });
    mat.colorNode = (attribute('color', 'vec3') as unknown as N).mul(0.55).mul(boost ? level.mul(float(1).add(boost.mul(0.45))) : level) as never;
    const m = new THREE.Mesh(jerseyGeo(slot.jersey, slot.trim), mat);
    m.scale.setScalar(JERSEY_SCALE);
    m.position.y = -JERSEY_SIZE.h / 2;
    codedJerseys.push(m);
    setPick(m, { kind: 'jersey', id: slot.id });
    pickables.push(m);
    hang.add(m);
    rafters.add(hang);
    hangs.push({ slot, group: hang, coded: m, level, boost });
  }
  type Dressed = { setPose(i: number, bar: number, swing: number): void; setRise(rise: number): void; setSpot(level: number): void };
  let dressed: Dressed | null = null;
  let lastRise = 1;
  /** The other two's sway is off with reduced motion. */
  const still = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const pose = (i: number, bar: number, swing: number): void => {
    const h = hangs[i];
    if (!h) return;
    h.group.position.y = bar;
    h.group.rotation.z = swing;
    dressed?.setPose(i, bar, swing);
  };
  // A soft pool under SFU at the start, gone as it leaves the floor.
  const poolFor = (): void => {
    retirePool.value = Number(retire.spot.value) * (1 - Math.min(1, lastRise / 0.25));
  };
  const setRetireLevel = (l: RetireLevel, v: number): void => {
    if (l === 'retire:rise') {
      lastRise = v;
      const p = liftPose(v);
      pose(hangs.findIndex((x) => x.slot.slot === 'middle'), p.bar, p.swing);
      dressed?.setRise(v);
      poolFor();
      return;
    }
    const side = l.slice(7) as 'left' | 'right' | 'middle' | 'spot';
    retire[side].value = v;
    if (l === 'retire:spot') {
      dressed?.setSpot(v);
      poolFor();
    } else if (side !== 'middle') {
      hangs.forEach((h, i) => h.slot.slot === side && pose(i, h.slot.y + JERSEY_SIZE.h / 2, still() ? 0 : swayOf(v)));
    }
  };
  tagReveal(rafters, { kind: 'light', light: 'rafters' }, reveal);

  // The ball, at the top of the key, with an invisible larger hit proxy so it is easy to tap.
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), std(0xd9631c, 0.6));
  ball.position.set(BALL_AT.x, BALL_AT.y, BALL_AT.z);
  ball.castShadow = true;
  const proxy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6));
  proxy.visible = false;
  proxy.userData.pickProxy = true;
  proxy.position.set(BALL_AT.x, 0.3, BALL_AT.z);
  for (const m of [ball, proxy]) setPick(m, { kind: 'spot', id: 'ball' }); // BALL_SPOT in src/state/machine.ts
  group.add(ball, proxy);
  pickables.push(ball, proxy);

  // Shoot Around: the one ball moves (the model once it is in), and the room's code comes in when it is first asked for.
  let ballModel: THREE.Object3D | null = null;
  let courtBallAway = false;
  const shootKey = shootKeyOf(reveal);
  let shootGroup: THREE.Object3D | null = null;
  const shootLink = createShootLink({
    exhibits,
    tier: tier ?? 'medium',
    moveBall(at) {
      // Shoot Around draws its own ball while it plays; the court's is put away then, so there is never a second one.
      courtBallAway = !!at;
      // Put away by scale, not `visible`: the hall's warm-up sets every part visible again when it finishes.
      const rest = at ? 0 : 1;
      (ballModel ?? ball).scale.setScalar(rest);
      shadows.ball.scale.setScalar(rest);
      const to = at ?? BALL_AT;
      proxy.position.set(to.x, at ? to.y + 0.18 : 0.3, to.z);
    },
    attach(room) {
      shootGroup = room.group;
      group.add(room.group);
      room.onLive = (m, on) => {
        const at = pickables.indexOf(m);
        if (on && at < 0) pickables.push(m);
        else if (!on && at >= 0) pickables.splice(at, 1);
      };
    },
  });

  // Jumbotron: a solid body hung over the front hoop, with DARIAN WONG in lit letters on all four faces and a dark underside.
  yield;
  const jumbo = new THREE.Group();
  jumbo.position.set(JUMBO.x, JUMBO.y, JUMBO.z);
  const jumboBody = new THREE.MeshStandardNodeMaterial({ color: 0x6a92b2, roughness: 0.55, emissive: 0x143450, emissiveIntensity: 1 });
  const bodyMesh = box(jumboBody, JUMBO.w, JUMBO.h, JUMBO.d, 0, 0, 0, jumbo);
  bodyMesh.castShadow = false; // self-lit block: no rectangular shadow on the court
  const board = hallOf ? paintJumbotron(hallOf) : null;
  const e = 0.012;
  const hw = JUMBO.w / 2;
  const hd = JUMBO.d / 2;
  const hh = JUMBO.h / 2;
  const wide = board?.rects['wide'] ?? [0, 0, 1, 1];
  const tall = board?.rects['tall'] ?? [0, 0, 1, 1];
  const faces = mergeGeometries([
    faceQuad(new THREE.Vector3(0, 0, hd + e), new THREE.Vector3(1, 0, 0), hw, hh, wide),
    faceQuad(new THREE.Vector3(0, 0, -hd - e), new THREE.Vector3(-1, 0, 0), hw, hh, wide),
    faceQuad(new THREE.Vector3(hw + e, 0, 0), new THREE.Vector3(0, 0, -1), hd, hh, tall),
    faceQuad(new THREE.Vector3(-hw - e, 0, 0), new THREE.Vector3(0, 0, 1), hd, hh, tall),
  ]);
  const faceMat = new THREE.MeshBasicNodeMaterial();
  if (board) faceMat.map = board.texture;
  faceMat.color.copy(board ? new THREE.Color(1.5, 1.5, 1.5) : new THREE.Color(palettes.court.field).multiplyScalar(1.1));
  jumbo.add(new THREE.Mesh(faces, faceMat));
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
  yield;
  const effects = buildEffects(reveal);
  group.add(effects.group);
  // Low tier has no shadow maps: soft blobs ground the ball and the hoop bases instead.
  // The seats and instanced meshes come with the model chunk (the loader hands over `createAudience`).
  let audience: AudienceSet | null = null;
  let currentTier: QualityTier = tier ?? 'high';
  const audienceOf = (model: THREE.Object3D): AudienceSet => (audience ??= (model.userData.createAudience as typeof createAudience)(currentTier, reveal, contact));
  const contact = uniform(contactStrength(tier ?? 'high'));
  const shadows = contactShadows(contact);
  group.add(shadows.round, shadows.ball);
  // Everything not claimed above belongs to a house section by where it sits on the court.
  tagReveal(group, { kind: 'house' }, reveal);
  const onTier = (tier: QualityTier): void => {
    currentTier = tier;
    audience?.setTier(tier);
    effects.setTier(tier);
    contact.value = contactStrength(tier);
  };
  const setWalkLevel = (light: WalkLight, level: number): void => {
    if (light === 'tunnel') tunnel.value = level;
  };
  // Models that replace coded shapes while the court is covered. Picking, the contact blobs and the reveal stay as they are:
  // the model joins the house levels, and the coded ball stays (hidden) as the pick target.
  // The jumbotron's ring screen names the court stop faced: the room's name, or the hall's for the hoop.
  let ringWords: string = SITE_NAME;
  let screens: ReturnType<typeof paintScreens> = null;
  const setFaced = (id: string | null): void => {
    ringWords = id === null ? SITE_NAME : (roomNames?.[id as RoomId] ?? SITE_NAME);
    screens?.setRing(ringWords);
  };
  /** The tables' lit panels glow a dim cool white, not a lamp: they sit in a dark arena. The scorer's front is an LED board with the name. */
  const dimGlow = (model: THREE.Object3D, k: number, board: readonly string[] | null = null): void => {
    const panel = new THREE.MeshBasicNodeMaterial({ name: 'glow', fog: false });
    panel.colorNode = vec3(0.6 * k, 0.88 * k, 1 * k) as never;
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m.material as THREE.Material).name !== 'glow') return;
      if (board) {
        // Projected on the panel by its own box: x across (seen from the front, left is +x), y up.
        // The board is the part of the glow mesh on its front plane (the mesh has other small lit parts above it).
        const pos = m.geometry.getAttribute('position');
        let zMin = Infinity;
        let zMax = -Infinity;
        for (let i = 0; i < pos.count; i++) {
          zMin = Math.min(zMin, pos.getZ(i));
          zMax = Math.max(zMax, pos.getZ(i));
        }
        const bb = new THREE.Box3();
        for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < zMin + (zMax - zMin) * 0.06) bb.expandByPoint(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
        const size = bb.getSize(new THREE.Vector3());
        const tex = paintLedBoard(board, (size.x * m.scale.x) / Math.max(1e-3, size.y * m.scale.y));
        if (tex) {
          const led = new THREE.MeshBasicNodeMaterial({ name: 'glow', fog: false });
          const at = positionLocal as unknown as ReturnType<typeof vec3>;
          const puv = vec2(float(1).sub(at.x.sub(bb.min.x).div(size.x)), at.y.sub(bb.min.y).div(size.y));
          led.colorNode = tslTexture(tex, puv).rgb.mul(1.5) as never;
          m.material = led;
          markReadable(m);
          return;
        }
      }
      m.material = panel;
    });
  };
  /** A model's lit parts take the house level (and a little emissive, so far rows are not black). */
  const lit = (model: THREE.Object3D, tone = 0): void => {
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardNodeMaterial;
      if (mat.name === 'vc' && mat.emissiveNode == null && tone > 0) {
        // The light comes from above: up-facing parts keep the full glow, sides fall off, a little floor bounce low down.
        const up = normalWorld.y.clamp(0, 1);
        const bounce = float(1).sub(smoothstep(0, 0.6, positionWorld.y)).mul(0.25);
        mat.emissiveNode = attribute('color', 'vec4').xyz.mul(tone).mul(float(0.45).add(up.mul(0.55)).add(bounce)) as never;
      }
    });
    tagReveal(model, { kind: 'house' }, reveal);
  };
  const capMat = (at: ReturnType<typeof vec3>, tint: ReturnType<typeof vec3>): THREE.Material => {
    const m = new THREE.MeshBasicNodeMaterial({ fog: false });
    // A little dimmer than the walls' own glow, darker toward the roof, so the end reads as depth and not as a lit panel.
    // Depth, not a screen: dim toward the middle and the roof, brighter on the floor and the side walls where they meet the end (about half the old level).
    const sideNear = smoothstep(0.45, 1, abs(at.x).div(PORTAL.openW / 2));
    const floorNear = float(1).sub(smoothstep(0, 0.9, at.y));
    const edge = max(sideNear, floorNear);
    m.colorNode = corridorLight(at, tint).mul(float(0.31).mul(float(0.2).add(edge.mul(0.8))).mul(float(1).sub(at.y.div(PORTAL.openH).mul(0.5)))) as never;
    return m;
  };
  const models: ModelSlot<THREE.Group>[] = [
    {
      name: 'bowl_half',
      apply(model) {
        // Right half as built, left half mirrored (a negative scale: the renderer flips the winding with it).
        // The coded bowl's painted crowd goes on the model's own rows (by world position), over dark seats that show in the gaps.
        const mat = new THREE.MeshBasicNodeMaterial();
        const seatBase = attribute('color', 'vec4').xyz.mul(0.22) as unknown as N;
        mat.colorNode = crowdPaint(reveal, washes, step(5.2, positionWorld.y) as unknown as N, seatBase) as never;
        model.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && (m.material as THREE.Material).name === 'vc') m.material = mat;
        });
        const left = model.clone();
        left.scale.x = -1;
        tagReveal(model, { kind: 'house' }, reveal);
        group.add(model, left);
        const boards = (model.userData.createBoards as typeof createBoards | undefined)?.(hallOf ?? SITE_NAME, SITE_NAME);
        if (boards) {
          // Dark in Shoot Around: a lit board stood right behind the signs' names.
          tagReveal(boards, { kind: 'house' }, reveal, float(1).sub(shootKey.clamp(0, 1)) as never);
          group.add(boards);
        }
        // Gone, not hidden: a warm-up draw in flight cannot bring it back.
        group.remove(bowlMesh);
        bowlMesh.geometry.dispose();
        (bowlMesh.material as THREE.Material).dispose();
      },
    },
    {
      name: 'jersey',
      apply(model) {
        // The coded shapes stay as the hit targets (they follow the lift); the painted model replaces them to the eye.
        const dress = model.userData.createRetirement as ((o: RetireDress) => Dressed) | undefined;
        if (!dress) return;
        dressed = dress({ model, hangs, spot: retire.spot, group, reveal, beams });
        for (const h of hangs) {
          h.coded.userData.pickProxy = true; // hidden, but still the target a tap lands on
          h.coded.visible = false;
        }
        dressed.setRise(lastRise);
        dressed.setSpot(retire.spot.value);
        hangs.forEach((h, i) => dressed?.setPose(i, h.group.position.y, h.group.rotation.z));
      },
    },
    {
      name: 'scorer_table',
      apply(model) {
        model.position.set(SIDE.x, 0, 0);
        model.rotation.y = Math.PI / 2;
        dimGlow(model, 0.3, hallOf ? [hallOf, SITE_NAME] : null);
        lit(model, 0.5);
        group.add(model);
      },
    },
    {
      name: 'announcer_table',
      apply(model) {
        model.position.set(-SIDE.x, 0, 0);
        model.rotation.y = -Math.PI / 2;
        dimGlow(model, 0.3, [SITE_NAME]);
        lit(model, 0.5);
        group.add(model);
      },
    },
    {
      name: 'courtside_chair',
      apply(model) {
        group.add(audienceOf(model).chairs(model));
      },
    },
    {
      name: 'courtside_people',
      apply(model) {
        group.add(audienceOf(model).people(model));
      },
    },
    {
      name: 'bench',
      apply(model) {
        const copies = { '-1': model, '1': model.clone() };
        for (const side of [-1, 1] as const) {
          const m = copies[String(side) as '-1' | '1'];
          m.position.set(SIDE.benchX, 0, side * SIDE.benchZ);
          m.rotation.set(0, Math.PI / 2, 0);
          m.scale.x = side === 1 ? -1 : 1;
          group.add(m);
        }
        lit(model, 0.45);
      },
    },
    {
      name: 'portal',
      apply(model) {
        // The cut in the stands, right half as built (work in front, research behind) and the left half mirrored (projects, press), like
        // the bowl: the side walls, face, sign bed and corridor of two tunnels per file. Each part takes its tunnel's room colour and
        // sign level; the coded frame, shell, trim and gap walls go. The painted sign plane (and its picking) stays at the face.
        const up = new THREE.Vector3(0, 1, 0);
        const left = model.clone(true);
        left.scale.x = -1;
        const sets: Array<[THREE.Object3D, TunnelSpot['room'], 'front' | 'back']> = [
          [model, 'work', 'front'], [model, 'research', 'back'], [left, 'projects', 'front'], [left, 'press', 'back'],
        ];
        for (const [root, room, kind] of sets) {
          const t = TUNNELS.find((x) => x.room === room) as TunnelSpot;
          const rot = tunnelRotY(t);
          const c = new THREE.Color(DOORS[room].light);
          const tint = vec3(c.r, c.g, c.b);
          const level = reveal[signLight(room)];
          // The tunnel's own frame in metres, from the world position (the model's vertices are quantised, so its local position is not metres).
          const dx = positionWorld.x.sub(t.x);
          const dz = positionWorld.z.sub(t.z);
          const at = vec3(dx.mul(Math.cos(rot)).sub(dz.mul(Math.sin(rot))), positionWorld.y, dx.mul(Math.sin(rot)).add(dz.mul(Math.cos(rot)))) as unknown as ReturnType<typeof vec3>;
          const inside = step(at.z, -CUT.face + 0.01).mul(step(abs(at.x), 2.05)).mul(step(at.y, 3.25));
          // The face and the sign's rim stay lit with the sign; the corridor's strips follow the walk-in's tunnel level from the mouth inward.
          const onFace = step(-FACE_BACK - 0.02, at.z);
          const vcolour = attribute('color', 'vec4');
          const w = washes[TUNNELS.indexOf(t)] as (typeof washes)[number];
          root.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            if (m.name === `${kind}_strips`) {
              const mat = new THREE.MeshBasicNodeMaterial({ fog: false });
              mat.colorNode = tint.mul(2.2) as never;
              mat.outputNode = vec4(output.rgb.mul(level).mul(max(stripGate(at), onFace)), output.a) as never;
              mat.userData.revealPart = { kind: 'own' };
              m.material = mat;
              m.frustumCulled = false;
            } else if (m.name === `${kind}_body`) {
              const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0 });
              mat.colorNode = vec4(vcolour.x, vcolour.y, vcolour.z, 1) as never;
              m.material = mat;
              m.frustumCulled = false;
              // The room's colour comes out of the opening: inside the corridor in full, then over the face, the walls of the cut and the
              // seats nearest it, fading out with distance and height, in the bowl's own wash so no edge shows where the wall meets the seats.
              // The walls stay concrete: the room's colour is only a spill from the opening, strongest beside it and gone by about 3 m;
              // a little of the concrete's own colour stays lit with the sign, so in the walk-in's dark the walls are dim concrete, not black.
              const spill = length(vec3(positionWorld.x.sub(w.x), positionWorld.y.sub(1.6), positionWorld.z.sub(w.z)));
              const wash = float(1).sub(smoothstep(0.4, 3.4, spill)).mul(w.level as unknown as N).mul(0.34);
              const concrete = vec3(vcolour.x, vcolour.y, vcolour.z).mul(0.22).mul(level);
              const own = corridorLight(at, tint as never).mul(inside).mul(level).add(vec3(w.rgb[0], w.rgb[1], w.rgb[2]).mul(wash).mul(float(1).sub(inside))).add(concrete.mul(float(1).sub(inside)));
              tagReveal(m, { kind: 'house' }, reveal, undefined, own as never);
            }
          });
          // The corridor is open at its far end: a cap glowing in the room's colour closes it (the corridor light's own formula,
          // so it fades out with the walk-in's tunnel level like the coded shell did).
          const cap = new THREE.Mesh(new THREE.PlaneGeometry(PORTAL.openW + 0.4, PORTAL.openH + 0.2), capMat(at, tint as never));
          const capAt = new THREE.Vector3(0, (PORTAL.openH + 0.2) / 2, -CORRIDOR_END + 0.04).applyAxisAngle(up, rot);
          cap.position.set(t.x + capAt.x, capAt.y, t.z + capAt.z);
          cap.rotation.y = rot;
          cap.frustumCulled = false;
          tagReveal(cap, { kind: 'light', light: signLight(room) }, reveal);
          group.add(cap);
        }
        group.add(model, left);
        for (const m of [frames, shells, trims, gapWalls]) m.visible = false;
      },
    },
    {
      name: 'jumbotron',
      apply(model) {
        screens = hallOf ? paintScreens(hallOf, ringWords) : null;
        model.position.set(JUMBO.x, JUMBO.y + JUMBO_MODEL_DY, JUMBO.z);
        const lit: THREE.Mesh[] = [];
        model.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          if (m.name.startsWith('screen_') && screens) {
            const map = m.name === 'screen_ring' ? screens.ring : m.name === 'screen_e' || m.name === 'screen_w' ? screens.tall : screens.wide;
            const mat = new THREE.MeshBasicNodeMaterial({ fog: false });
            mat.map = map;
            mat.color.setScalar(1.5);
            m.material = mat;
            markReadable(m);
          }
          if (m.name.startsWith('screen_') || m.name === 'light_bar') lit.push(m);
        });
        // The screens and the light bar follow the jumbotron's level (its flicker is in the level); the frame and speakers the house.
        for (const m of lit) tagReveal(m, { kind: 'light', light: 'jumbotron' }, reveal);
        tagReveal(model, { kind: 'house' }, reveal);
        group.add(model);
        jumbo.visible = false;
      },
    },
    {
      name: 'hoop',
      apply(model) {
        // The model's origin is the stand's base on the baseline, its -z toward the court: the front hoop (z < 0) turns about.
        // Clone before turning anything: a clone copies the quaternion, and a half turn read back as Euler angles is (PI, 0, PI).
        const copies = { '-1': model, '1': model.clone() };
        for (const side of [-1, 1] as const) {
          const m = copies[String(side) as '-1' | '1'];
          m.position.set(0, 0, side * HOOP.baseline);
          m.rotation.set(0, side === 1 ? 0 : Math.PI, 0);
          tagReveal(m, { kind: 'house' }, reveal);
          group.add(m);
        }
        codedHoops.forEach((h) => (h.visible = false));
      },
    },
    {
      name: 'ball',
      apply(model) {
        model.position.set(BALL_AT.x, 0, BALL_AT.z);
        tagReveal(model, { kind: 'house' }, reveal);
        group.add(model);
        ball.visible = false;
        ball.scale.setScalar(0);
        model.scale.setScalar(courtBallAway ? 0 : 1);
        ballModel = model;
      },
    },
  ];
  // Whatever a model's apply hides (its coded shape) is pinned hidden: `visible` is pinned to false for good, so no warm-up, tier change or
  // place change that restores visibility on parts it collected earlier can bring a replaced coded shape back, whatever the timing.
  // A pinned shape is skipped by picking like any hidden object (picking.ts isShown), unless it is marked pickProxy: the jerseys' coded
  // meshes are, so taps still land on them.
  const pinHidden = (o: THREE.Object3D): void => {
    Object.defineProperty(o, 'visible', { get: () => false, set: () => {}, configurable: true });
  };
  const guarded: ModelSlot<THREE.Group>[] = models.map((slot) => ({
    name: slot.name,
    apply(model) {
      const shown: THREE.Object3D[] = [];
      group.traverse((o) => {
        if (o.visible) shown.push(o);
      });
      try {
        slot.apply(model);
      } finally {
        for (const o of shown) if (!o.visible) pinHidden(o);
      }
    },
  }));
  return { group, pickables, shadowLights: [key], reveal, onTier, setWalkLevel, models: guarded, setFaced, setRetireLevel, setShootLevel: (l, v) => {
      if (l === 'shoot:key') shootKey.value = v;
      shootLink.setLevel(l, v);
    }, loadShoot: shootLink.load, update: (_t, camera) => shootLink.update(camera), fit: (camera) => {
      shootLink.update(camera);
      shootGroup?.updateWorldMatrix(true, true); // a tap meets the signs where this layout put them, not where the last drawn frame did
    }, dispose: shootLink.dispose };
}
