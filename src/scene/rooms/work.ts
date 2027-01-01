// Locker room: a hallway, a door, and a round room whose lockers stand on a ring around the visitor.
// Dressed (M5-A): warm wood lockers and benches, a violet inlay in the floor, a soft ceiling ring light, a header plate on
// every exhibit locker (company colour, trim, logo, lettering, a lamp on the logo) and a jersey in the company colour.
// See docs/specs/m5-a-locker-film.md; every look value is in workLook.ts.
//   key   = a spot on bay -1 (the plate exhibit's locker)        fill  = a wide spot from the opening, a faint hemisphere
//                                                                 and the ceiling ring light
//   rise  = the line of light under the door, the spill, and the warm wash on the hallway
//   spot1 = the phone's glow on the hallway                       spot2 = the other exhibit lockers: lamp, then jersey
//   spot3 = the plate exhibit's lamp (first half), then jersey    drape = not used here
//   move1 = the phone: up, two jolts, away  move2 = the door  move3 = the whole header plate drops in on bay -1
// The hallway is self-lit (it ignores fill, key and spot 2 and 3: light does not pass a shut door). With every walk light
// at 0 the room renders fully black. Props are moved out of view, never hidden (pre-warming skips hidden meshes).
import * as THREE from 'three/webgpu';
import { attribute, exp, float, length, max, min, mix, positionLocal, positionWorld, smoothstep, step, texture, uniform, uv, vec2, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Exhibit, PickTarget, RoomMove, WalkLight } from '../../types';
import { bayPoint, LOCKER_DOOR, LOCKER_RING, lockerBays } from '../lockerLayout';
import { clampLevel } from '../reveal';
import { setPick, type BuildContext, type BuiltSet } from './common';
import { paintPhoneFace, paintPlateText } from './workPaint';
import { inverseAgxNode } from './workTone';
import { jerseyOutline, offsetPolygon, parseHex, plateBox, plateInk, plateTone, type Pt } from './workShapes';
import { LOCKER_LOOK as L } from './workLook';
import { markReadable } from '../readable';

/** Where the visitor can turn in this room: loaded with the room, used by SceneApi.roomStops. */
export { lockerStops as workStops } from '../lockerView';

type Level = ReturnType<typeof uniform<'float'>>;

const R = LOCKER_RING;
const W = R.bayWidth;
const DOOR = LOCKER_DOOR;
const P = L.plate;
const hex = (h: number): THREE.Color => new THREE.Color(h);
const rgb = (c: readonly [number, number, number]) => vec3(c[0], c[1], c[2]);

/** The jersey's colour: the company's when the exhibit has one, otherwise neutral. */
export function jerseyColour(e: Exhibit): number {
  return parseHex(e.jersey, L.colours.neutralJersey);
}
/** The plate's colour is the jersey's. */
export const plateColour = jerseyColour;
/** The trim colour of jersey and plate: the exhibit's, otherwise cream. */
export function trimColour(e: Exhibit): number {
  return parseHex(e.trim, L.colours.neutralTrim);
}
/** The plate is neutral slate when the exhibit has no colour; the jersey is neutral grey. */
export function plateBase(e: Exhibit): number {
  return e.jersey && /^#[0-9a-fA-F]{6}$/.test(e.jersey) ? jerseyColour(e) : L.colours.neutralPlate;
}

/** Vertex colour and glow (1: lit by the ring light) on a geometry, so a whole row can be one draw. */
function paint(g: THREE.BufferGeometry, colour: number, glow = 0): THREE.BufferGeometry {
  const c = hex(colour);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3);
  const gl = new Float32Array(n).fill(glow);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
  return g;
}
function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  return g.index ? g.toNonIndexed() : g;
}
/** A box baked into vertex colours. `m` places it in the room. */
function cbox(w: number, h: number, d: number, x: number, y: number, z: number, colour: number, m?: THREE.Matrix4, glow = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  if (m) g.applyMatrix4(m);
  return paint(g, colour, glow);
}
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const p of parts) {
    p.deleteAttribute('uv');
    if (!p.attributes.normal) p.computeVertexNormals();
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}
const shade = (colour: number, k: number): number => {
  const c = hex(colour).multiplyScalar(k);
  return c.getHex();
};

const HL = L.lockerHeight;

/**
 * The open locker: back, sides, top, base, and a header set into the woodwork (a backing board, a frame round the plate and a
 * ledge under it), with a hanger for the jersey. Front face at z = 0, back at -depth.
 */
function openShell(): THREE.BufferGeometry {
  const D = R.depth;
  const t = 0.04;
  const F = P.frame;
  const top = P.bottomAt + P.height + F.bar; // the frame's top edge: the locker's top
  const wood = L.colours.wood;
  const hy = L.jersey.hangs[1];
  const arm = (side: number): THREE.BufferGeometry => {
    // a hanger's arm from the hook to the shoulder, tilted
    const g = new THREE.BoxGeometry(Math.hypot(0.25, 0.09), 0.012, 0.012).rotateZ(side * Math.atan2(-0.09, 0.25)).translate(side * 0.125, hy + 0.055, L.jersey.hangs[2] + 0.01).toNonIndexed();
    return paint(g, 0x9a9aa4);
  };
  return merge([
    cbox(W - 0.04, HL, 0.03, 0, HL / 2, -D + 0.015, L.colours.interior),
    cbox(t, HL, D, -(W - 0.04) / 2 + t / 2, HL / 2, -D / 2, wood),
    cbox(t, HL, D, (W - 0.04) / 2 - t / 2, HL / 2, -D / 2, wood),
    cbox(W - 0.04, 0.06, D, 0, HL - 0.03, -D / 2, wood),
    cbox(W - 0.04, 0.1, D, 0, 0.05, -D / 2, L.colours.woodDark),
    cbox(W - 0.1, 0.02, D - 0.1, 0, 0.11, -D / 2, shade(L.colours.interior, 0.7)),
    // the header: a backing board, the frame (sides, top, bottom) standing proud of the plate, a ledge, and the rod below it
    cbox(W - 0.04, P.height + 2 * F.bar, 0.04, 0, P.bottomAt + P.height / 2, -0.012, L.colours.woodDark),
    cbox(F.side, P.height + 2 * F.bar, F.reach + 0.02, -(P.width + F.side) / 2, P.bottomAt + P.height / 2, (F.reach - 0.02) / 2, wood),
    cbox(F.side, P.height + 2 * F.bar, F.reach + 0.02, (P.width + F.side) / 2, P.bottomAt + P.height / 2, (F.reach - 0.02) / 2, wood),
    cbox(P.width + 2 * F.side, F.bar, F.reach + 0.03, 0, top - F.bar / 2, (F.reach - 0.03) / 2 + 0.005, shade(wood, 1.12)),
    cbox(P.width + 2 * F.side, F.bar, F.reach + 0.03, 0, P.bottomAt - F.bar / 2, (F.reach - 0.03) / 2 + 0.005, shade(wood, 1.12)),
    cbox(P.width + 2 * F.side + 0.02, 0.025, F.reach + 0.06, 0, P.bottomAt - F.bar - 0.0125, (F.reach - 0.06) / 2 + 0.01, shade(wood, 0.8)),
    cbox(W - 0.1, 0.02, 0.02, 0, hy + 0.1, L.jersey.hangs[2], 0x9a9aa4),
    arm(1),
    arm(-1),
  ]);
}

/** A closed locker: a door with an inset panel, a handle and vent slits. `tone` shades the wood a little. */
function closedLocker(m: THREE.Matrix4, tone: number): THREE.BufferGeometry[] {
  const D = R.depth;
  const wood = shade(L.colours.wood, tone);
  const dark = 0x12324c;
  return [
    cbox(W - 0.03, HL, D, 0, HL / 2, -D / 2, wood, m),
    cbox(W - 0.2, 1.7, 0.012, 0, 0.98, 0.006, shade(L.colours.wood, tone * 0.82), m),
    cbox(W - 0.2, 0.55, 0.012, 0, 2.08, 0.006, shade(L.colours.wood, tone * 0.82), m),
    cbox(0.03, 0.2, 0.03, 0.34, 1.1, 0.02, dark, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 2.4, 0.005, dark, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 2.34, 0.005, dark, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 2.28, 0.005, dark, m),
  ];
}

/**
 * The middle bay, the first thing a phone shows: a niche in dark woodwork, a basketball on a stand inside it and violet neon
 * round the opening. The ball itself is a separate mesh (see buildWork). No lettering, not clickable.
 */
function middleBay(m: THREE.Matrix4): THREE.BufferGeometry[] {
  const N = L.niche;
  const half = N.width / 2;
  const side = (W - 0.03 - N.width) / 2;
  const top = N.bottom + N.height;
  const D = 0.4;
  const dark = L.colours.woodDark;
  const stand = (g: THREE.BufferGeometry, y: number): THREE.BufferGeometry => {
    const t = plain(g);
    t.translate(0, y, -0.17);
    t.applyMatrix4(m);
    return paint(t, 0x28506c);
  };
  return [
    cbox(side, HL, D, -(half + side / 2), HL / 2, -D / 2, dark, m),
    cbox(side, HL, D, half + side / 2, HL / 2, -D / 2, dark, m),
    cbox(W - 0.03, HL - top, D, 0, (HL + top) / 2, -D / 2, dark, m),
    cbox(W - 0.03, N.bottom, D, 0, N.bottom / 2, -D / 2, dark, m),
    cbox(N.width, N.height, 0.02, 0, N.bottom + N.height / 2, -D + 0.01, 0x123c5c, m),
    cbox(N.width, 0.04, D - 0.04, 0, N.bottom + 0.02, -D / 2, L.colours.bench, m),
    // the neon: round the opening and a strip in the niche's ceiling
    cbox(0.03, N.height + 0.06, 0.02, -(half + 0.015), N.bottom + N.height / 2, 0.012, L.colours.accent, m, 1),
    cbox(0.03, N.height + 0.06, 0.02, half + 0.015, N.bottom + N.height / 2, 0.012, L.colours.accent, m, 1),
    cbox(N.width + 0.06, 0.03, 0.02, 0, top + 0.015, 0.012, L.colours.accent, m, 1),
    cbox(N.width + 0.06, 0.03, 0.02, 0, N.bottom - 0.015, 0.012, L.colours.accent, m, 1),
    cbox(N.width - 0.1, 0.02, 0.2, 0, top - 0.01, -0.12, L.colours.accent, m, 1),
    // the stand: a foot, a stem and a ring the ball sits in
    stand(new THREE.CylinderGeometry(0.13, 0.15, 0.03, 24), N.bottom + 0.055),
    stand(new THREE.CylinderGeometry(0.018, 0.018, 0.33, 10), N.bottom + 0.22),
    stand(new THREE.TorusGeometry(0.15, 0.014, 8, 28).rotateX(Math.PI / 2), N.bottom + 0.4),
  ];
}

function bench(m: THREE.Matrix4): THREE.BufferGeometry[] {
  const z = R.radius - L.bench.radius;
  const h = L.bench.height;
  return [
    cbox(W - 0.06, 0.06, L.bench.depth, 0, h - 0.03, z, L.colours.bench, m),
    cbox(W - 0.2, h - 0.06, L.bench.depth - 0.1, 0, (h - 0.06) / 2, z, L.colours.woodDark, m),
  ];
}

/**
 * The floor: a disc of radius `r` cut flat at z = `stopZ`, so it never reaches into the hallway, where it would share a plane
 * with the hallway's own floor and flicker (z-fighting).
 */
function floorDisc(r: number, stopZ: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    pts.push(new THREE.Vector2(r * Math.cos(a), -Math.min(r * Math.sin(a), stopZ)));
  }
  return new THREE.ShapeGeometry(new THREE.Shape(pts), 1).rotateX(-Math.PI / 2);
}

const shapeOf = (pts: readonly Pt[]): THREE.Shape => new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));

/** Every triangle split in four, `n` times (non-indexed positions only). */
function subdivide(g: THREE.BufferGeometry, n: number): THREE.BufferGeometry {
  let pos = Array.from(g.attributes.position!.array as Float32Array);
  for (let k = 0; k < n; k++) {
    const out: number[] = [];
    for (let i = 0; i < pos.length; i += 9) {
      const a = pos.slice(i, i + 3);
      const b = pos.slice(i + 3, i + 6);
      const c = pos.slice(i + 6, i + 9);
      const mid = (p: number[], q: number[]): number[] => [(p[0]! + q[0]!) / 2, (p[1]! + q[1]!) / 2, 0];
      const ab = mid(a, b);
      const bc = mid(b, c);
      const ca = mid(c, a);
      out.push(...a, ...ab, ...ca, ...ab, ...b, ...bc, ...ca, ...bc, ...c, ...ab, ...bc, ...ca);
    }
    pos = out;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.dispose();
  return r;
}

/** How far the cloth stands out of its flat shape at (x, y) in jersey coordinates (0 at the hanger line, down is negative): bulge, folds, hem curl. */
function jerseySurface(x: number, y: number): number {
  const J = L.jersey;
  const down = Math.min(1, Math.max(0, -y / J.height));
  return J.bulge * Math.max(0, 1 - (x / (J.width / 2)) ** 2) + J.fold * Math.sin(x * 22 + y * 5) * (0.4 + 0.6 * down) + J.curl * down * down;
}
function jerseyShade(x: number, y: number): number {
  const down = Math.min(1, Math.max(0, -y / L.jersey.height));
  return 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(x * 22 + y * 5 + 1.3)) - 0.16 * down * down;
}

/** The logo patch's cloth: a square grid on the chest that follows the same folds, in room coordinates by `m`. Carries `shd` and `jy`. */
function patchGeometry(m: THREE.Matrix4): THREE.BufferGeometry {
  const J = L.jersey;
  const JL = J.logo;
  const g = new THREE.PlaneGeometry(JL.size, JL.size, JL.segments, JL.segments);
  const pos = g.attributes.position!;
  const n = pos.count;
  const shd = new Float32Array(n);
  const jy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i);
    const y = JL.centreY + pos.getY(i);
    pos.setXYZ(i, x, y, 0.012 + JL.lift + jerseySurface(x, y));
    shd[i] = jerseyShade(x, y);
    jy[i] = y / J.height;
  }
  g.setAttribute('shd', new THREE.BufferAttribute(shd, 1));
  g.setAttribute('jy', new THREE.BufferAttribute(jy, 1));
  g.translate(J.hangs[0], J.hangs[1], J.hangs[2]);
  g.applyMatrix4(m);
  return g;
}

/**
 * One jersey in a locker's own coordinates, as a hanging garment: a back panel, trim piping round the outline and the body in
 * the company colour, tessellated and displaced into a soft bulge, folds and a curl at the hem, with the shading baked into
 * `shd`. The hem stripes are drawn by the material from `jy`. `sel` is 1 for the plate exhibit's jersey (lit by spot 3).
 */
function jerseyParts(body: number, trim: number, sel: number, m: THREE.Matrix4): THREE.BufferGeometry[] {
  const J = L.jersey;
  const outer = jerseyOutline();
  const inner = offsetPolygon(outer, J.pipe);
  const surface = jerseySurface;
  const shadeAt = jerseyShade;
  const layer = (pts: readonly Pt[], colour: number, stripe: number, z: number, level: number): THREE.BufferGeometry => {
    const g = subdivide(plain(new THREE.ShapeGeometry(shapeOf(pts), 1)), level);
    const pos = g.attributes.position!;
    const n = pos.count;
    const c = hex(colour);
    const t = hex(stripe);
    const col = new Float32Array(n * 3);
    const tc = new Float32Array(n * 3);
    const shd = new Float32Array(n);
    const jy = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, z + surface(x, y));
      col.set([c.r, c.g, c.b], i * 3);
      tc.set([t.r, t.g, t.b], i * 3);
      shd[i] = shadeAt(x, y);
      jy[i] = y / J.height;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('trimc', new THREE.BufferAttribute(tc, 3));
    g.setAttribute('shd', new THREE.BufferAttribute(shd, 1));
    g.setAttribute('jy', new THREE.BufferAttribute(jy, 1));
    g.setAttribute('sel', new THREE.BufferAttribute(new Float32Array(n).fill(sel), 1));
    g.translate(J.hangs[0], J.hangs[1], J.hangs[2]);
    g.applyMatrix4(m);
    g.computeVertexNormals();
    return g;
  };
  return [layer(outer, shade(body, 0.5), shade(body, 0.5), -0.05, 1), layer(outer, trim, trim, 0, J.subdivide), layer(inner, body, trim, 0.012, J.subdivide)];
}

/** The header plate's solid: a thin slab (zone 1 on its front face, 0 elsewhere), the lamp housing (3) and the bulb (2). */
function plateGeometry(): THREE.BufferGeometry {
  const slab = new THREE.BoxGeometry(P.width, P.height, P.depth).translate(0, P.height / 2, P.front - P.depth / 2).toNonIndexed();
  const zone = (g: THREE.BufferGeometry, fn: (i: number) => number): THREE.BufferGeometry => {
    const n = g.attributes.position!.count;
    const a = new Float32Array(n);
    for (let i = 0; i < n; i++) a[i] = fn(i);
    g.setAttribute('zone', new THREE.BufferAttribute(a, 1));
    return g;
  };
  // BoxGeometry order: +x, -x, +y, -y, +z, -z, six vertices each once non-indexed: +z is vertices 24..29.
  zone(slab, (i) => (i >= 24 && i < 30 ? 1 : 0));
  const La = P.lamp;
  const hy = P.height - La.fromTop - La.height / 2;
  const z0 = P.front + P.frame.reach - P.front; // the housing starts at the frame's face
  const house = zone(new THREE.BoxGeometry(La.width, La.height, La.reach).translate(0, hy, z0 + La.reach / 2).toNonIndexed(), () => 3);
  const bulb = zone(plain(new THREE.PlaneGeometry(La.width - 0.06, La.reach - 0.04).rotateX(Math.PI / 2).translate(0, hy - La.height / 2 - 0.001, z0 + La.reach / 2)), () => 2);
  for (const g of [slab, house, bulb]) if (!g.attributes.normal) g.computeVertexNormals();
  return mergeGeometries([slab, house, bulb])!;
}

/** The phone's picture, or null where there is no DOM. */
function phoneFace(): THREE.CanvasTexture | null {
  const c = paintPhoneFace(512, 1024);
  if (!c) return null;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const LOGO_FILE = /^[\w.-]+\.(png|svg|jpe?g|webp)$/i;

export function buildWork({ exhibits, tier = 'medium' }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const own = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);
  const mat = <T extends THREE.Material>(m: T): T => (mats.push(m), m);
  const tex = <T extends THREE.Texture>(t: T): T => (texs.push(t), t);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = group): THREE.Mesh => {
    const o = new THREE.Mesh(own(g), m);
    parent.add(o);
    return o;
  };

  // Levels. Shader terms read these uniforms, so a level change never recompiles anything.
  const rise: Level = uniform(0);
  const phoneGlow: Level = uniform(0);
  const spot2: Level = uniform(0);
  const spot3: Level = uniform(0);
  const door: Level = uniform(1);
  const ringLevel: Level = uniform(0);
  const phoneAt = uniform(new THREE.Vector3(0, -50, 0));
  const state = { spot1: 0, m1: 1, m2: 1, m3: 1 };
  group.userData.levels = { rise, phoneGlow, spot2, spot3, door, ring: ringLevel };

  const bays = lockerBays(exhibits);
  const exhibitBay = new Map(bays.map((b) => [b.bay, b]));

  // ---- Floor: warm boards, a plain violet ring and a stripe to the middle bay; one draw --------------------------------------
  const floorR = R.radius + R.depth + 0.1;
  const I = L.inlay;
  const floorGeo = merge([
    paint(plain(floorDisc(floorR, DOOR.wallZ - 0.01)), L.colours.floor),
    paint(plain(new THREE.RingGeometry(I.ringAt - I.ringWidth / 2, I.ringAt + I.ringWidth / 2, 64).rotateX(-Math.PI / 2).translate(0, 0.004, 0)), L.colours.floorAccent),
    paint(plain(new THREE.PlaneGeometry(I.stripeWidth, L.bench.radius - 0.35 - I.ringAt).rotateX(-Math.PI / 2).translate(0, 0.005, -(I.ringAt + L.bench.radius - 0.35) / 2)), L.colours.floorAccent),
  ]);
  const floor = mesh(floorGeo, mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42 })));
  floor.receiveShadow = true;

  // ---- Ceiling, the band above the lockers, and the ring light ----------------------------------------------------------------
  mesh(new THREE.CircleGeometry(floorR, 56).rotateX(Math.PI / 2).translate(0, R.ceiling, 0), mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.ceiling, roughness: 0.9 })));
  const band = mesh(
    new THREE.CylinderGeometry(R.radius + 0.02, R.radius + 0.02, R.ceiling - HL, 56, 1, true).translate(0, (R.ceiling + HL) / 2, 0),
    mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.band, roughness: 0.85, side: THREE.BackSide })),
  );
  band.receiveShadow = true;
  const ringMat = mat(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const RL = L.ring;
  {
    const r = length(positionLocal.xy);
    const off = r.sub(RL.radius).abs();
    const core = exp(off.div(RL.core).pow(2).negate());
    const halo = exp(off.div(RL.halo).pow(2).negate()).mul(0.22);
    ringMat.colorNode = rgb(RL.colour).mul(ringLevel.mul(RL.strength)) as never;
    ringMat.opacityNode = min(core.add(halo), 1) as never;
  }
  const ringLight = mesh(new THREE.RingGeometry(RL.radius - 1.3, Math.min(RL.radius + 1.1, R.radius - 0.02), 72, 1), ringMat);
  ringLight.rotation.x = Math.PI / 2;
  ringLight.position.y = R.ceiling - 0.004;
  ringLight.frustumCulled = false;

  // ---- Static wood in one draw: plain lockers, the middle bay and the benches --------------------------------------------------
  const woodParts: THREE.BufferGeometry[] = [];
  const m4 = new THREE.Matrix4();
  for (let bay = -(R.bays / 2 - 1); bay <= R.bays / 2; bay++) {
    const wrapped = ((bay % R.bays) + R.bays) % R.bays; // 0..27 around the ring
    if (R.doorBays.includes(wrapped)) continue;
    const p = bayPoint(bay);
    m4.makeRotationY(p.rotY).setPosition(p.x, 0, p.z);
    woodParts.push(...bench(m4.clone()));
    if (bay === 0) woodParts.push(...middleBay(m4.clone()));
    else if (!exhibitBay.has(bay)) woodParts.push(...closedLocker(m4.clone(), 0.94 + 0.06 * (((bay * 5) % 3) / 2)));
  }
  const wood = mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.72 }));
  wood.emissiveNode = vec3(...(hex(L.colours.accent).toArray() as [number, number, number])).mul(attribute('glow', 'float')).mul(ringLevel.mul(1.3)) as never;
  const woodMesh = mesh(merge(woodParts), wood);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;

  // The ball in the middle niche, lit from itself (fill): orange with dark seams; and a violet halo on the niche's back wall.
  {
    const N = L.niche;
    const p0 = bayPoint(0);
    const nicheGroup = new THREE.Group();
    nicheGroup.position.set(p0.x, 0, p0.z);
    nicheGroup.rotation.y = p0.rotY;
    group.add(nicheGroup);
    const orange = vec3(...N.ballColour);
    const ballMat = mat(new THREE.MeshBasicNodeMaterial());
    const dir = positionLocal.normalize();
    const seam = min(min(dir.x.abs(), dir.y.abs()), dir.x.abs().sub(0.6).abs());
    const line = float(1).sub(smoothstep(0.012, 0.03, seam));
    const rim = float(0.55).add(dir.z.mul(0.45)); // brighter facing out, so it reads round
    ballMat.colorNode = inverseAgxNode(mix(orange.mul(rim), vec3(0.05, 0.02, 0.01), line).mul(ringLevel.mul(0.9)), 0.85, 8, L.tone.scale) as never;
    const ball = mesh(new THREE.SphereGeometry(N.ball, 32, 20), ballMat, nicheGroup);
    ball.position.set(0, N.bottom + 0.4 + Math.sqrt(N.ball ** 2 - 0.15 ** 2), -0.17);
    ball.rotation.set(0.35, 0.6, 0.15);
    const haloMat = mat(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const hr = length(uv().sub(0.5)).mul(2);
    haloMat.colorNode = rgb([0.95, 0.72, 0.36]).mul(ringLevel.mul(1.1)) as never;
    haloMat.opacityNode = float(1).sub(hr).max(0).pow(1.6) as never;
    const halo = mesh(new THREE.PlaneGeometry(0.95, 1.2), haloMat, nicheGroup);
    halo.position.set(0, N.bottom + N.height / 2, -0.37);
    halo.frustumCulled = false;
  }

  // ---- Exhibit lockers --------------------------------------------------------------------------------------------------------
  const shellGeo = own(openShell());
  const plateGeo = own(plateGeometry());
  const shellKey = mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75 }));
  const shellOther = mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75 }));
  shellOther.emissiveNode = rgb(L.spot.shell).mul(vertexColor().rgb).mul(spot2.mul(L.spot.shellStrength)) as never;
  const exById = new Map(exhibits.map((e) => [e.id, e]));
  const blank = tex(new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1));
  blank.needsUpdate = true;
  const loads: Array<Promise<void>> = [];
  const logos = new Map<string, { texture: THREE.Texture; aspect: Level; has: Level }>();
  const baseUrl = import.meta.env.BASE_URL ?? '/';
  const logoOf = (file: string | undefined): { texture: THREE.Texture; aspect: Level; has: Level } => {
    const known = file ? logos.get(file) : undefined;
    if (known) return known;
    const entry = { texture: blank as THREE.Texture, aspect: uniform(1) as Level, has: uniform(0) as Level };
    if (!file || !LOGO_FILE.test(file) || typeof document === 'undefined' || typeof Image === 'undefined') return entry;
    let finish!: () => void;
    loads.push(new Promise<void>((resolve) => (finish = resolve)));
    const t = new THREE.TextureLoader().load(
      `${baseUrl}assets/work/${file}`,
      (loaded) => {
        const img = loaded.image as { width?: number; height?: number } | undefined;
        if (img?.width && img.height) {
          entry.aspect.value = img.width / img.height;
          entry.has.value = 1;
        }
        finish();
      },
      undefined,
      () => finish(),
    );
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    tex(t);
    entry.texture = t;
    logos.set(file, entry);
    return entry;
  };

  /** The header plate's material: colour, trim and the painted lettering from the uv; the lamp's cone falls on the plate too. */
  const plateMaterial = (base: number, trim: number, lettering: THREE.Texture, lamp: unknown): THREE.MeshBasicNodeMaterial => {
    const m = mat(new THREE.MeshBasicNodeMaterial());
    const baseV = vec3(...(hex(base).toArray() as [number, number, number]));
    const trimV = vec3(...(hex(trim).toArray() as [number, number, number]));
    const px = uv().x.mul(P.width);
    const py = uv().y.mul(P.height);
    const edge = min(min(px, float(P.width).sub(px)), min(py, float(P.height).sub(py)));
    const border = float(1).sub(smoothstep(P.trim - 0.003, P.trim + 0.003, edge));
    const hair = smoothstep(0.046, 0.049, edge).mul(float(1).sub(smoothstep(0.052, 0.055, edge)));
    const trimMask = max(border, hair.mul(0.75));
    // The lettering is painted over the whole plate (it keeps its own clear space).
    const ink = texture(lettering, uv());
    // Light lettering is pushed a little past white so it stays white after the tone curve (the role lines need 4.5 : 1 on every plate).
    const lift = mix(float(1), float(1.22), step(0.6, ink.r.add(ink.g).add(ink.b).div(3)));
    let face = mix(baseV, ink.rgb.mul(lift), ink.a);
    face = mix(face, trimV, trimMask);
    // The lamp's cone: from the top middle, widening and fading downward; the lettering is not lit by it.
    const t = float(P.height).sub(py);
    const cone = exp(t.div(P.cone.fade).pow(2).negate()).mul(exp(px.sub(P.width / 2).div(t.mul(P.cone.widen).add(P.cone.spread)).pow(2).negate()));
    const lampE = (lamp as Level).mul(cone).mul(P.cone.strength).mul(float(1).sub(ink.a));
    // The ring light's own share: the plate keeps its true colour under the warm key and fill (and is black at fill 0).
    const ringE = ringLevel.mul(P.selfLit);
    const zone = attribute('zone', 'float');
    const isFace = step(0.5, zone).mul(step(zone, 1.5));
    const isBulb = step(1.5, zone).mul(step(zone, 2.5));
    const isHouse = step(2.5, zone);
    const bulbV = vec3(1, 0.9, 0.7);
    const metalV = vec3(...(hex(L.colours.metal).toArray() as [number, number, number]));
    // Drawn unlit, in the colour AgX turns back into the brand colour (workTone.ts); the lights only reach the wood around it.
    // A thin shadow where the plate meets its frame: it sits in the woodwork.
    const recess = float(1).sub(smoothstep(0.003, 0.014, edge)).mul(0.65);
    const shown = face.mul(lampE.add(ringE)).mul(float(1).sub(recess));
    const sideV = metalV.mul(ringLevel.mul(3));
    const bulbOut = bulbV.mul((lamp as Level).mul(5));
    m.colorNode = mix(mix(mix(sideV, inverseAgxNode(shown, 0.85, 8, L.tone.scale) as never, isFace), bulbOut, isBulb), metalV.mul(ringLevel.max(lamp as Level).mul(1.5)), isHouse) as never;
    return m;
  };
  const lampPlate = smoothstep(0, 0.5, spot3);
  const lampOther = smoothstep(0, 0.6, spot2);
  /** How lit a jersey is: the ring light, the room's lights on its turn, and the plate lamp's pool on the chest. `sel` is 1 for the plate exhibit. */
  const jerseyLight = (sel: unknown, jy: unknown): Level => {
    const level = mix(spot2, smoothstep(0.45, 1, spot3), sel as never);
    const pool = mix(lampOther, lampPlate, sel as never).mul(exp((jy as Level).sub(L.jersey.lamp.centre).div(L.jersey.lamp.spread).pow(2).negate())).mul(L.jersey.lamp.strength);
    return ringLevel.mul(L.jersey.selfLit).add(level.mul(1 - L.jersey.selfLit)).add(pool) as Level;
  };
  /** The sewn-on logo: a rounded patch with a stitched edge in the trim colour (a round logo on a clear ground sits straight on the cloth). */
  const patchMaterial = (logo: ReturnType<typeof logoOf>, trim: number, sel: number, bare: boolean): THREE.MeshBasicNodeMaterial => {
    const JL = L.jersey.logo;
    const m = mat(new THREE.MeshBasicNodeMaterial({ alphaTest: 0.5 }));
    const inner = JL.size - 2 * JL.edge;
    const tw = min(float(inner), logo.aspect.mul(inner));
    const th = tw.div(logo.aspect);
    const p = uv().sub(0.5).mul(JL.size);
    const sdf = (hw: unknown, hh: unknown, r: number): Level => {
      const q = p.abs().sub(vec2(hw as never, hh as never)).add(r);
      return length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(r) as Level;
    };
    const cut = (d: Level): Level => float(1).sub(smoothstep(-0.0008, 0.0008, d)) as Level;
    const pic = texture(logo.texture, vec2(p.x.div(tw).add(0.5), p.y.div(th).add(0.5)));
    const trimV = vec3(...(hex(trim).toArray() as [number, number, number]));
    const shown = bare ? pic.rgb : mix(trimV, pic.rgb, cut(sdf(tw.mul(0.5), th.mul(0.5), JL.radius - JL.edge)));
    m.opacityNode = (bare ? pic.a.mul(cut(sdf(tw.mul(0.5), th.mul(0.5), 0))) : cut(sdf(tw.mul(0.5).add(JL.edge), th.mul(0.5).add(JL.edge), JL.radius))).mul(logo.has) as never;
    m.colorNode = inverseAgxNode(shown.mul(attribute('shd', 'float')).mul(jerseyLight(float(sel), attribute('jy', 'float'))), 0.85, 8, L.tone.scale) as never;
    return m;
  };
  const jerseyParts_: THREE.BufferGeometry[] = [];
  let slidingPlate: THREE.Mesh | null = null;
  const textW = tier === 'high' ? 1024 : tier === 'medium' ? 768 : 512;

  for (const b of bays) {
    const e = exById.get(b.id)!;
    const locker = new THREE.Group();
    locker.position.set(b.x, 0, b.z);
    locker.rotation.y = b.rotY;
    group.add(locker);
    const target: PickTarget = { kind: 'exhibit', id: b.id };
    const shell = mesh(shellGeo, b.plate ? shellKey : shellOther, locker);
    shell.castShadow = true;
    shell.receiveShadow = true;
    // screenRect is the whole header plate: the page's invisible link sits exactly over it.
    shell.userData.screenBox = plateBox();
    setPick(shell, target);
    pickables.push(shell);

    const body = plateBase(e);
    const trim = trimColour(e);
    // The plate's name is the data's short name when it has one (the lead's data: 'SFU MSSC'), never a replace on the text here.
    const company = (e.shortName ?? e.org ?? e.title).trim();
    const title = (e.role ?? '').trim();
    const ink = plateInk(body, trim);
    const canvas = paintPlateText(company, title, (e.year ?? '').trim(), ink, textW, Math.round(textW * (P.height / P.width)));
    const lettering = canvas ? tex(new THREE.CanvasTexture(canvas)) : blank;
    if (canvas) {
      lettering.colorSpace = THREE.SRGBColorSpace;
      lettering.anisotropy = 8;
    }
    const plate = markReadable(mesh(plateGeo, plateMaterial(shade(body, plateTone(body, ink.title)), trim, lettering, b.plate ? lampPlate : lampOther), locker));
    plate.position.y = P.bottomAt;
    if (b.plate) slidingPlate = plate;

    m4.makeRotationY(b.rotY).setPosition(b.x, 0, b.z);
    jerseyParts_.push(...jerseyParts(jerseyColour(e), trim, b.plate ? 1 : 0, m4.clone()));
    // The company logo, sewn on the chest.
    const patch = mesh(patchGeometry(m4), patchMaterial(logoOf(e.logo), trim, b.plate ? 1 : 0, /\.svg$/i.test(e.logo ?? '')));
    patch.castShadow = false;
  }
  if (jerseyParts_.length) {
    const jerseyMat = mat(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }));
    const jy = attribute('jy', 'float');
    const stripes = max(step(-0.914, jy).mul(step(jy, -0.862)), step(-0.819, jy).mul(step(jy, -0.793)));
    const jc = mix(attribute('color', 'vec3'), attribute('trimc', 'vec3'), stripes).mul(attribute('shd', 'float'));
    jerseyMat.colorNode = inverseAgxNode(jc.mul(jerseyLight(attribute('sel', 'float'), jy)), 0.85, 8, L.tone.scale) as never;
    const jerseys = mesh(merge(jerseyParts_), jerseyMat);
    jerseys.castShadow = true;
  }

  // ---- Door wall (room side), hallway, door leaf ------------------------------------------------------------------------
  const holeOf = (): THREE.Path => {
    const h = new THREE.Path();
    const hw = DOOR.opening.width / 2;
    h.moveTo(-hw, 0);
    h.lineTo(-hw, DOOR.opening.height);
    h.lineTo(hw, DOOR.opening.height);
    h.lineTo(hw, 0);
    h.closePath();
    return h;
  };
  const wallHalf = R.radius * Math.sin(((R.doorBays[0]! - 0.5) * Math.PI * 2) / R.bays) + 0.02;
  const roomWall = new THREE.Shape();
  roomWall.moveTo(-wallHalf, 0);
  roomWall.lineTo(wallHalf, 0);
  roomWall.lineTo(wallHalf, R.ceiling);
  roomWall.lineTo(-wallHalf, R.ceiling);
  roomWall.closePath();
  roomWall.holes.push(holeOf());
  const roomWallMesh = mesh(new THREE.ShapeGeometry(roomWall).rotateY(Math.PI).translate(0, 0, DOOR.wallZ), mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.wood, roughness: 0.85 })));
  roomWallMesh.receiveShadow = true;

  const hallW = DOOR.hall.width / 2;
  const hallH = DOOR.hall.height;
  const hallLen = DOOR.hall.farZ - DOOR.wallZ;
  const hallWall = new THREE.Shape();
  hallWall.moveTo(-hallW, 0);
  hallWall.lineTo(hallW, 0);
  hallWall.lineTo(hallW, hallH);
  hallWall.lineTo(-hallW, hallH);
  hallWall.closePath();
  hallWall.holes.push(holeOf());
  const hc = L.colours.hall;
  const quad = (w: number, h: number, colour: number): THREE.BufferGeometry => paint(plain(new THREE.PlaneGeometry(w, h)), colour);
  const hall = merge([
    paint(plain(new THREE.ShapeGeometry(hallWall).translate(0, 0, DOOR.wallZ + 0.004)), hc.wall), // the door wall, hallway side
    quad(hallW * 2, hallLen, hc.floor).rotateX(-Math.PI / 2).translate(0, 0, DOOR.wallZ + hallLen / 2),
    quad(hallW * 2, hallLen, hc.ceiling).rotateX(Math.PI / 2).translate(0, hallH, DOOR.wallZ + hallLen / 2),
    quad(hallLen, hallH, hc.wall).rotateY(Math.PI / 2).translate(-hallW, hallH / 2, DOOR.wallZ + hallLen / 2),
    quad(hallLen, hallH, hc.wall).rotateY(-Math.PI / 2).translate(hallW, hallH / 2, DOOR.wallZ + hallLen / 2),
  ]);
  // Self-lit by the phone's glow and the warm light under the door; blind to fill, key and the spots.
  const hallMaterial = (side: THREE.Side): THREE.MeshBasicNodeMaterial => {
    const m = mat(new THREE.MeshBasicNodeMaterial({ side }));
    const d = length(positionWorld.sub(phoneAt));
    const phone = phoneGlow.mul(float(1).div(d.div(L.phone.radius).pow(2).add(1))).mul(L.phone.strength);
    const spill = rise.mul(exp(positionWorld.z.sub(DOOR.wallZ).negate().div(L.rise.reach)).mul(L.rise.hall));
    m.colorNode = vertexColor().rgb.mul(rgb(L.phone.colour).mul(phone).add(rgb(L.rise.color).mul(spill))) as never;
    return m;
  };
  mesh(hall, hallMaterial(THREE.FrontSide));

  const leafPivot = new THREE.Group();
  leafPivot.position.set(DOOR.hingeX, 0, DOOR.wallZ + 0.03);
  group.add(leafPivot);
  const leafGeo = paint(plain(new THREE.BoxGeometry(DOOR.opening.width - 0.01, DOOR.opening.height - 0.01, 0.05).translate(DOOR.opening.width / 2, DOOR.opening.height / 2, 0)), hc.door);
  mesh(leafGeo, hallMaterial(THREE.DoubleSide), leafPivot);

  // ---- The light under the door and the spill through it ---------------------------------------------------------------------
  const addMat = (colour: unknown, alpha: unknown): THREE.MeshBasicNodeMaterial => {
    const m = mat(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.colorNode = colour as never;
    m.opacityNode = alpha as never;
    return m;
  };
  const warm = rgb(L.rise.color);
  const line = mesh(
    new THREE.PlaneGeometry(DOOR.opening.width - 0.04, 0.34).rotateX(-Math.PI / 2).translate(0, 0.012, DOOR.wallZ + 0.19),
    addMat(warm.mul(1.6), uv().y.pow(2.2).mul(min(rise.mul(L.rise.line), 1))),
  );
  line.frustumCulled = false;
  const opened = smoothstep(0.05, 0.5, door);
  const fan = mesh(
    new THREE.PlaneGeometry(4.2, 5.8).rotateX(-Math.PI / 2).translate(0, 0.014, DOOR.wallZ - 2.9),
    addMat(mix(warm, vec3(1, 0.85, 0.6), 0.4), float(1).sub(uv().y).max(0).pow(1.5).mul(float(1).sub(uv().x.sub(0.5).abs().mul(2)).max(0).pow(1.3)).mul(rise).mul(opened).mul(L.rise.fan)),
  );
  fan.frustumCulled = false;

  // ---- The phone: a rounded slab held up to read, centred, following the real camera -----------------------------------------
  const Ph = L.phone3d;
  const phone = new THREE.Group();
  group.add(phone);
  // Two flat planes with their corners cut by a distance function: the body, and the picture inside its bezel.
  const rounded = (w: number, h: number, r: number) => {
    const q = uv().sub(0.5).mul(vec2(w, h)).abs().sub(vec2(w / 2 - r, h / 2 - r));
    return float(1).sub(smoothstep(-0.0004, 0.0004, length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(r)));
  };
  const faceTex = phoneFace();
  if (faceTex) tex(faceTex);
  const bodyMat = mat(new THREE.MeshBasicNodeMaterial({ transparent: true }));
  bodyMat.colorNode = vec3(0.05, 0.055, 0.07).mul(phoneGlow) as never;
  bodyMat.opacityNode = rounded(Ph.width, Ph.height, Ph.radius) as never;
  const screenMat = mat(new THREE.MeshBasicNodeMaterial({ transparent: true }));
  screenMat.colorNode = (faceTex ? texture(faceTex, uv()).rgb : vec3(0.12, 0.2, 0.6)).mul(phoneGlow) as never;
  screenMat.opacityNode = rounded(Ph.width - Ph.bezel * 2, Ph.height - Ph.bezel * 2, Ph.radius - Ph.bezel * 0.6) as never;
  const body = mesh(new THREE.PlaneGeometry(Ph.width, Ph.height), bodyMat, phone);
  const screen = mesh(new THREE.PlaneGeometry(Ph.width - Ph.bezel * 2, Ph.height - Ph.bezel * 2).translate(0, 0, 0.0006), screenMat, phone);
  body.frustumCulled = screen.frustumCulled = false;
  body.renderOrder = 10;
  screen.renderOrder = 11;

  // ---- Lights: always in the scene, only intensity moves -------------------------------------------------------------------------
  const key = new THREE.SpotLight(L.key.color, 0, 0, L.key.angle, L.key.penumbra, 2);
  key.position.set(...L.key.at);
  key.target.position.set(...L.key.to);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 14;
  const fill = new THREE.SpotLight(L.fill.color, 0, 0, L.fill.angle, L.fill.penumbra, 2);
  fill.position.set(...L.fill.at);
  fill.target.position.set(...L.fill.to);
  const hemi = new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, 0);
  group.add(key, key.target, fill, fill.target, hemi);

  const setWalkLevel = (light: WalkLight, raw: number): void => {
    const level = clampLevel(raw);
    switch (light) {
      case 'room:key':
        key.intensity = L.key.intensity * level;
        break;
      case 'room:fill':
        fill.intensity = L.fill.intensity * level;
        hemi.intensity = L.hemi.intensity * level;
        ringLevel.value = level;
        break;
      case 'room:rise':
        rise.value = level;
        break;
      case 'room:spot:1':
        state.spot1 = level;
        phoneGlow.value = level * phoneShown(state.m1);
        break;
      case 'room:spot:2':
        spot2.value = level;
        break;
      case 'room:spot:3':
        spot3.value = level;
        break;
      default:
        break; // 'drape' is not used here; 'tunnel' and the reveal lights belong to the court
    }
  };

  const setMoveLevel = (move: RoomMove, raw: number): void => {
    const level = clampLevel(raw);
    if (move === 'room:move:1') {
      state.m1 = level;
      phoneGlow.value = state.spot1 * phoneShown(level);
    } else if (move === 'room:move:2') {
      state.m2 = level;
      door.value = level;
      leafPivot.rotation.y = level * L.doorOpen;
    } else {
      state.m3 = level;
      // The whole plate drops in from above the ceiling: out of view while up there, never hidden.
      if (slidingPlate) slidingPlate.position.y = P.bottomAt + (1 - level) * P.slide;
    }
  };

  // ---- The phone follows the camera ------------------------------------------------------------------------------------------------
  const tmp = new THREE.Vector3();
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(Ph.tilt, 0, 0));
  const update = (_now: number, camera: THREE.Camera): void => {
    const p = phonePlace(state.m1);
    tmp.set(p.x, p.y, p.z).applyQuaternion(camera.quaternion).add(camera.position);
    phoneAt.value.copy(tmp);
    phone.position.copy(tmp).sub(group.position);
    phone.quaternion.copy(camera.quaternion).multiply(tilt);
    phone.updateMatrixWorld(true);
  };

  return {
    group,
    pickables,
    shadowLights: [key],
    setWalkLevel,
    setMoveLevel,
    update,
    ready: Promise.all(loads).then(() => undefined),
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

/** The phone in camera space for room:move:1: 0 below the view, 0.5 held up and read (two jolts on the way), 1 away again. */
export function phonePlace(m1: number): { x: number; y: number; z: number } {
  const Ph = L.phone3d;
  const s = smoothstep01(m1 / 0.5);
  const away = smoothstep01((m1 - 0.5) / 0.5);
  const bump = (c: number, w: number): number => Math.max(0, 1 - Math.abs(m1 - c) / w);
  const jolt = (bump(0.22, 0.05) + bump(0.36, 0.05)) * Math.sin(m1 * 900);
  const y = Ph.away + s * (Ph.heldY - Ph.away) - away * (Ph.heldY - Ph.away) + jolt * 0.012;
  return { x: jolt * 0.006, y, z: -Ph.distance };
}
/** How much of the phone's glow is on: none while it is below the view or away, so a finished room is not lit by it. */
export function phoneShown(m1: number): number {
  return smoothstep01(m1 / 0.12) * (1 - smoothstep01((m1 - 0.75) / 0.2));
}
function smoothstep01(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}
