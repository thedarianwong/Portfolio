// The Hall of Fame's glass display cases (M6 look test): gold-framed cases with dark red velvet, standing between
// the columns along both side walls, set 0.9 m off the wall, parallel to it and mirrored left and right. (Tall end-wall
// cases and carpet-edge stands are coded but switched off: END_CASES and STANDS.)
//
// Decoration only: nothing here is pickable, nothing is a link, nothing takes focus. Everything inside is blank
// on purpose (cups, medals on ribbons, stars, a game ball, and empty framed plates for certificates that do not
// exist yet): no words, dates, logos, names or award names anywhere, because nothing here may be invented.
//
// Cost: the whole set is baked into five meshes (gold, painted parts, a soft contact shadow, glass sheen, warm glow),
// so five draw calls on every tier, no shadow map, no light, no refraction. The `detail` of the shapes follows the tier.
// Every self-lit term is multiplied by `fill` (room:fill), so the room is black when the walk lights are 0.
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, dot, float, length, mix, normalWorld, positionLocal, positionWorld, reflect, sin, smoothstep, uv, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { QualityTier } from '../../types';
import { HALL_SIZE } from '../layout';

type Level = ReturnType<typeof import('three/tsl').uniform<'float'>>;

const WALL_X = HALL_SIZE.width / 2; // side walls
const END_Z = -HALL_SIZE.depth / 2; // the end wall
type Kit = 'cups' | 'medals' | 'plates' | 'tall' | 'stand';

const COLOR = {
  velvet: 0x1d5a86,
  lacquer: 0x1a4a70,
  ivory: 0xf0e4c8,
  paper: 0xf4ecd8,
  ball: 0xd8601c,
  seam: 0x1c1008,
  ribbonRed: 0x2f86be,
  ribbonIvory: 0xf2e8d0,
  ribbonDeep: 0x1a5a88,
};

/** What a tier gets: segments round a cup, and whether the small extras are there at all. */
const DETAIL: Record<QualityTier, { seg: number; extras: boolean }> = {
  low: { seg: 6, extras: false },
  medium: { seg: 7, extras: true },
  high: { seg: 12, extras: true },
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

type Tint = 'gold' | 'silver';
/** Linear colours of the two metals. */
const METAL: Record<Tint, readonly [number, number, number]> = { gold: [1, 0.66, 0.05], silver: [0.78, 0.82, 0.9] };
type Rot = readonly [number, number, number];
type Scl = readonly [number, number, number];
const NO_ROT: Rot = [0, 0, 0];
const ONE: Scl = [1, 1, 1];

/** Collects shapes in a case's own frame (origin on the floor at the back, +z toward the aisle) and bakes them into the hall. */
class Sink {
  gold: THREE.BufferGeometry[] = [];
  paint: THREE.BufferGeometry[] = [];
  glass: THREE.BufferGeometry[] = [];
  glow: THREE.BufferGeometry[] = [];
  shade: THREE.BufferGeometry[] = [];
  place = new THREE.Matrix4();

  private bake(g: THREE.BufferGeometry, x: number, y: number, z: number, rot: Rot, scl: Scl): THREE.BufferGeometry {
    _e.set(rot[0], rot[1], rot[2]);
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(scl[0], scl[1], scl[2]);
    _m.compose(_p, _q, _s).premultiply(this.place);
    const out = g.index ? g.toNonIndexed() : g.clone();
    out.applyMatrix4(_m);
    return out;
  }
  /** Gold (or silver) metal; the colour rides in the vertex colour times the shape's baked occlusion, if it has any. */
  addGold(g: THREE.BufferGeometry, x: number, y: number, z: number, rot: Rot = NO_ROT, scl: Scl = ONE, tint: Tint = 'gold'): void {
    this.gold.push(this.tinted(this.bake(g, x, y, z, rot, scl), METAL[tint]));
  }
  addPaint(g: THREE.BufferGeometry, hex: number, x: number, y: number, z: number, rot: Rot = NO_ROT, scl: Scl = ONE): void {
    const c = new THREE.Color(hex);
    this.paint.push(this.tinted(this.bake(g, x, y, z, rot, scl), [c.r, c.g, c.b]));
  }
  private tinted(out: THREE.BufferGeometry, c: readonly [number, number, number]): THREE.BufferGeometry {
    const n = out.attributes.position!.count;
    const ao = out.attributes.color;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = ao ? ao.getX(i) : 1;
      a.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
    }
    out.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return out;
  }
  addGlass(g: THREE.BufferGeometry, x: number, y: number, z: number, rot: Rot, scl: Scl): void {
    this.glass.push(this.bake(g, x, y, z, rot, scl));
  }
  addShade(g: THREE.BufferGeometry, x: number, y: number, z: number, rot: Rot): void {
    this.shade.push(this.bake(g, x, y, z, rot, ONE));
  }
  addGlow(g: THREE.BufferGeometry, x: number, y: number, z: number, rot: Rot = NO_ROT, k = 1, disc = false): void {
    const out = this.bake(g, x, y, z, rot, ONE);
    // The strength of this quad rides in its vertex colour (a grey), read by the glow material.
    out.setAttribute('color', new THREE.BufferAttribute(glowColours(out.attributes.position!.count, k, disc), 3));
    this.glow.push(out);
  }
}

// Own lathe and star prism: LatheGeometry and ExtrudeGeometry would drag more of three into the shared scene chunk.
function latheOf(pts: Array<[number, number]>, seg: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * Math.PI * 2;
    for (const [r, y] of pts) pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
  }
  const n = pts.length;
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      const b = (j + 1) * n + i;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A five-point star of radius 1, `depth` thick in z, flat-shaded. */
function starPrism(depth: number): THREE.BufferGeometry {
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 1 : 0.42;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    ring.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => pos.push(...a, ...b, ...c);
  for (let i = 0; i < 10; i++) {
    const [x0, y0] = ring[i]!;
    const [x1, y1] = ring[(i + 1) % 10]!;
    tri([0, 0, depth], [x0, y0, depth], [x1, y1, depth]);
    tri([0, 0, 0], [x1, y1, 0], [x0, y0, 0]);
    tri([x0, y0, 0], [x1, y1, 0], [x1, y1, depth]);
    tri([x0, y0, 0], [x1, y1, depth], [x0, y0, depth]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.computeVertexNormals();
  return g;
}

function glowColours(n: number, k: number, disc: boolean): Float32Array {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([k, disc ? 1 : 0, 0], i * 3);
  return a;
}

// ---- Shapes, built once per set --------------------------------------------------------------------------------
function shapes(seg: number) {
  const lathe = (pts: Array<[number, number]>) => latheOf(pts, seg);
  // A cup of height 1: foot, stem with a knob, a bowl that flares to the rim, hollow inside.
  const cup = lathe([[0.001, 0], [0.3, 0], [0.3, 0.035], [0.24, 0.06], [0.1, 0.11], [0.06, 0.16], [0.06, 0.3], [0.12, 0.35], [0.06, 0.4], [0.07, 0.5], [0.22, 0.6], [0.31, 0.78], [0.33, 0.97], [0.29, 0.98], [0.27, 0.9], [0.001, 0.62]]);
  const handle = new THREE.TorusGeometry(0.15, 0.022, 4, Math.max(6, seg - 4), Math.PI);
  const star = starPrism(0.16);
  return {
    cup,
    handle,
    star,
    box: new THREE.BoxGeometry(1, 1, 1),
    disc: new THREE.CylinderGeometry(1, 1, 1, seg),
    stem: new THREE.CylinderGeometry(1, 1, 1, Math.max(6, seg - 4)),
    ball: new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4)),
    ring: new THREE.TorusGeometry(1, 0.05, 4, seg + 4),
    plane: new THREE.PlaneGeometry(1, 1),
    crest: new THREE.CylinderGeometry(1, 1, 1, seg + 8),
  };
}
type Shapes = ReturnType<typeof shapes>;

interface CaseSpec {
  kit: Kit;
  /** Length along the wall, depth, height of the red base, height of the glass, and which sides are glass. */
  length: number;
  depth: number;
  base: number;
  glassH: number;
  sides: boolean;
}

const SPEC: Record<Kit, CaseSpec> = {
  cups: { kit: 'cups', length: 3.4, depth: 0.85, base: 0.7, glassH: 2.35, sides: false },
  medals: { kit: 'medals', length: 3.4, depth: 0.85, base: 0.7, glassH: 2.35, sides: false },
  plates: { kit: 'plates', length: 3.4, depth: 0.85, base: 0.7, glassH: 2.35, sides: false },
  tall: { kit: 'tall', length: 2.0, depth: 0.85, base: 0.7, glassH: 2.35, sides: false },
  stand: { kit: 'stand', length: 0.8, depth: 0.8, base: 0.62, glassH: 0.66, sides: true },
};

// ---- A case: shell, then what is inside it -----------------------------------------------------------------------
function shell(S: Sink, sh: Shapes, c: CaseSpec): void {
  const { length: L, depth: D, base: B, glassH: G } = c;
  const top = B + G;
  const H = top + 0.3;
  const hl = L / 2;
  const box = sh.box;
  // The red lacquer base with gold skirting, a gold top moulding and raised gold panels on its front.
  S.addPaint(box, COLOR.lacquer, 0, B / 2, D / 2, NO_ROT, [L + 0.02, B, D + 0.02]);
  S.addGold(box, 0, 0.045, D / 2, NO_ROT, [L + 0.1, 0.09, D + 0.1]);
  S.addGold(box, 0, B - 0.03, D / 2, NO_ROT, [L + 0.1, 0.07, D + 0.1]);
  const panels = Math.max(1, Math.round(L / 1.1));
  const pw = (L - 0.3) / panels - 0.12;
  for (let i = 0; i < panels; i++) {
    const x = -hl + 0.15 + ((i + 0.5) * (L - 0.3)) / panels;
    for (const [sx, sy, w, h] of [[0, 0.17, pw, 0.025], [0, -0.17, pw, 0.025], [-pw / 2, 0, 0.025, 0.36], [pw / 2, 0, 0.025, 0.36]] as const) {
      S.addGold(box, x + sx, B * 0.5 + 0.02 + sy * 0.55, D + 0.02, NO_ROT, [w, h, 0.03]);
    }
  }
  // Four gold posts and the rails at the sill and under the cornice.
  for (const sx of [-1, 1]) {
    for (const z of [0.05, D - 0.05]) S.addGold(box, sx * (hl - 0.05), B + G / 2, z, NO_ROT, [0.1, G, 0.1]);
  }
  S.addGold(box, 0, B + 0.05, D - 0.05, NO_ROT, [L, 0.1, 0.1]);
  S.addGold(box, 0, top - 0.04, D - 0.05, NO_ROT, [L, 0.09, 0.1]);
  if (c.sides) {
    S.addGold(box, 0, B + 0.05, 0.05, NO_ROT, [L, 0.1, 0.1]);
    S.addGold(box, 0, top - 0.04, 0.05, NO_ROT, [L, 0.09, 0.1]);
    for (const sx of [-1, 1]) {
      S.addGold(box, sx * (hl - 0.05), B + 0.05, D / 2, NO_ROT, [0.1, 0.1, D]);
      S.addGold(box, sx * (hl - 0.05), top - 0.04, D / 2, NO_ROT, [0.1, 0.09, D]);
    }
  }
  // Cornice: dark red lacquer steps between thin bright gold mouldings, so the gold stays a line of light, not a slab.
  S.addGold(box, 0, top + 0.012, D / 2, NO_ROT, [L + 0.2, 0.03, D + 0.18]);
  S.addPaint(box, COLOR.lacquer, 0, top + 0.09, D / 2, NO_ROT, [L + 0.14, 0.13, D + 0.12]);
  S.addGold(box, 0, top + 0.17, D / 2, NO_ROT, [L + 0.22, 0.03, D + 0.2]);
  S.addPaint(box, COLOR.lacquer, 0, top + 0.225, D / 2, NO_ROT, [L + 0.1, 0.08, D + 0.08]);
  S.addGold(box, 0, H - 0.015, D / 2, NO_ROT, [L + 0.24, 0.035, D + 0.22]);
  S.addGold(box, 0, top + 0.09, D + 0.062, NO_ROT, [L * 0.5, 0.05, 0.012]);
  // Inside: velvet floor, back, ceiling and closed ends (glass ends for a stand), gold piping on the back.
  S.addPaint(box, COLOR.velvet, 0, B + 0.01, D / 2, NO_ROT, [L - 0.1, 0.02, D - 0.08]);
  S.addPaint(box, COLOR.velvet, 0, B + G / 2, 0.025, NO_ROT, [L - 0.1, G, 0.03]);
  S.addPaint(box, COLOR.velvet, 0, top - 0.01, D / 2, NO_ROT, [L - 0.1, 0.02, D - 0.08]);
  if (!c.sides) {
    for (const sx of [-1, 1]) S.addPaint(box, COLOR.velvet, sx * (hl - 0.06), B + G / 2, D / 2, NO_ROT, [0.03, G, D - 0.08]);
    for (let x = -hl + 0.55; x < hl - 0.3; x += 0.85) S.addGold(box, x, B + G / 2, 0.05, NO_ROT, [0.014, G - 0.05, 0.012]);
  }
  // Glass: a simple sheen in front (and on the ends of a stand).
  S.addGlass(sh.plane, 0, B + G / 2, D - 0.045, NO_ROT, [L - 0.14, G - 0.05, 1]);
  if (c.sides) {
    for (const sx of [-1, 1]) S.addGlass(sh.plane, sx * (hl - 0.05), B + G / 2, D / 2, [0, (sx * Math.PI) / 2, 0], [D - 0.14, G - 0.05, 1]);
  }
}

/** Blender's shapes (public/assets/hall/trophies.glb), cleaned: position, normal, uv and a grey baked occlusion in `color`. */
export interface Trophies {
  cup: THREE.BufferGeometry;
  star: THREE.BufferGeometry;
  medal: THREE.BufferGeometry;
  ribbon: THREE.BufferGeometry;
}

/** A cup of height h standing on y. Blender's when it came in, the coded lathe otherwise. */
function cup(S: Sink, sh: Shapes, T: Trophies | null, x: number, y: number, z: number, h: number, tint: Tint = 'gold'): void {
  if (T) {
    S.addGold(T.cup, x, y, z, NO_ROT, [h, h, h], tint);
    return;
  }
  S.addGold(sh.cup, x, y, z, NO_ROT, [h, h, h], tint);
  for (const s of [-1, 1]) S.addGold(sh.handle, x + s * 0.33 * h, y + 0.68 * h, z, [0, 0, (-s * Math.PI) / 2], [h, h, h], tint);
}
function marble(S: Sink, sh: Shapes, x: number, y: number, z: number, w: number, h: number): void {
  S.addPaint(sh.box, COLOR.ivory, x, y + h / 2, z, NO_ROT, [w, h, w]);
  S.addGold(sh.box, x, y + h - 0.012, z, NO_ROT, [w + 0.03, 0.024, w + 0.03]);
  S.addGold(sh.box, x, y + 0.02, z, NO_ROT, [w + 0.04, 0.04, w + 0.04]);
}
/** A star trophy of height h: star on a stem on a round foot. */
function starTrophy(S: Sink, sh: Shapes, T: Trophies | null, x: number, y: number, z: number, h: number, tint: Tint = 'gold'): void {
  if (T) {
    S.addGold(T.star, x, y, z, NO_ROT, [h / 0.62, h / 0.62, h / 0.62], tint);
    return;
  }
  S.addGold(sh.disc, x, y + 0.02 * h, z, NO_ROT, [0.2 * h, 0.04 * h, 0.2 * h], tint);
  S.addGold(sh.stem, x, y + 0.25 * h, z, NO_ROT, [0.035 * h, 0.5 * h, 0.035 * h], tint);
  S.addGold(sh.star, x, y + 0.66 * h, z - 0.04 * h, NO_ROT, [0.32 * h, 0.32 * h, 0.5 * h], tint);
}
/** A medal of diameter d with its ribbon going up from the loop, its centre at y. */
function medal(S: Sink, sh: Shapes, T: Trophies | null, x: number, y: number, z: number, d: number, tint: Tint, ribbon: number): void {
  if (T) {
    S.addGold(T.medal, x, y, z, NO_ROT, [d, d, d], tint);
    S.addPaint(T.ribbon, ribbon, x, y, z, NO_ROT, [d, d, d]);
    return;
  }
  const lean = Math.atan(0.3 / 1.7);
  for (const s of [-1, 1]) S.addPaint(sh.box, ribbon, x + s * 0.15 * d, y + 1.45 * d, z + 0.03 * d, [0, 0, -s * lean], [0.16 * d, 1.75 * d, 0.012 * d]);
  S.addGold(sh.disc, x, y, z, [Math.PI / 2, 0, 0], [0.5 * d, 0.1 * d, 0.5 * d], tint);
  S.addGold(sh.disc, x, y, z + 0.05 * d, [Math.PI / 2, 0, 0], [0.38 * d, 0.06 * d, 0.38 * d], tint);
}
function gameBall(S: Sink, sh: Shapes, x: number, y: number, z: number, r: number): void {
  // On a gold cradle: a foot, a stem and a ring the ball sits in. Black seams in two great circles and two curves.
  S.addGold(sh.disc, x, y + 0.02, z, NO_ROT, [r * 0.8, 0.04, r * 0.8]);
  S.addGold(sh.stem, x, y + 0.1, z, NO_ROT, [0.03, 0.14, 0.03]);
  S.addGold(sh.ring, x, y + 0.16 + 0.02, z, [Math.PI / 2, 0, 0], [r * 0.7, r * 0.7, r * 0.7 * 1.2]);
  const cy = y + 0.16 + r * 0.82;
  S.addPaint(sh.ball, COLOR.ball, x, cy, z, NO_ROT, [r, r, r]);
  S.addPaint(sh.ring, COLOR.seam, x, cy, z, [Math.PI / 2, 0, 0], [r * 1.005, r * 1.005, r * 0.16]);
  S.addPaint(sh.ring, COLOR.seam, x, cy, z, NO_ROT, [r * 1.005, r * 1.005, r * 0.16]);
  for (const s of [-1, 1]) {
    const off = r * 0.52;
    const rr = Math.sqrt(r * r - off * off);
    S.addPaint(sh.ring, COLOR.seam, x + s * off, cy, z, [0, Math.PI / 2, 0], [rr * 1.01, rr * 1.01, r * 0.16]);
  }
}
/** An empty framed plate: gold frame, a plain cream mat. Ready for a certificate; nothing printed on it. */
function plate(S: Sink, sh: Shapes, x: number, y: number, z: number, w: number, h: number): void {
  const t = 0.05;
  S.addGold(sh.box, x, y + h / 2 - t / 2, z, NO_ROT, [w, t, 0.05]);
  S.addGold(sh.box, x, y - h / 2 + t / 2, z, NO_ROT, [w, t, 0.05]);
  S.addGold(sh.box, x - w / 2 + t / 2, y, z, NO_ROT, [t, h - 2 * t, 0.05]);
  S.addGold(sh.box, x + w / 2 - t / 2, y, z, NO_ROT, [t, h - 2 * t, 0.05]);
  S.addPaint(sh.box, COLOR.paper, x, y, z - 0.008, NO_ROT, [w - 2 * t, h - 2 * t, 0.012]);
  const m = 0.04;
  S.addGold(sh.box, x, y + (h - 2 * t) / 2 - m, z + 0.004, NO_ROT, [w - 2 * t - 2 * m, 0.008, 0.012]);
  S.addGold(sh.box, x, y - (h - 2 * t) / 2 + m, z + 0.004, NO_ROT, [w - 2 * t - 2 * m, 0.008, 0.012]);
  S.addGold(sh.box, x - (w - 2 * t) / 2 + m, y, z + 0.004, NO_ROT, [0.008, h - 2 * t - 2 * m, 0.012]);
  S.addGold(sh.box, x + (w - 2 * t) / 2 - m, y, z + 0.004, NO_ROT, [0.008, h - 2 * t - 2 * m, 0.012]);
}

/** What stands in a case: one hero, two smaller things. */
/** `T` shapes the heroes; `Ts` the smaller things (null: coded, which is cheaper: medium tier). */
function fillCase(S: Sink, sh: Shapes, T: Trophies | null, Ts: Trophies | null, c: CaseSpec): void {
  const { depth: D, base: B, length: L } = c;
  const z = D * 0.5;
  const f = B + 0.02;
  const side = L * 0.34;
  switch (c.kit) {
    case 'cups': {
      marble(S, sh, 0, f, z, 0.7, 0.3);
      cup(S, sh, T, 0, f + 0.3, z, 1.5);
      marble(S, sh, -side, f, z, 0.46, 0.22);
      starTrophy(S, sh, Ts, -side, f + 0.22, z, 0.8, 'silver');
      marble(S, sh, side, f, z, 0.46, 0.22);
      cup(S, sh, Ts, side, f + 0.22, z, 0.82, 'silver');
      break;
    }
    case 'medals': {
      marble(S, sh, 0, f, z, 0.62, 0.5);
      gameBall(S, sh, 0, f + 0.5, z, 0.22);
      medal(S, sh, Ts, -side, f + 1.2, 0.14, 0.46, 'gold', COLOR.ribbonRed);
      medal(S, sh, Ts, side, f + 1.2, 0.14, 0.46, 'silver', COLOR.ribbonDeep);
      marble(S, sh, -side, f, z, 0.4, 0.16);
      starTrophy(S, sh, Ts, -side, f + 0.16, z + 0.05, 0.5, 'gold');
      marble(S, sh, side, f, z, 0.4, 0.16);
      cup(S, sh, Ts, side, f + 0.16, z + 0.05, 0.5, 'gold');
      break;
    }
    case 'plates': {
      for (let i = 0; i < 3; i++) plate(S, sh, (i - 1) * 0.95, f + 1.62, 0.09, 0.82, 0.62);
      plate(S, sh, -0.5, f + 0.86, 0.09, 0.82, 0.62);
      plate(S, sh, 0.5, f + 0.86, 0.09, 0.82, 0.62);
      for (const s of [-1, 1]) {
        marble(S, sh, s * side * 1.05, f, z, 0.34, 0.18);
        cup(S, sh, Ts, s * side * 1.05, f + 0.18, z, 0.55, s < 0 ? 'gold' : 'silver');
      }
      break;
    }
    case 'tall': {
      marble(S, sh, 0, f, z, 0.62, 0.3);
      cup(S, sh, T, 0, f + 0.3, z, 1.45);
      for (const s of [-1, 1]) medal(S, sh, T, s * side * 1.1, f + 1.25, 0.14, 0.34, s < 0 ? 'gold' : 'silver', s < 0 ? COLOR.ribbonRed : COLOR.ribbonDeep);
      break;
    }
    case 'stand': {
      marble(S, sh, 0, f, z, 0.34, 0.14);
      cup(S, sh, T, 0, f + 0.14, z, 0.52);
      break;
    }
  }
}

/** The warm light of one case: a lamp strip under the cornice, a halo on the velvet, a clean pool on the floor. */
function glow(S: Sink, c: CaseSpec): void {
  const { length: L, depth: D, base: B, glassH: G } = c;
  const top = B + G;
  const sized = (w: number, h: number) => new THREE.PlaneGeometry(w, h);
  S.addGlow(sized(L * 0.7, 0.2), 0, top - 0.12, D - 0.1, NO_ROT, 0.7);
  S.addGlow(sized(L, G * 0.95), 0, B + G * 0.55, 0.06, NO_ROT, 0.3);
  // Contact shadow: a soft dark rectangle under and a little round the case, so it stands on the floor.
  S.addShade(sized(L + 0.5, D + 0.55), 0, 0.018, D / 2 + 0.12, [-Math.PI / 2, 0, 0]);
  if (!c.sides) S.addGlow(sized(L * 0.9, 1.4), 0, 0.03, D + 0.75, [-Math.PI / 2, 0, 0], 0.14, true);
}

export interface CasesOptions {
  tier: QualityTier;
  fill: Level;
  /** Blender's shapes, when they came in time; null builds the coded ones. */
  trophies: Trophies | null;
}

/** The bays between the column pairs, front to back (columns at z = 12, 6, 0, -6, -12). One case in each, on both walls. */
export const BAYS: readonly number[] = [9, 3, -3, -9];
/** Every case is drawn at this scale: quiet furniture on the walls, not the subject. */
export const CASE_SCALE = 0.8;
/** Pre-scale length along the wall (2.9 m drawn, in a 4.5 m bay). */
const CASE_LENGTH = 3.6;
/** Where the back of a case stands off the wall: about 0.8 m of daylight behind it, chosen by projecting through the end camera (whole case visible past the pillars, front well behind the pillars' inner face at x = 4.25). */
const WALL_GAP = 1.5;
/** Which kit stands in each bay, front to back. The plates are the case ready for certificates; the walk-in passes it early. */
const LEFT_KITS: readonly Kit[] = ['cups', 'plates', 'medals', 'cups'];
const RIGHT_KITS: readonly Kit[] = ['medals', 'cups', 'cups', 'medals'];
/** Left out: small stands at the carpet edge, and tall cases on the end wall. The code stays for later. */
const STANDS = false;
const END_CASES = false;

/** Builds the cases. The group is added to the hall; nothing in it is pickable. */
export function buildCases({ tier, fill, trophies }: CasesOptions): THREE.Group {
  const detail = DETAIL[tier];
  const sh = shapes(detail.seg);
  const S = new Sink();
  const T = tier === 'low' ? null : trophies;
  const putCase = (kit: Kit, length: number | null, x: number, z: number, rotY: number): void => {
    const c = length === null ? SPEC[kit] : { ...SPEC[kit], length };
    S.place.makeRotationY(rotY).scale(new THREE.Vector3(CASE_SCALE, CASE_SCALE, CASE_SCALE)).setPosition(x, 0, z);
    shell(S, sh, c);
    fillCase(S, sh, T, tier === 'high' ? T : null, c);
    glow(S, c);
  };
  // Standing off the side walls (WALL_GAP), exactly parallel (no turn), centred in their bays, mirrored left and right.
  BAYS.forEach((z, i) => {
    putCase(RIGHT_KITS[i]!, CASE_LENGTH, WALL_X - WALL_GAP, z, -Math.PI / 2);
    putCase(LEFT_KITS[i]!, CASE_LENGTH, -WALL_X + WALL_GAP, z, Math.PI / 2);
  });
  if (END_CASES) for (const x of [-6.2, 6.2]) putCase('tall', null, x, END_Z + 0.11, 0);
  if (STANDS) for (const x of [-2.2, 2.2]) putCase('stand', null, x, -11.4, 0);

  // The hall's own light, all additive and all scaled by room:fill: gold washers on the walls between the columns, a
  // glowing line along each cornice, a cove on the vault.
  S.place.identity();
  for (const sx of [-1, 1]) {
    for (const z of [9, 3, -3, -9, -15]) S.addGlow(new THREE.PlaneGeometry(2.6, 6.4), sx * (WALL_X - 0.02), 4.6, z, [0, Math.PI / 2, 0], 0.3);
    S.addGlow(new THREE.PlaneGeometry(HALL_SIZE.depth, 1.0), sx * (WALL_X - 0.05), 9.45, 0, [0, Math.PI / 2, 0], 0.3);
    S.addGlow(new THREE.PlaneGeometry(2.0, 34).rotateX(-Math.PI / 2).rotateZ(sx * 0.95).translate(sx * 5.5, 10.0, 0), 0, 0, 0, NO_ROT, 0.2);
  }

  const group = new THREE.Group();
  group.name = 'cases';
  const lit = (g: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(g, false)!;

  // Metal: gold and silver as vertex colour. No environment map, so the shine is made here: a reflection direction picks a
  // dark-to-bright gradient (bright above, where the lamps are), two lamp streaks, a hot spot and a bright rim.
  const metalMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.28, metalness: 1, vertexColors: true });
  {
    const view = positionWorld.sub(cameraPosition).normalize();
    const refl = reflect(view, normalWorld);
    const up = smoothstep(-0.25, 0.85, refl.y);
    const base = up.pow(2.2).mul(0.5).add(0.06);
    const streaks = smoothstep(0.9, 0.97, sin(refl.y.mul(8).add(refl.x.mul(3)).add(refl.z.mul(2)))).mul(smoothstep(0, 0.5, refl.y)).mul(1.0);
    const hot = dot(refl, vec3(0, 0.55, 0.83).normalize()).max(0).pow(44).mul(1.5);
    const rim = float(1).sub(dot(normalWorld, view.negate()).clamp(0, 1)).pow(3).mul(0.5);
    const lamp = smoothstep(0.3, 3.2, positionWorld.y).mul(0.5).add(0.6);
    const env = base.add(streaks).add(hot).add(rim);
    // Gold only (silver has no red-over-blue): the dark side of the gradient is deep amber, never olive.
    const goldness = smoothstep(0.3, 0.8, vertexColor().x.sub(vertexColor().z));
    const amber = vec3(0.38, 0.16, 0.0).mul(float(1).sub(env.clamp(0, 1))).mul(goldness);
    metalMat.emissiveNode = vertexColor().mul(env).add(amber).mul(lamp).mul(fill.mul(0.95)).min(0.8) as never;
  }
  const metalMesh = new THREE.Mesh(lit(S.gold), metalMat);
  // Everything painted: velvet, lacquer, ivory, ribbons, the ball. Warmer toward the top, where the lamp is.
  const paintMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0, vertexColors: true });
  const lampGrad = smoothstep(0.5, 3.2, positionLocal.y).mul(0.55).add(0.45);
  paintMat.emissiveNode = vertexColor().mul(vec3(1, 0.62, 0.34)).mul(lampGrad).mul(fill.mul(1.5)) as never;
  const paintMesh = new THREE.Mesh(lit(S.paint), paintMat);

  // Glass: no refraction. Two soft diagonal bands and a faint tint, added over what is behind.
  const glassMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  glassMat.fog = false;
  const diag = uv().x.mul(0.9).add(uv().y.mul(0.75));
  const band = (at: number, w: number) => float(1).sub(smoothstep(0, w, abs(diag.sub(at))));
  glassMat.colorNode = vec3(1, 0.86, 0.62) as never;
  glassMat.opacityNode = band(0.62, 0.04).mul(0.08).add(band(0.86, 0.12).mul(0.04)).add(0.015).mul(fill) as never;
  const glassMesh = new THREE.Mesh(lit(S.glass), glassMat);
  glassMesh.renderOrder = 2;

  // Warm light: a soft radial, or a clean disc for the floor pools (vertex colour: x strength, y disc).
  const glowMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  glowMat.fog = false;
  const d = length(uv().sub(0.5));
  const soft = float(1).sub(smoothstep(0.05, 0.5, d)).pow(1.5);
  const disc = float(1).sub(smoothstep(0.3, 0.5, d));
  glowMat.colorNode = vec3(1, 0.46, 0.1) as never;
  glowMat.opacityNode = mix(soft, disc, vertexColor().y).mul(0.55).mul(vertexColor().x).mul(fill) as never;
  // Contact shadow: plain alpha black, soft on all four edges, drawn before the glow.
  const shadeMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: 0x000000 });
  shadeMat.fog = false;
  const edge = (t: ReturnType<typeof uv>['x']) => float(1).sub(smoothstep(0.2, 0.5, abs(t.sub(0.5))));
  shadeMat.opacityNode = edge(uv().x).mul(edge(uv().y)).mul(0.5).mul(fill) as never;
  const shadeMesh = new THREE.Mesh(lit(S.shade), shadeMat);
  shadeMesh.name = 'case-shadow';
  shadeMesh.renderOrder = 0;
  const glowMesh = new THREE.Mesh(lit(S.glow), glowMat);
  glowMesh.renderOrder = 1;

  for (const m of [metalMesh, paintMesh, shadeMesh, glassMesh, glowMesh]) {
    m.frustumCulled = false;
    group.add(m);
  }
  for (const g of [...S.gold, ...S.paint, ...S.glass, ...S.glow, ...S.shade]) g.dispose();
  for (const g of Object.values(sh)) g.dispose();
  return group;
}
