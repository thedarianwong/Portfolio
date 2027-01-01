// Shoot Around (M5-B2), the lazy part: the warm light, the glowing arc, and a sign for each interest (its icon and name painted
// in 3D). The ball is the court's own; this only says where it is. Everything is invisible at level 0, so the standing court is
// untouched. Positions and times come from src/paths/roomSets.ts.
import { inverseAgxNode } from './rooms/workTone';
import * as THREE from 'three/webgpu';
import { abs, attribute, dot, float, length, max, min, mix, normalWorld, positionLocal, sin, uniform, instancedBufferAttribute, smoothstep, step, texture, uv, vec2, vec3, vec4, cos, clamp } from 'three/tsl';
import type { Exhibit, QualityTier, ShootLevel } from '../types';
import {
  arcAt,
  ballInFlight,
  ballInPlay,
  RIM_LEVEL,
  DROP_SECONDS,
  SHOOT_STAND,
  SHOT,
  SIGNS,
  signAt,
  signFlash,
  signLevel,
  type SignSpot,
} from '../paths/roomSets';
import { BALL_AT } from './courtLayout';
import { setNet } from './netSwish';
import { colourOf, iconMove } from './shootIcons';
import { restLight } from './shootLevels';
import type { createNameAtlas } from './shootNames';
import { setPick } from './rooms/common';
import { markReadable } from './readable';

export interface ShootAround {
  group: THREE.Group;
  /** One invisible plane per sign, in pick order. They join the court's pickables while their sign is lit. */
  proxies: THREE.Mesh[];
  /** The proxies that are live now (a sign is pickable once it is lit). */
  setLevel(level: ShootLevel, value: number): void;
  /** Called every frame with the camera: the ball in the hands follows the eyes. */
  update(camera: { position: { x: number; z: number }; aspect?: number }): void;
  dispose(): void;
  /** Live proxies, shared with the court's pickables by the owner. */
  onLive?: (proxy: THREE.Mesh, live: boolean) => void;
}

export interface ShootAroundOptions {
  exhibits: readonly Pick<Exhibit, 'id' | 'title' | 'room'>[];
  tier: QualityTier;
  moveBall(at: { x: number; y: number; z: number } | null): void;
  /** Paints the signs' atlas (shootNames.ts, its own chunk): without it the signs are blank (the tests that have no canvas). */
  names?: typeof createNameAtlas;
}

const CELL_COLUMNS = 4;
const CELL_PX: Record<QualityTier, number> = { high: 256, medium: 192, low: 144 };
/** A sign is pickable once it is this lit. */
const LIVE_AT = 0.6;
const smooth = (k: number): number => Math.min(1, Math.max(0, k)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, k)));

/** The interests of the room, in order of the data, at most as many as the arc takes. */
export const interestsOf = <T extends { room: string }>(exhibits: readonly T[]): T[] => exhibits.filter((e) => e.room === 'personal').slice(0, SIGNS.most);

export function createShootAround(o: ShootAroundOptions): ShootAround {
  const group = new THREE.Group();
  const interests = interestsOf(o.exhibits);
  const n = interests.length;
  let tall = false;
  let spots: SignSpot[] = interests.map((_, i) => signAt(i, n, tall));
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T): T => (disposables.push(x), x);
  const values: Record<ShootLevel, number> = { 'shoot:key': 0, 'shoot:play': 0, 'shoot:flight': 0 };
  const eyes: { x: number; z: number } = { x: SHOOT_STAND.line.x, z: SHOOT_STAND.line.z };
  const additive = (m: THREE.MeshBasicNodeMaterial): THREE.MeshBasicNodeMaterial => {
    m.transparent = true;
    m.depthWrite = false;
    m.blending = THREE.AdditiveBlending;
    m.fog = false;
    m.side = THREE.DoubleSide;
    return own(m);
  };

  // --- The ball: drawn here while Shoot Around plays (the court's own is put away then, so there is only ever one), with a soft shadow. ---
  const BALL_R = 0.12;
  const restLit = uniform(1);
  const ballGeo = own(new THREE.SphereGeometry(BALL_R, 32, 20));
  const ballMat = own(new THREE.MeshBasicNodeMaterial({ fog: false }));
  {
    const dir = positionLocal.normalize();
    // The panel seams: the equator, the meridian and a curve either side, thin dark grooves.
    const gap = min(min(abs(dir.y), abs(dir.z)), abs(abs(dir.x).sub(0.72)).mul(1.2));
    const seam = float(1).sub(smoothstep(0.012, 0.032, gap));
    const base = vec3(0.85, 0.215, 0.035); // the court ball's 0xd9631c, in linear light
    const lambert = max(dot(normalWorld, vec3(0.35, 0.75, 0.55).normalize()), 0);
    ballMat.colorNode = mix(base, vec3(0.07, 0.03, 0.01), seam).mul(lambert.mul(0.8).add(0.3)).mul(restLit) as never;
  }
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.frustumCulled = false;
  // Hidden by scale (apply(), at the end of the build, sets it), as the court ball is: a warm-up or a restore that shows every part draws nothing.
  group.add(ballMesh);
  const blobFade = uniform(0);
  const blobMat = own(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }));
  blobMat.colorNode = vec3(0, 0, 0) as never;
  blobMat.opacityNode = smoothstep(1, 0.1, length(uv().sub(0.5).mul(2))).mul(blobFade).mul(0.55) as never;
  const blob = new THREE.Mesh(own(new THREE.PlaneGeometry(0.55, 0.55).rotateX(-Math.PI / 2)), blobMat);
  blob.frustumCulled = false;
  blob.renderOrder = 1;
  group.add(blob);

  // --- The arc: a thin tube from the hand to the rim, drawn up to the ball, whole and soft at the end. ---
  const points = Array.from({ length: 97 }, (_, i) => {
    const p = arcAt(i / 96);
    return new THREE.Vector3(p.x, p.y, p.z);
  });
  const standing = (): THREE.Vector3 => new THREE.Vector3(...Object.values(tall ? SHOOT_STAND.endTall : SHOOT_STAND.end) as [number, number, number]);
  let tube = ribbon(points, standing(), 0.007);
  disposables.push({ dispose: () => tube.dispose() });
  const keyNode = uniform(0);
  const head = uniform(-1);
  const done = uniform(0);
  const gate = uniform(0);
  const arcMat = additive(new THREE.MeshBasicNodeMaterial());
  const along = uv().x;
  const comet = along.div(head.max(0.02)).pow(2).mul(0.85).add(0.15);
  arcMat.colorNode = vec3(1.0, 0.95, 0.85).mul(0.9) as never;
  arcMat.opacityNode = mix(comet, float(0.8), done).mul(step(along, head)).mul(gate).mul(restLit) as never;
  const arc = new THREE.Mesh(tube, arcMat);
  arc.frustumCulled = false;
  arc.renderOrder = 3;
  group.add(arc);

  // --- The rim, lit: a thin warm ring where the arc ends, so the hoop is in the picture on the dark court. ---
  const ringGeo = own(new THREE.TorusGeometry(0.23, 0.011, 6, 40).rotateX(Math.PI / 2).translate(SHOT.rim.x, SHOT.rim.y, SHOT.rim.z));
  const ringMat = own(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }));
  ringMat.colorNode = vec3(1.0, 0.45, 0.15).mul(1.8) as never;
  ringMat.opacityNode = keyNode.mul(0.9) as never;
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.frustumCulled = false;
  ring.renderOrder = 3;
  group.add(ring);

  // --- The signs: one instanced plane, a cell of the atlas each. ---
  const cellPx = CELL_PX[o.tier];
  const rows = Math.max(1, Math.ceil(n / CELL_COLUMNS));
  let atlas: THREE.CanvasTexture | null = null;
  const painted = o.names && n > 0 ? o.names(interests, cellPx, CELL_COLUMNS, rows, colourOf) : null;
  if (painted) {
    const tex = own(new THREE.CanvasTexture(painted.canvas));
    atlas = tex;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    painted.onFont(() => (tex.needsUpdate = true));
  }
  // Per sign: A = alpha, boost, rot, dy; B = stretch, blink, mask, name; C = the cell's corner in the atlas.
  const A = new Float32Array(Math.max(n, 1) * 4);
  const B = new Float32Array(Math.max(n, 1) * 4);
  const C = new Float32Array(Math.max(n, 1) * 4);
  interests.forEach((_, i) => {
    C[i * 4] = (i % CELL_COLUMNS) / CELL_COLUMNS;
    C[i * 4 + 1] = 1 - (Math.floor(i / CELL_COLUMNS) + 1) / rows;
  });
  const attrA = new THREE.InstancedBufferAttribute(A, 4);
  const attrB = new THREE.InstancedBufferAttribute(B, 4);
  const signGeo = own(new THREE.PlaneGeometry(1, 1));
  const signMat = own(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, alphaTest: 0.4, fog: false }));
  const a = instancedBufferAttribute(attrA) as never as ReturnType<typeof vec4>;
  const b = instancedBufferAttribute(attrB) as never as ReturnType<typeof vec4>;
  const corner = instancedBufferAttribute(new THREE.InstancedBufferAttribute(C, 4)) as never as ReturnType<typeof vec4>;
  const q = uv();
  const centre = vec2(0.5, 2 / 3);
  const p = q.sub(centre as never);
  const [px, py] = [p.x, p.y.mul(1.2)];
  const [co, si] = [cos(a.z), sin(a.z)];
  // Sample where the moved icon came from: turned back, shrunk back, dropped back.
  const sx = px.mul(co).add(py.mul(si)).div(b.x);
  const sy = px.mul(si).negate().add(py.mul(co)).div(1.2).sub(a.w.mul(0.8 / 1.2));
  const iq = centre.add(vec2(sx as never, sy as never) as never);
  const inside = step(0.0, iq.x).mul(step(iq.x, 1)).mul(step(1 / 3, iq.y)).mul(step(iq.y, 1));
  const drawn = max(step(0.999, b.z), smoothstep(b.z.sub(0.05), b.z, iq.y.sub(1 / 3).mul(1.5)).oneMinus());
  const at = (v: { x: never; y: never }): ReturnType<typeof vec4> => {
    const s = atlas ? texture(atlas, vec2(corner.x.add(clamp(v.x, 0, 1).div(CELL_COLUMNS)) as never, corner.y.add(clamp(v.y, 0, 1).div(rows)) as never) as never) : vec4(0, 0, 0, 0);
    return s as never;
  };
  const ic = at(iq as never);
  const nm = at(q as never);
  const isIcon = step(1 / 3, q.y);
  const iconRgb = vec3(ic.x, ic.y, ic.z).mul(a.y).mul(b.y);
  const nameRgb = vec3(nm.x, nm.y, nm.z);
  signMat.colorNode = inverseAgxNode(mix(nameRgb, iconRgb.min(1), isIcon) as never, 0.85, 8, 0.68) as never;
  signMat.opacityNode = mix(nm.w.mul(b.w).mul(a.x), ic.w.mul(inside).mul(drawn).mul(a.x), isIcon) as never;
  const signs = new THREE.InstancedMesh(signGeo, signMat, Math.max(n, 1));
  signs.count = n;
  signs.frustumCulled = false;
  signs.renderOrder = 4;
  group.add(signs);

  // --- A small glowing dot on the arc, in each icon's colour, where the ball lights that sign. No lines: they crossed and ran along the arc. ---
  const dotGeo = own(new THREE.BufferGeometry());
  const dotPos = new Float32Array(Math.max(n, 1) * 12);
  const dotUv = new Float32Array(Math.max(n, 1) * 8);
  const dotCol = new Float32Array(Math.max(n, 1) * 12);
  const dotLvl = new Float32Array(Math.max(n, 1) * 4);
  const dotIdx: number[] = [];
  interests.forEach((e, i) => {
    const c = new THREE.Color(colourOf(e.id)).lerp(new THREE.Color(1, 1, 1), 0.3);
    for (let k = 0; k < 4; k++) {
      c.toArray(dotCol, i * 12 + k * 3);
      dotUv.set([k % 2 ? 1 : -1, k < 2 ? -1 : 1], i * 8 + k * 2);
    }
    dotIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  });
  const placeDots = (): void => {
    const eye = standing();
    const up = new THREE.Vector3(0, 1, 0);
    spots.forEach((s, i) => {
      const at = new THREE.Vector3(s.on.x, s.on.y, s.on.z);
      const view = at.clone().sub(eye);
      const r = 0.011 * view.length(); // the same size on screen at any distance
      view.normalize();
      const right = view.clone().cross(up).normalize().multiplyScalar(r);
      const high = right.clone().cross(view).normalize().multiplyScalar(r);
      for (let k = 0; k < 4; k++) at.clone().addScaledVector(right, k % 2 ? 1 : -1).addScaledVector(high, k < 2 ? -1 : 1).toArray(dotPos, i * 12 + k * 3);
    });
  };
  placeDots();
  const posAttr = new THREE.BufferAttribute(dotPos, 3);
  dotGeo.setAttribute('position', posAttr);
  dotGeo.setAttribute('color', new THREE.BufferAttribute(dotCol, 3));
  dotGeo.setAttribute('uv', new THREE.BufferAttribute(dotUv, 2));
  const lvlAttr = new THREE.BufferAttribute(dotLvl, 1);
  dotGeo.setAttribute('lvl', lvlAttr);
  dotGeo.setIndex(dotIdx);
  const dotMat = additive(new THREE.MeshBasicNodeMaterial());
  const dotD = length(attribute('uv', 'vec2'));
  dotMat.colorNode = attribute('color', 'vec3').mul(2.2) as never;
  dotMat.opacityNode = float(1).sub(smoothstep(0.2, 1, dotD)).pow(1.6).mul(attribute('lvl', 'float')) as never;
  const lines = new THREE.Mesh(dotGeo, dotMat);
  lines.frustumCulled = false;
  lines.renderOrder = 4;
  group.add(lines);

  // --- Pick proxies, one per sign, the size of the sign. ---
  const proxyGeo = own(new THREE.PlaneGeometry(1, 1));
  const proxies = interests.map((e, i) => {
    const s = spots[i]!;
    const m = new THREE.Mesh(proxyGeo);
    m.visible = false;
    m.userData.pickProxy = true;
    // The words are in the instanced signs, whose one box spans the whole row (over the zone limit): each sign's own proxy is its box.
    // It follows the sign through a relayout, and counts while the sign is lit (userData.lit, set in apply).
    markReadable(m);
    m.position.set(s.x, s.y, s.z);
    m.rotation.set(s.tilt, s.turn, 0, 'YXZ');
    m.scale.set(s.width, s.height, 1);
    setPick(m, { kind: 'spot', id: e.id });
    group.add(m);
    return m;
  });
  const live = proxies.map(() => false);

  // --- A window that turns from wide to tall (a phone rotated) moves the signs, lines, ribbon and pick planes to the other view. ---
  const relayout = (next: boolean): void => {
    tall = next;
    spots = interests.map((_, i) => signAt(i, n, tall));
    placeDots();
    posAttr.needsUpdate = true;
    const old = tube;
    tube = ribbon(points, standing(), 0.007);
    arc.geometry = tube;
    old.dispose();
    proxies.forEach((m, i) => {
      const s = spots[i]!;
      m.position.set(s.x, s.y, s.z);
      m.rotation.set(s.tilt, s.turn, 0, 'YXZ');
      m.scale.set(s.width, s.height, 1);
    });
    apply();
  };

  // --- Levels ---
  const dummy = new THREE.Object3D();
  const apply = (): void => {
    const key = values['shoot:key'];
    const play = values['shoot:play'];
    const flight = values['shoot:flight'];
    keyNode.value = key;
    // The arc is drawn up to the ball while it flies, and whole and soft after the rim.
    const gone = flight <= 0;
    head.value = gone ? -1 : Math.min(1, flight / RIM_LEVEL) + 0.01;
    done.value = smooth((flight - RIM_LEVEL) / (1 - RIM_LEVEL));
    gate.value = gone ? 0 : 1;
    restLit.value = restLight(flight, key);
    // The ball.
    const at = play <= 0 && flight <= 0 ? null : play >= 1 || flight > 0 ? ballInFlight(flight) : ballInPlay(play, eyes, { ...BALL_AT });
    o.moveBall(at);
    blob.scale.copy(ballMesh.scale.setScalar(at ? 1 : 0));
    if (at) {
      ballMesh.position.set(at.x, at.y, at.z);
      ballMesh.rotation.set(-at.z * 5 + at.y, 0, at.x * 3);
      blob.position.set(at.x, 0.045, at.z);
      blobFade.value = Math.max(0, 1 - Math.max(0, at.y - BALL_R) / 1.4);
    }
    // The net swishes as the ball drops through it.
    setNet(((flight - RIM_LEVEL) / (1 - RIM_LEVEL)) * DROP_SECONDS);
    // The signs.
    spots.forEach((s, i) => {
      const f = signFlash(i, n, flight);
      const L = signLevel(i, n, flight, key);
      const mv = iconMove(interests[i]!.id, f);
      const calm = smooth(f);
      A.set([L, 1 + 1.4 * (1 - calm), mv.rot, mv.dy], i * 4);
      B.set([mv.sx, mv.blink, mv.mask, smooth((f - 0.55) / 0.45)], i * 4);
      const k = 1 + (SIGNS.flash.scale - 1) * (1 - calm);
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.tilt, s.turn, 0, 'YXZ');
      dummy.scale.set(s.width * k, s.height * k, 1);
      dummy.updateMatrix();
      signs.setMatrixAt(i, dummy.matrix);
      dotLvl.fill(L, i * 4, i * 4 + 4);
      const on = L >= LIVE_AT;
      proxies[i]!.userData.lit = L > 0.05;
      if (on !== live[i]) {
        live[i] = on;
        api.onLive?.(proxies[i]!, on);
      }
    });
    attrA.needsUpdate = true;
    attrB.needsUpdate = true;
    lvlAttr.needsUpdate = true;
    signs.instanceMatrix.needsUpdate = true;
  };

  const api: ShootAround = {
    group,
    proxies,
    setLevel(level, value) {
      values[level] = Math.min(1, Math.max(0, value));
      apply();
    },
    update(camera) {
      if (camera.aspect !== undefined && camera.aspect < 1 !== tall) relayout(camera.aspect < 1);
      if (Math.abs(camera.position.x - eyes.x) + Math.abs(camera.position.z - eyes.z) < 1e-4) return;
      eyes.x = camera.position.x;
      eyes.z = camera.position.z;
      if (values['shoot:play'] > 0 && values['shoot:play'] < 1 && values['shoot:flight'] <= 0) apply();
    },
    dispose() {
      setNet(0);
      disposables.forEach((d) => d.dispose());
      signs.dispose();
    },
  };
  apply();
  return api;
}

/** A flat strip along `points`, turned to `eye`, as wide as `share` of its distance from it: the same thin line near and far. u runs along it. */
function ribbon(points: THREE.Vector3[], eye: THREE.Vector3, share: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const side = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  points.forEach((p, i) => {
    const next = points[Math.min(points.length - 1, i + 1)] as THREE.Vector3;
    const prev = points[Math.max(0, i - 1)] as THREE.Vector3;
    tangent.subVectors(next, prev).normalize();
    side.crossVectors(tangent, p.clone().sub(eye)).normalize().multiplyScalar((share * p.distanceTo(eye)) / 2);
    pos.push(p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z);
    const u = i / (points.length - 1);
    uvs.push(u, 0, u, 1);
    if (i < points.length - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}
