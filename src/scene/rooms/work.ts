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
import { faceLayout, jerseyOutline, offsetPolygon, parseHex, plateBox, plateInk, type Pt } from './workShapes';
import { LOCKER_LOOK as L } from './workLook';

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

/** The open locker's frame: back, sides, top, base and the rod the jersey hangs from; front face at z = 0, back at -depth. */
function openShell(): THREE.BufferGeometry {
  const H = R.height;
  const D = R.depth;
  const t = 0.04;
  return merge([
    cbox(W - 0.04, H, 0.03, 0, H / 2, -D + 0.015, L.colours.interior),
    cbox(t, H, D, -(W - 0.04) / 2 + t / 2, H / 2, -D / 2, L.colours.wood),
    cbox(t, H, D, (W - 0.04) / 2 - t / 2, H / 2, -D / 2, L.colours.wood),
    cbox(W - 0.04, 0.06, D, 0, H - 0.03, -D / 2, L.colours.wood),
    cbox(W - 0.04, 0.1, D, 0, 0.05, -D / 2, L.colours.woodDark),
    cbox(W - 0.1, 0.02, 0.02, 0, 0.99, -0.28, 0x9a9aa4),
    cbox(W - 0.1, 0.02, D - 0.1, 0, 0.11, -D / 2, shade(L.colours.interior, 0.7)),
  ]);
}

/** A closed locker: a door with an inset panel, a handle and vent slits. `tone` shades the wood a little. */
function closedLocker(m: THREE.Matrix4, tone: number): THREE.BufferGeometry[] {
  const H = R.height;
  const D = R.depth;
  const wood = shade(L.colours.wood, tone);
  const dark = 0x15110e;
  return [
    cbox(W - 0.03, H, D, 0, H / 2, -D / 2, wood, m),
    cbox(W - 0.2, 1.55, 0.012, 0, 1.0, 0.006, shade(L.colours.wood, tone * 0.82), m),
    cbox(0.03, 0.2, 0.03, 0.34, 1.1, 0.02, dark, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 2.0, 0.005, dark, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 1.94, 0.005, dark, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 1.88, 0.005, dark, m),
  ];
}

/** The middle bay: a tall dark panel with a slot of violet light, so the room's end reads as made, not left over. */
function middleBay(m: THREE.Matrix4): THREE.BufferGeometry[] {
  const H = R.height;
  const D = R.depth;
  return [
    cbox(W - 0.03, H, D, 0, H / 2, -D / 2, L.colours.woodDark, m),
    cbox(0.06, H - 0.3, 0.03, -(W - 0.03) / 2 + 0.1, H / 2, 0.014, L.colours.wood, m),
    cbox(0.06, H - 0.3, 0.03, (W - 0.03) / 2 - 0.1, H / 2, 0.014, L.colours.wood, m),
    cbox(0.08, 1.8, 0.02, 0, 1.1, 0.011, L.colours.accent, m, 1),
    cbox(W - 0.03, 0.1, 0.05, 0, H - 0.05, 0.02, L.colours.wood, m),
    cbox(W - 0.03, 0.1, 0.05, 0, 0.05, 0.02, L.colours.wood, m),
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

/** A rounded rectangle, w x h, centred. */
function rrect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

const shapeOf = (pts: readonly Pt[]): THREE.Shape => new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));

/**
 * One jersey in a locker's own coordinates: a back panel, trim piping, the body in the company colour and a hem stripe, all
 * curved a little so it hangs rather than lies flat. `sel` is 1 for the plate exhibit's jersey (lit by spot 3).
 */
function jerseyParts(body: number, trim: number, sel: number, m: THREE.Matrix4): THREE.BufferGeometry[] {
  const J = L.jersey;
  const outer = jerseyOutline();
  const inner = offsetPolygon(outer, J.pipe);
  const hw = J.width / 2;
  const bulge = (g: THREE.BufferGeometry, z: number): THREE.BufferGeometry => {
    const pos = g.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, z + J.bulge * Math.max(0, 1 - (x / hw) ** 2));
    }
    g.translate(J.hangs[0], J.hangs[1], J.hangs[2]);
    g.applyMatrix4(m);
    g.computeVertexNormals();
    return g;
  };
  const layer = (pts: readonly Pt[], colour: number, z: number): THREE.BufferGeometry => {
    const g = plain(new THREE.ShapeGeometry(shapeOf(pts), 1));
    const c = hex(colour);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('sel', new THREE.BufferAttribute(new Float32Array(n).fill(sel), 1));
    return bulge(g, z);
  };
  const sx = J.width / 0.51;
  const sy = J.height / 0.58;
  const hemW = 0.255 * sx - J.pipe - 0.002;
  const stripe: Pt[] = [[-hemW, -0.5 * sy], [hemW, -0.5 * sy], [hemW, -0.53 * sy], [-hemW, -0.53 * sy]];
  const stripe2: Pt[] = [[-hemW, -0.46 * sy], [hemW, -0.46 * sy], [hemW, -0.475 * sy], [-hemW, -0.475 * sy]];
  return [layer(outer, shade(body, 0.55), -0.045), layer(outer, trim, 0), layer(inner, body, 0.003), layer(stripe, trim, 0.006), layer(stripe2, trim, 0.006)];
}

/** The header plate's solid: a slab (zone 1 on its front face, 0 elsewhere), the lamp housing (3) and the bulb (2). */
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
  const house = zone(new THREE.BoxGeometry(La.width, La.height, La.reach).translate(0, hy, P.front + La.reach / 2).toNonIndexed(), () => 3);
  const bulb = zone(plain(new THREE.PlaneGeometry(La.width - 0.06, La.reach - 0.04).rotateX(Math.PI / 2).translate(0, hy - La.height / 2 - 0.001, P.front + La.reach / 2)), () => 2);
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
    new THREE.CylinderGeometry(R.radius + 0.02, R.radius + 0.02, R.ceiling - R.height, 56, 1, true).translate(0, (R.ceiling + R.height) / 2, 0),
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

  // ---- Exhibit lockers --------------------------------------------------------------------------------------------------------
  const shellGeo = own(openShell());
  const plateGeo = own(plateGeometry());
  const shellKey = mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75 }));
  const shellOther = mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75 }));
  shellOther.emissiveNode = rgb(L.spot.shell).mul(vertexColor().rgb).mul(spot2.mul(L.spot.shellStrength)) as never;
  const exById = new Map(exhibits.map((e) => [e.id, e]));
  const F = faceLayout();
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

  /** The header plate's material: face painted from the uv, the lamp's cone on the logo, everything else flat. */
  const plateMaterial = (base: number, trim: number, logo: ReturnType<typeof logoOf>, lettering: THREE.Texture, lamp: unknown): THREE.MeshLambertNodeMaterial => {
    const m = mat(new THREE.MeshLambertNodeMaterial());
    const baseV = vec3(...(hex(base).toArray() as [number, number, number]));
    const trimV = vec3(...(hex(trim).toArray() as [number, number, number]));
    const px = uv().x.mul(P.width);
    const py = uv().y.mul(P.height);
    const edge = min(min(px, float(P.width).sub(px)), min(py, float(P.height).sub(py)));
    const border = float(1).sub(smoothstep(P.trim - 0.003, P.trim + 0.003, edge));
    const hair = smoothstep(0.046, 0.049, edge).mul(float(1).sub(smoothstep(0.052, 0.055, edge)));
    const trimMask = max(border, hair.mul(0.75));
    // The logo, centred in its box at the picture's own shape.
    const tw = min(float(F.logo.w), logo.aspect.mul(P.logo.height));
    const th = tw.div(logo.aspect);
    const dx = px.sub(F.logo.cx);
    const dy = py.sub(F.logo.cy);
    const inBox = step(dx.abs(), tw.mul(0.5)).mul(step(dy.abs(), th.mul(0.5)));
    const inFrame = step(dx.abs(), tw.mul(0.5).add(P.logo.frame)).mul(step(dy.abs(), th.mul(0.5).add(P.logo.frame)));
    const pic = texture(logo.texture, vec2(dx.div(tw).add(0.5), dy.div(th).add(0.5)));
    const tile = mix(baseV.mul(0.55), mix(baseV, pic.rgb, pic.a), logo.has);
    // The lettering.
    const tu = px.sub(F.text.x0).div(F.text.x1 - F.text.x0);
    const tv = py.sub(F.text.y0).div(F.text.y1 - F.text.y0);
    const inText = step(0, tu).mul(step(tu, 1)).mul(step(0, tv)).mul(step(tv, 1));
    const ink = texture(lettering, vec2(tu, tv));
    let face = mix(baseV, trimV, inFrame.sub(inBox));
    face = mix(face, tile, inBox);
    face = mix(face, ink.rgb, ink.a.mul(inText));
    face = mix(face, trimV, trimMask);
    // The lamp's cone: from the top middle, widening and fading downward; the lettering is not lit by it.
    const t = float(P.height).sub(py);
    const cone = exp(t.div(P.cone.fade).pow(2).negate()).mul(exp(px.sub(P.width / 2).div(t.mul(P.cone.widen).add(P.cone.spread)).pow(2).negate()));
    const lampE = (lamp as Level).mul(cone).mul(inBox.mul(P.cone.logoBoost).add(P.cone.strength)).mul(float(1).sub(inText));
    // The ring light's own share: the plate keeps its true colour under the warm key and fill (and is black at fill 0).
    const ringE = ringLevel.mul(P.selfLit);
    const zone = attribute('zone', 'float');
    const isFace = step(0.5, zone).mul(step(zone, 1.5));
    const isBulb = step(1.5, zone).mul(step(zone, 2.5));
    const isHouse = step(2.5, zone);
    const bulbV = vec3(1, 0.9, 0.7);
    const metalV = vec3(...(hex(L.colours.metal).toArray() as [number, number, number]));
    m.colorNode = mix(mix(mix(trimV, face, isFace), bulbV.mul(0.2), isBulb), metalV, isHouse) as never;
    m.emissiveNode = face.mul(lampE.add(ringE)).mul(isFace).add(bulbV.mul((lamp as Level).mul(3)).mul(isBulb)) as never;
    return m;
  };
  const lampPlate = smoothstep(0, 0.5, spot3);
  const lampOther = smoothstep(0, 0.6, spot2);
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
    const company = (e.org ?? e.title).trim();
    const title = (e.role ?? '').trim();
    const canvas = paintPlateText(company, title, plateInk(body, trim), textW, Math.round(textW * (P.text.height / P.text.width)));
    const lettering = canvas ? tex(new THREE.CanvasTexture(canvas)) : blank;
    if (canvas) {
      lettering.colorSpace = THREE.SRGBColorSpace;
      lettering.anisotropy = 8;
    }
    const plate = mesh(plateGeo, plateMaterial(body, trim, logoOf(e.logo), lettering, b.plate ? lampPlate : lampOther), locker);
    plate.position.y = P.bottomAt;
    if (b.plate) slidingPlate = plate;

    m4.makeRotationY(b.rotY).setPosition(b.x, 0, b.z);
    jerseyParts_.push(...jerseyParts(jerseyColour(e), trim, b.plate ? 1 : 0, m4.clone()));
  }
  if (jerseyParts_.length) {
    const jerseyMat = mat(new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const sel = attribute('sel', 'float');
    const level = mix(spot2, smoothstep(0.45, 1, spot3), sel);
    jerseyMat.emissiveNode = vertexColor().rgb.mul(level.mul(L.spot.jersey).add(ringLevel.mul(L.jersey.selfLit))) as never;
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
  const bodyGeo = new THREE.ExtrudeGeometry(rrect(Ph.width, Ph.height, Ph.radius), { depth: Ph.depth, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -Ph.depth / 2);
  const bodyMat = mat(new THREE.MeshBasicNodeMaterial());
  bodyMat.colorNode = vec3(0.05, 0.055, 0.07).mul(phoneGlow) as never;
  const body = mesh(bodyGeo, bodyMat, phone);
  body.frustumCulled = false;
  const screenGeo = new THREE.ShapeGeometry(rrect(Ph.width - Ph.bezel * 2, Ph.height - Ph.bezel * 2, Ph.radius - Ph.bezel * 0.6), 8);
  {
    const pos = screenGeo.attributes.position!;
    const uvs = screenGeo.attributes.uv!;
    for (let i = 0; i < pos.count; i++) uvs.setXY(i, pos.getX(i) / (Ph.width - Ph.bezel * 2) + 0.5, pos.getY(i) / (Ph.height - Ph.bezel * 2) + 0.5);
  }
  screenGeo.translate(0, 0, Ph.depth / 2 + 0.0004);
  const faceTex = phoneFace();
  if (faceTex) tex(faceTex);
  const screenMat = mat(new THREE.MeshBasicNodeMaterial());
  screenMat.colorNode = (faceTex ? texture(faceTex, uv()).rgb : vec3(0.12, 0.2, 0.6)).mul(phoneGlow) as never;
  const screen = mesh(screenGeo, screenMat, phone);
  screen.frustumCulled = false;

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
