// The bowl (M5-C): two tiers of seats as one merged mesh, and its material, which paints the crowd. People are
// drawn by the shader (a head and shoulders in every seat, by the row's own radius), so the stands read full from
// every stop with no geometry; phone lights in lighting.ts sit on painted people.
import * as THREE from 'three/webgpu';
import {
  abs, atan, attribute, clamp, cos, float, floor, fract, length, max, mix, mod, positionWorld, sin, smoothstep, step, uniform, vec2, vec3,
} from 'three/tsl';
import {
  AISLE, bowlOuterR, CUT, FASCIA, HOOP_SIGHT, inTunnel, tunnelRotY, LOWER, ovalAt, ovalValue, rowCutLimit, rowR, rowTread, TUNNELS, UPPER,
  headingVec, OVAL_LONGER, type BowlPart, type TunnelSpot,
} from './courtLayout';
import { COURT_LOOK as L } from './look';
import type { RevealUniforms } from './revealNodes';

type N = ReturnType<typeof float>;
const col = (c: readonly [number, number, number]): N => vec3(c[0], c[1], c[2]) as unknown as N;
const STEP_DEG = 3.75;
/** Height above the seat the painted people reach, and the rows a person can hide behind (lower bowl: 3). */
const PERSON_H = 0.95;
/** A ring's mean radius is its side radius plus this (the semi-axes are r and r + 3.5). */
const OVAL_MEAN = 3.5 / 2;

type P3 = [number, number, number];

/** A tunnel's frame: the corridor's centre line is `across` = 0, positive `along` runs on into the corridor. */
function frameOf(p: P3, t: TunnelSpot): { across: number; along: number } {
  return inTunnel(t, p[0], p[2]);
}

/** The part of a convex polygon where `f` is not negative (Sutherland-Hodgman); `f` is linear in the point, so the cuts are exact. */
function clip(poly: P3[], f: (p: P3) => number): P3[] {
  const out: P3[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as P3;
    const b = poly[(i + 1) % poly.length] as P3;
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) {
      const k = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
    }
  }
  return out;
}

/** The polygon with every tunnel's gap taken out: what is left of it on either side, and in front of the gap. */
function outsideGaps(poly: P3[], limit: number): P3[][] {
  let pieces: P3[][] = [poly];
  for (const t of TUNNELS) {
    const next: P3[][] = [];
    for (const q of pieces) {
      const w = CUT.halfW;
      const parts = [
        clip(q, (p) => -w - frameOf(p, t).across),
        clip(q, (p) => frameOf(p, t).across - w),
        clip(clip(clip(q, (p) => -CUT.front - frameOf(p, t).along), (p) => frameOf(p, t).across + w), (p) => w - frameOf(p, t).across),
      ];
      // A row that runs on over the tunnel (row 6) is cut only in front of the face: what lies behind it stays.
      if (Number.isFinite(limit)) parts.push(clip(clip(clip(q, (p) => frameOf(p, t).along - limit), (p) => frameOf(p, t).across + w), (p) => w - frameOf(p, t).across));
      for (const part of parts) if (part.length >= 3) next.push(part);
    }
    pieces = next;
  }
  return pieces;
}

class Mesher {
  pos: number[] = [];
  part: number[] = [];
  index: number[] = [];

  private at(r: number, deg: number, y: number): P3 {
    const o = ovalAt(r, deg);
    return [o.x, y, o.z];
  }

  /** A band between two heights (a riser or wall) facing the centre; `cut` takes the tunnels' gaps out of it. */
  band(r: number, y0: number, y1: number, a0: number, a1: number, part: number, cut = -Infinity): void {
    const n = Math.max(1, Math.ceil((a1 - a0) / STEP_DEG));
    for (let k = 0; k < n; k++) {
      const s = a0 + ((a1 - a0) * k) / n;
      const e = a0 + ((a1 - a0) * (k + 1)) / n;
      this.quad(this.at(r, s, y0), this.at(r, e, y0), this.at(r, e, y1), this.at(r, s, y1), part, cut);
    }
  }

  /** A flat ring between two radii (a tread) facing up. */
  ring(r0: number, r1: number, y: number, a0: number, a1: number, part: number, cut = -Infinity): void {
    const n = Math.max(1, Math.ceil((a1 - a0) / STEP_DEG));
    for (let k = 0; k < n; k++) {
      const s = a0 + ((a1 - a0) * k) / n;
      const e = a0 + ((a1 - a0) * (k + 1)) / n;
      this.quad(this.at(r0, s, y), this.at(r1, s, y), this.at(r1, e, y), this.at(r0, e, y), part, cut);
    }
  }

  /** Corners in order; the winding is flipped when the face would point away from the way it should (inward for bands, up for rings). */
  private quad(a: P3, b: P3, c: P3, d: P3, part: number, cut: number): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const horizontal = Math.abs(n[1]!) > Math.abs(n[0]!) + Math.abs(n[2]!);
    // Wanted: up for a tread, toward the centre for a riser.
    const want = horizontal ? n[1]! < 0 : n[0]! * a[0] + n[2]! * a[2] > 0;
    const poly: P3[] = want ? [a, d, c, b] : [a, b, c, d];
    for (const piece of cut > -Infinity ? outsideGaps(poly, cut) : [poly]) {
      const base = this.pos.length / 3;
      for (const p of piece) {
        this.pos.push(p[0], p[1], p[2]);
        this.part.push(part);
      }
      for (let k = 1; k < piece.length - 1; k++) this.index.push(base, base + k, base + k + 1);
    }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return g;
  }
}

function seats(m: Mesher, p: BowlPart, part: number): void {
  for (let i = 0; i < p.rows; i++) {
    const r = rowR(p, i);
    const below = i === 0 ? 0 : rowTread(p, i - 1);
    const cut = rowCutLimit(p, i);
    m.band(r, below, rowTread(p, i), -180, 180, part, cut);
    m.ring(r, r + p.depth, rowTread(p, i), -180, 180, part, cut);
  }
}

/** Both tiers, the concourse between them, the fascia and the dark back wall: one mesh, `aPart` 0 lower, 1 upper, 2 plain. */
export function bowlGeometry(): THREE.BufferGeometry {
  const m = new Mesher();
  seats(m, LOWER, 0);
  seats(m, UPPER, 1);
  const concourseY = FASCIA.from;
  m.ring(bowlOuterR(LOWER), FASCIA.r, concourseY, -180, 180, 2);
  m.band(FASCIA.r, concourseY, FASCIA.to, -180, 180, 2);
  // Under the upper bowl's first row, and the wall behind its last, going up into the dark.
  // Its first metre carries the top row's people (the same painted crowd), the rest is plain.
  const wallY = UPPER.y0 + UPPER.rows * UPPER.rise;
  m.band(bowlOuterR(UPPER), wallY, wallY + PERSON_H, -180, 180, 1);
  m.band(bowlOuterR(UPPER), wallY + PERSON_H, wallY + 4, -180, 180, 2);
  return m.geometry();
}

/**
 * Along a tunnel's gap wall (`across` = side * halfW), where the ring of side radius r crosses it: the `along` of that point.
 * Bisection on the ring's own equation, so the walls meet the seats exactly.
 */
export function alongAtWall(t: TunnelSpot, side: 1 | -1, r: number): number {
  const d = headingVec(t.heading);
  const perp = { x: -d.z, z: d.x };
  const across = side * CUT.halfW;
  const value = (along: number): number => ovalValue(r, t.x + perp.x * across + d.x * along, t.z + perp.z * across + d.z * along);
  let lo = -12; // on the visitor's side, inside the ring (below 0)
  let hi = 12;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (value(mid) < 0) lo = mid;
    else hi = mid;
  }
  return lo;
}

// --- The painted crowd ----------------------------------------------------------------------------

const hash = (v: unknown): N => fract(sin((v as N).mul(127.1).add(311.7)).mul(43758.5453) as never) as unknown as N;

/** A shirt colour from a 0..1 hash: mostly blue (the court's colour), some soft white, dark and red. */
export function shirtOf(h: N): N {
  const blue = col([0.25, 0.4, 1]);
  const white = col([0.62, 0.65, 0.75]);
  const dark = col([0.22, 0.24, 0.32]);
  const red = col([0.9, 0.3, 0.28]);
  const teal = col([0.62, 0.34, 0.16]); // orange, not teal: the floor lamps are warm and teal shirts read as a colour cast
  const gold = col([0.6, 0.48, 0.24]);
  const lilac = col([0.5, 0.4, 0.78]);
  const a = mix(mix(mix(blue, white, step(0.3, h)), dark, step(0.45, h)), red, step(0.6, h));
  return mix(mix(mix(a, teal, step(0.72, h)), gold, step(0.82, h)), lilac, step(0.91, h)) as unknown as N;
}

/**
 * The bowl's material: `crowd` (0 empty .. 1 full) fills the seats section by section like the phone lights do. Colours
 * are the full-house look; the house levels scale them (tagReveal in arena.ts), so the reveal still works.
 */
export interface Wash {
  x: number;
  z: number;
  rgb: readonly [number, number, number];
  /** The room's sign level uniform. */
  level: unknown;
}

export function bowlMaterial(u: RevealUniforms, washes: readonly Wash[] = []): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  const part = attribute('aPart', 'float') as unknown as N;
  mat.colorNode = crowdPaint(u, washes, part, null) as never;
  return mat;
}

/** Extra metres round a cut's aisle and the strip above its sign where nobody is painted, so nobody stands half cut by a wall, step or rail. */
export const HIDE = 0.7;

/** Where a painted person's cell is centred (the shader's own grid): its ring radius, the cell count and the centre on the floor plan. */
export function cellCentre(p: BowlPart, row: number, cell: number): { x: number; z: number; rj: number; cells: number } {
  const TAU = Math.PI * 2;
  const rj = p.r0 + (row + 0.5) * p.depth;
  const cells = Math.floor(((rj + OVAL_MEAN) * TAU) / L.crowd.spacing);
  const th = ((cell + 0.5 - (row % 2) * 0.5) / cells - 0.5) * TAU;
  const rho = 1 / Math.sqrt((Math.sin(th) / rj) ** 2 + (Math.cos(th) / (rj + OVAL_LONGER)) ** 2);
  return { x: rho * Math.sin(th), z: -rho * Math.cos(th), rj, cells };
}

/** The shader's geometric rule in doubles: a lower-bowl person at (cx, cz) in `row` is not painted (hoop stand, a cut's aisle, over a sign). */
export function geoHidden(row: number, cx: number, cz: number): boolean {
  if (Math.abs(cx) <= HOOP_SIGHT.halfX && Math.abs(cz) >= HOOP_SIGHT.minZ && row <= HOOP_SIGHT.rows - 0.5) return true;
  for (const t of TUNNELS) {
    const rot = tunnelRotY(t);
    const dx = cx - t.x;
    const dz = cz - t.z;
    const across = Math.abs(dx * Math.cos(rot) - dz * Math.sin(rot));
    const along = -(dx * Math.sin(rot) + dz * Math.cos(rot));
    if (across <= CUT.halfW + CUT.wall + AISLE.w + HIDE && along >= -CUT.front - HIDE && along <= AISLE.to + HIDE) return true;
    if (across <= CUT.halfW + CUT.wall + HIDE && along >= CUT.face - 0.4 - HIDE && along <= CUT.face + 1.9 + HIDE && Math.abs(row - 6) <= 0.5) return true;
  }
  return false;
}

/** Slow phase (radians) of the crowd's sway and brightness ripple; it wraps at 2 pi, so every use is the phase times a whole number; lighting.ts advances it, and it holds under reduced motion. */
export const swayPhase = uniform(0);

/**
 * One painted person by cell, row and tier (`upper` 0 or 1): the three hashes and `gate`, 1 where the person is there at the current
 * `crowd` level. Everything is decided by the person's own centre, so a person is whole or absent, and a phone light that asks the
 * same question with the same numbers is on a person who is painted.
 */
export function personOf(u: RevealUniforms, cell: N, row: N, upper: N): { h1: N; h2: N; h3: N; gate: N } {
  const pick = (a: number, b: number): N => mix(float(a), float(b), upper) as unknown as N;
  const rj = pick(LOWER.r0, UPPER.r0).add(row.add(0.5).mul(pick(LOWER.depth, UPPER.depth))) as unknown as N;
  const cells = floor(rj.add(OVAL_MEAN).mul(Math.PI * 2).div(L.crowd.spacing)) as unknown as N;
  const stagger = mod(row, 2) as unknown as N;
  const seed = cell.mul(1.37).add(row.mul(57.3)).add(upper.mul(13)) as unknown as N;
  const h1 = hash(seed);
  const h2 = hash(seed.add(7.7));
  const h3 = hash(seed.add(19.1));
  const thetaC = cell.add(0.5).sub(stagger.mul(0.5)).div(cells).sub(0.5).mul(Math.PI * 2) as unknown as N;
  const rho = float(1).div(sin(thetaC).div(rj).pow(2).add(cos(thetaC).div(rj.add(OVAL_LONGER)).pow(2)).sqrt()) as unknown as N;
  const cx = rho.mul(sin(thetaC)) as unknown as N;
  const cz = rho.mul(cos(thetaC)).negate() as unknown as N;
  // Nobody half hidden: none in a cut's aisle (beside its walls, with steps), none right above a sign, none in the low rows behind a
  // hoop's stand.
  let hidden: N = step(abs(cx), HOOP_SIGHT.halfX).mul(step(HOOP_SIGHT.minZ, abs(cz))).mul(step(row, HOOP_SIGHT.rows - 0.5)) as unknown as N;
  for (const t of TUNNELS) {
    const rot = tunnelRotY(t);
    const dx = cx.sub(t.x);
    const dz = cz.sub(t.z);
    const across = abs(dx.mul(Math.cos(rot)).sub(dz.mul(Math.sin(rot)))) as unknown as N;
    const along = dx.mul(Math.sin(rot)).add(dz.mul(Math.cos(rot))).negate() as unknown as N;
    const lane = step(across, CUT.halfW + CUT.wall + AISLE.w + HIDE).mul(step(-CUT.front - HIDE, along)).mul(step(along, AISLE.to + HIDE));
    const over = step(across, CUT.halfW + CUT.wall + HIDE).mul(step(CUT.face - 0.4 - HIDE, along)).mul(step(along, CUT.face + 1.9 + HIDE)).mul(step(abs(row.sub(6)), 0.5));
    hidden = max(hidden, max(lane, over)) as unknown as N;
  }
  hidden = hidden.mul(float(1).sub(upper)) as unknown as N;
  // Section of the person's centre, 0 front left .. 3 back left, like the reveal's house sections.
  const sx = step(0, cx) as unknown as N;
  const sec = sx.add(step(0, cz).mul(float(3).sub(sx.mul(2)))) as unknown as N;
  const thr = sec.add(h1.mul(0.9)).div(4).mul(0.9) as unknown as N;
  const fill = smoothstep(thr, thr.add(0.1), u.crowd) as unknown as N;
  const gate = step(0.04, h1).mul(float(1).sub(hidden)).mul(fill) as unknown as N;
  return { h1, h2, h3, gate };
}

/**
 * The painted crowd and the tunnels' wash, by world position. `part`: 0 lower tier, 1 upper, above 1.5 no people (coded bowl's
 * attribute). `seatBase`: the colour under the people (null: the coded bowl's flat seat colour). The Blender bowl passes its own seats,
 * darkened, so people fill the rows and the seats show only in the gaps.
 */
export function crowdPaint(u: RevealUniforms, washes: readonly Wash[], part: N, seatBase: N | null): N {
  const people = float(1).sub(step(1.5, part)) as unknown as N;
  const upper = clamp(part, 0, 1) as unknown as N;
  const pick = (a: number, b: number): N => mix(float(a), float(b), upper) as unknown as N;
  const base = pick(LOWER.y0, UPPER.y0);
  const rise = pick(LOWER.rise, UPPER.rise);
  const depth = pick(LOWER.depth, UPPER.depth);
  const r0 = pick(LOWER.r0, UPPER.r0);
  const y = positionWorld.y.add(0.004) as unknown as N;
  const theta = atan(positionWorld.x, positionWorld.z.negate()) as unknown as N;
  const t = y.sub(base).div(rise) as unknown as N;
  const rEff = length(vec2(positionWorld.x, positionWorld.z)) as unknown as N;
  const TAU = Math.PI * 2;

  const seat = seatBase ?? col(L.crowd.seat);
  let out: N = seat.mul(mix(float(1), hash(floor(t).mul(3.7).add(part)).mul(0.6).add(0.7), people)) as unknown as N;
  // From the back row a person can hide behind (j = 0) to the front one (3), so the nearer people paint last.
  for (let j = 0; j < 4; j++) {
    const rowF = floor(t.sub(1)).sub(j) as unknown as N;
    const valid = step(0, rowF).mul(step(rowF, 7)).mul(people) as unknown as N;
    const row = clamp(rowF, 0, 7) as unknown as N;
    const tread = base.add(row.add(1).mul(rise)) as unknown as N;
    const dy0 = y.sub(tread) as unknown as N;
    const inside = step(0, dy0).mul(step(dy0, PERSON_H)) as unknown as N;
    const rj = r0.add(row.add(0.5).mul(depth)) as unknown as N;
    // The rows are ovals: the number of people is the ring's mean radius, their width the radius where the fragment is.
    const cells = floor(rj.add(OVAL_MEAN).mul(TAU).div(L.crowd.spacing)) as unknown as N;
    const stagger = mod(row, 2) as unknown as N;
    const cellF = theta.div(TAU).add(0.5).mul(cells).add(stagger.mul(0.5)) as unknown as N;
    const cell = mod(floor(cellF), cells) as unknown as N;
    const local = cellF.sub(floor(cellF)).sub(0.5) as unknown as N;
    const who = personOf(u, cell, row, upper);
    const { h1, h2, h3 } = who;
    // Height and a slow sway per person: shoulders and head a few centimetres up or down, the head a little more. Time holds under reduced motion.
    const stand = h3.sub(0.5).mul(0.07).add(sin(swayPhase.add(h1.mul(40))).mul(0.008)) as unknown as N;
    const dy = dy0.sub(stand) as unknown as N;
    const dx = local.mul(rEff.mul(TAU).div(cells)) as unknown as N;
    const nod = sin(swayPhase.add(h2.mul(53))).mul(0.012) as unknown as N;
    const head = float(1).sub(smoothstep(0.1, 0.125, length(vec2(dx.add(nod), dy.sub(0.72).sub(nod.abs()))))) as unknown as N;
    const shoulders = float(0.25).sub(smoothstep(0.34, 0.6, dy).mul(0.14)) as unknown as N;
    const body = step(abs(dx), shoulders).mul(step(dy, 0.6)) as unknown as N;
    const here = valid.mul(inside).mul(who.gate).mul(head.max(body)) as unknown as N;
    // A shirt colour per person, and a little more light toward the top of the body.
    const tint = shirtOf(h3);
    const shirt = tint.mul(h2.mul(0.5).add(0.5).mul(L.crowd.shirt)).mul(dy.mul(0.9).add(0.5).clamp(0.4, 1)) as unknown as N;
    // Heads are skin, not shirt: a warm tone that varies person to person, so the rows do not read as one cut-out colour.
    const skin = mix(col([0.42, 0.26, 0.18]), col([0.88, 0.66, 0.5]), h2) as unknown as N;
    const headOnly = head.mul(float(1).sub(body)) as unknown as N;
    const paint = mix(shirt, skin.mul(L.crowd.shirt * 0.9), headOnly) as unknown as N;
    const ripple = sin(swayPhase.add(h1.mul(31)).add(theta.mul(6))).mul(0.07).add(1) as unknown as N;
    out = mix(out, paint.mul(ripple).mul(float(1).sub(upper.mul(0.35))), here) as unknown as N;
  }
  // A tunnel's light reaches in along the low front wall on both sides of its gap, in the room's colour, with the room's sign.
  const low = float(1).sub(smoothstep(0.6, 3.2, positionWorld.y)) as unknown as N;
  for (const w of washes) {
    const d = length(vec2(positionWorld.x.sub(w.x), positionWorld.z.sub(w.z)));
    // Only the first seats beside the cut and the front wall at its foot: none on the front wall further along.
    const k = float(1).sub(smoothstep(0.8, 4.5, d)).mul(low).mul(w.level as N).mul(0.18);
    out = out.add(vec3(w.rgb[0], w.rgb[1], w.rgb[2]).mul(k)) as unknown as N;
  }
  return out;
}
