// The bowl (M5-C): two tiers of seats as one merged mesh, and its material, which paints the crowd. People are
// drawn by the shader (a head and shoulders in every seat, by the row's own radius), so the stands read full from
// every stop with no geometry; cut-out figures and phone lights in lighting.ts stand in front for depth.
import * as THREE from 'three/webgpu';
import {
  abs, atan, attribute, clamp, float, floor, fract, length, mix, mod, positionWorld, sin, smoothstep, step, vec2, vec3,
} from 'three/tsl';
import {
  angleOf, bowlOuterR, CUT, FASCIA, LOWER, rowIsCut, rowR, rowTread, TUNNELS, UPPER, type BowlPart,
} from './courtLayout';
import { COURT_LOOK as L } from './look';
import type { RevealUniforms } from './revealNodes';

type N = ReturnType<typeof float>;
const col = (c: readonly [number, number, number]): N => vec3(c[0], c[1], c[2]) as unknown as N;
const STEP_DEG = 3.75;
/** Height above the seat the painted people reach, and the rows a person can hide behind (lower bowl: 3). */
const PERSON_H = 0.95;

/** Heading intervals (degrees, -180..180) of a ring that are not cut away. */
export function intervals(cut: boolean): Array<[number, number]> {
  if (!cut) return [[-180, 180]];
  const windows = TUNNELS.map((t) => angleOf(t.x, t.z)).sort((a, b) => a - b);
  const out: Array<[number, number]> = [];
  let from = -180;
  for (const w of windows) {
    out.push([from, w - CUT.deg]);
    from = w + CUT.deg;
  }
  out.push([from, 180]);
  return out;
}

class Mesher {
  pos: number[] = [];
  part: number[] = [];
  index: number[] = [];

  private at(r: number, deg: number, y: number): [number, number, number] {
    const a = (deg * Math.PI) / 180;
    return [r * Math.sin(a), y, -r * Math.cos(a)];
  }

  /** A band between two heights (a riser or wall), or a flat ring between two radii (a tread), facing the centre or up. */
  band(r: number, y0: number, y1: number, a0: number, a1: number, part: number): void {
    const n = Math.max(1, Math.ceil((a1 - a0) / STEP_DEG));
    for (let k = 0; k < n; k++) {
      const s = a0 + ((a1 - a0) * k) / n;
      const e = a0 + ((a1 - a0) * (k + 1)) / n;
      this.quad(this.at(r, s, y0), this.at(r, e, y0), this.at(r, e, y1), this.at(r, s, y1), part);
    }
  }

  ring(r0: number, r1: number, y: number, a0: number, a1: number, part: number): void {
    const n = Math.max(1, Math.ceil((a1 - a0) / STEP_DEG));
    for (let k = 0; k < n; k++) {
      const s = a0 + ((a1 - a0) * k) / n;
      const e = a0 + ((a1 - a0) * (k + 1)) / n;
      const q = [this.at(r0, s, y), this.at(r1, s, y), this.at(r1, e, y), this.at(r0, e, y)] as const;
      this.quad(...q, part);
    }
  }

  /** Corners in order; the winding is flipped when the face would point away from the way it should (inward for bands, up for rings). */
  private quad(a: number[], b: number[], c: number[], d: number[], part: number): void {
    const [ax, ay, az] = a as [number, number, number];
    const [bx, by, bz] = b as [number, number, number];
    const [cx, cy, cz] = c as [number, number, number];
    const u = [bx - ax, by - ay, bz - az];
    const v = [cx - ax, cy - ay, cz - az];
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const horizontal = Math.abs(n[1]!) > Math.abs(n[0]!) + Math.abs(n[2]!);
    // Wanted: up for a tread, toward the centre for a riser.
    const want = horizontal ? n[1]! < 0 : n[0]! * ax + n[2]! * az > 0;
    const base = this.pos.length / 3;
    for (const p of want ? [a, d, c, b] : [a, b, c, d]) {
      this.pos.push(...(p as [number, number, number]));
      this.part.push(part);
    }
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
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
    for (const [a0, a1] of intervals(rowIsCut(p, i))) {
      if (a1 - a0 < 1e-6) continue;
      m.band(r, below, rowTread(p, i), a0, a1, part);
      m.ring(r, r + p.depth, rowTread(p, i), a0, a1, part);
    }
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
  m.band(bowlOuterR(UPPER), UPPER.y0 + UPPER.rows * UPPER.rise, UPPER.y0 + UPPER.rows * UPPER.rise + 4, -180, 180, 2);
  return m.geometry();
}

// --- The painted crowd ----------------------------------------------------------------------------

const hash = (v: unknown): N => fract(sin((v as N).mul(127.1).add(311.7)).mul(43758.5453) as never) as unknown as N;

/** A shirt colour from a 0..1 hash: mostly blue (the court's colour), some soft white, dark and red. */
export function shirtOf(h: N): N {
  const blue = col([0.25, 0.4, 1]);
  const white = col([0.62, 0.65, 0.75]);
  const dark = col([0.22, 0.24, 0.32]);
  const red = col([0.9, 0.3, 0.28]);
  return mix(mix(mix(blue, white, step(0.42, h)), dark, step(0.62, h)), red, step(0.82, h)) as unknown as N;
}

/** Section of a floor point, 0 front left .. 3 back left, like the reveal's house sections. */
function sectionNode(): N {
  const sx = step(0, positionWorld.x) as unknown as N;
  const sz = step(0, positionWorld.z) as unknown as N;
  return sx.add(sz.mul(float(3).sub(sx.mul(2)))) as unknown as N;
}

/**
 * The bowl's material: `crowd` (0 empty .. 1 full) fills the seats section by section like the figures do. Colours
 * are the full-house look; the house levels scale them (tagReveal in arena.ts), so the reveal still works.
 */
export function bowlMaterial(u: RevealUniforms): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  const part = attribute('aPart', 'float') as unknown as N;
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
  const sec = sectionNode();
  const TAU = Math.PI * 2;

  const seat = col(L.crowd.seat);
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
    const cells = floor(rj.mul(TAU).div(L.crowd.spacing)) as unknown as N;
    const stagger = mod(row, 2) as unknown as N;
    const cellF = theta.div(TAU).add(0.5).mul(cells).add(stagger.mul(0.5)) as unknown as N;
    const cell = mod(floor(cellF), cells) as unknown as N;
    const local = cellF.sub(floor(cellF)).sub(0.5) as unknown as N;
    const seed = cell.mul(1.37).add(row.mul(57.3)).add(upper.mul(13)) as unknown as N;
    const h1 = hash(seed);
    const h2 = hash(seed.add(7.7));
    const h3 = hash(seed.add(19.1));
    const dy = dy0;
    const dx = local.mul(rj.mul(TAU).div(cells)) as unknown as N;
    const head = float(1).sub(smoothstep(0.1, 0.125, length(vec2(dx, dy.sub(0.72))))) as unknown as N;
    const shoulders = float(0.25).sub(smoothstep(0.34, 0.6, dy).mul(0.14)) as unknown as N;
    const body = step(abs(dx), shoulders).mul(step(dy, 0.6)) as unknown as N;
    const thr = sec.add(h1.mul(0.9)).div(4).mul(0.9) as unknown as N;
    const fill = smoothstep(thr, thr.add(0.1), u.crowd) as unknown as N;
    const here = valid.mul(inside).mul(step(0.1, h1)).mul(head.max(body)).mul(fill) as unknown as N;
    // A shirt colour per person, and a little more light toward the top of the body.
    const tint = shirtOf(h3);
    const shirt = tint.mul(h2.mul(0.5).add(0.5).mul(L.crowd.shirt)).mul(dy.mul(0.9).add(0.5).clamp(0.4, 1)) as unknown as N;
    out = mix(out, shirt.mul(float(1).sub(upper.mul(0.35))), here) as unknown as N;
  }
  mat.colorNode = out as never;
  return mat;
}
