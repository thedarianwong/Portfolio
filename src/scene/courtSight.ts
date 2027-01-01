// What a seated person can see on the court: the solids of the court in plan and the sight lines across them. Read by the audience
// (courtAudience.ts) only, so it loads with the audience and not with the court's first frame. Pure: no three import.
import type { Vec3 } from '../types';
import { BALL_AT, CUT, FACE, HOOP, LOWER, SIDE, TUNNELS, courtStops, headingVec, ovalValue, rowR, rowTread, tunnelRotY, type TunnelSpot } from './courtLayout';

/** Where a seated person looks: the ball's spot and centre court, at head height. */
export const SIGHT_TARGETS: readonly Vec3[] = [{ x: BALL_AT.x, y: 1, z: BALL_AT.z }, { x: 0, y: 1, z: 0 }];
/** Height of a seated head's centre above the tread or floor it sits on (chair or seat included). */
export const HEAD_ABOVE = 1.15;

/** A box in plan: centre, half sizes along its own x (hw) and z (hd), turned about y like a three.js object (`yaw`), from y0 to y1. */
export interface Solid {
  x: number;
  z: number;
  hw: number;
  hd: number;
  yaw: number;
  y0: number;
  y1: number;
  what: string;
}

/**
 * The along of the point where the ring of side radius r crosses the line `across` metres from a tunnel's axis (positive on the corridor's
 * side). Bisection on the ring's own equation: the same numbers the Blender scripts use (src/scene/blender/layout.py).
 */
export function ringAlong(t: TunnelSpot, r: number, across: number): number {
  const d = headingVec(t.heading);
  let lo = -12;
  let hi = 14;
  for (let k = 0; k < 50; k++) {
    const mid = (lo + hi) / 2;
    if (ovalValue(r, t.x - d.z * across + d.x * mid, t.z + d.x * across + d.z * mid) < 0) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** What can stand between a seated person and the court: the hoops' stands and pads, the cuts' walls and faces, the tables, the benches. High boards and nets don't count. */
export function courtSolids(): Solid[] {
  const out: Solid[] = [];
  for (const sz of [-1, 1]) {
    const z = sz * HOOP.baseline;
    out.push({ x: 0, z, hw: 0.4, hd: 0.25, yaw: 0, y0: 0, y1: 1.2, what: 'hoop pad' });
    out.push({ x: 0, z, hw: 0.1, hd: 0.1, yaw: 0, y0: 0, y1: 3.6, what: 'hoop pole' });
    out.push({ x: 0, z, hw: 0.45, hd: 0.35, yaw: 0, y0: 0, y1: 0.1, what: 'hoop plate' });
  }
  // Heights are the tallest thing on each (monitors on the tables, the chair backs and the ball rack on a bench).
  out.push({ x: SIDE.x, z: 0, hw: 0.45, hd: 2.7, yaw: 0, y0: 0, y1: 1.15, what: 'scorer table' });
  out.push({ x: -SIDE.x, z: 0, hw: 0.4, hd: 1.65, yaw: 0, y0: 0, y1: 1.2, what: 'announcers table' });
  for (const sz of [-1, 1]) out.push({ x: SIDE.benchX - 0.4, z: sz * SIDE.benchZ, hw: 1.0, hd: 3.6, yaw: 0, y0: 0, y1: 1.0, what: 'bench' });
  for (const t of TUNNELS) {
    const yaw = tunnelRotY(t);
    const place = (across: number, a0: number, a1: number, hw: number, y1: number, what: string): void => {
      // local x across, local z minus along: the centre of the box in the world.
      const lx = across;
      const lz = -(a0 + a1) / 2;
      out.push({ x: t.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z: t.z - lx * Math.sin(yaw) + lz * Math.cos(yaw), hw, hd: Math.abs(a1 - a0) / 2, yaw, y0: 0, y1, what });
    };
    for (const side of [-1, 1]) {
      // The wall under one straight coping that follows the rows' pitch (0.2 above their front edges), and the handrail 0.95 above it.
      const xm = side * (CUT.halfW + CUT.wall / 2);
      const noses: Array<[number, number]> = [];
      for (let i = 0; i < LOWER.rows; i++) {
        const a = ringAlong(t, rowR(LOWER, i), xm);
        if (a < CUT.face) noses.push([a, rowTread(LOWER, i) + 0.2]);
      }
      const n = noses.length;
      const mx = noses.reduce((q, p) => q + p[0], 0) / n;
      const my = noses.reduce((q, p) => q + p[1], 0) / n;
      const k = noses.reduce((q, p) => q + (p[0] - mx) * (p[1] - my), 0) / noses.reduce((q, p) => q + (p[0] - mx) ** 2, 0);
      const top = (a: number): number => my + k * (a - mx);
      const a0 = ringAlong(t, LOWER.r0, side * CUT.halfW);
      const pieces = 8;
      for (let j = 0; j < pieces; j++) {
        const u0 = a0 + ((CUT.face - a0) * j) / pieces;
        const u1 = a0 + ((CUT.face - a0) * (j + 1)) / pieces;
        const hi = Math.max(top(u0), top(u1));
        place(xm, u0, u1, CUT.wall / 2 + 0.06, hi + 0.05, `${t.room} wall`);
        // the rail: a slim box along the slope (0.05 thick), as high as its upper end
        const rail = hi + 0.05 + 0.95;
        out.push({ ...out[out.length - 1]!, hw: 0.03, y0: Math.min(top(u0), top(u1)) + 0.05 + 0.92, y1: rail + 0.03, what: `${t.room} rail` });
      }
    }
    place(0, CUT.face, CUT.face + FACE.thick, FACE.w / 2, FACE.h, `${t.room} face`);
  }
  return out;
}

/** True when the straight line from a head to a target passes through a solid (slab test in each box's own frame). */
export function lineBlocked(from: Vec3, to: Vec3, solids: readonly Solid[]): string | null {
  for (const s of solids) {
    const c = Math.cos(s.yaw);
    const sn = Math.sin(s.yaw);
    // To the box's frame: local x = (cos, 0, -sin), local z = (sin, 0, cos).
    const loc = (p: Vec3): Vec3 => ({ x: (p.x - s.x) * c - (p.z - s.z) * sn, y: p.y, z: (p.x - s.x) * sn + (p.z - s.z) * c });
    const a = loc(from);
    const b = loc(to);
    let t0 = 0;
    let t1 = 1;
    const slab = (p0: number, p1: number, lo: number, hi: number): boolean => {
      const d = p1 - p0;
      if (Math.abs(d) < 1e-9) return p0 >= lo && p0 <= hi;
      let ta = (lo - p0) / d;
      let tb = (hi - p0) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      return t0 <= t1;
    };
    if (slab(a.x, b.x, -s.hw, s.hw) && slab(a.y, b.y, s.y0, s.y1) && slab(a.z, b.z, -s.hd, s.hd)) return s.what;
  }
  return null;
}

/** The first thing between a seated head at (x, y, z) and the ball's spot or centre court, or null: it sees both. */
export function sightBlocker(x: number, y: number, z: number, solids: readonly Solid[] = courtSolids()): string | null {
  for (const target of SIGHT_TARGETS) {
    const hit = lineBlocked({ x, y, z }, target, solids);
    if (hit) return hit;
  }
  return null;
}


/**
 * What a person standing or sitting at (x, z) shows from the five stops: the waist-up between `y0` and `y1`, as a grid of points 0.4 m wide.
 * Returns the stop where some of it, but not all, is covered by a solid (a wall, face, sign, rail, hoop stand, table or bench), or null.
 * A person who is fully hidden, or out of that stop's view, is not "half covered": he is not seen at all. People in front of people don't count.
 */
export function partlyCovered(x: number, y0: number, y1: number, z: number, solids: readonly Solid[] = courtSolids()): string | null {
  for (const stop of courtStops()) {
    const eye = stop.pose.position;
    const dx = x - eye.x;
    const dz = z - eye.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.5) continue;
    // In view of the widest screen (1280x800) only: the angle from the aim, in plan.
    const aim = Math.atan2(stop.pose.target.x - eye.x, -(stop.pose.target.z - eye.z));
    const at = Math.atan2(dx, -dz);
    const off = Math.abs(Math.atan2(Math.sin(at - aim), Math.cos(at - aim)));
    const half = Math.atan(Math.tan((stop.pose.fov * Math.PI) / 360) * (1280 / 800));
    if (off > half) continue;
    const px = -dz / dist;
    const pz = dx / dist;
    let blocked = 0;
    let total = 0;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 4; j++) {
        total++;
        const w = (i - 1) * 0.2;
        const target = { x: x + px * w, y: y0 + ((y1 - y0) * j) / 3, z: z + pz * w };
        if (lineBlocked(eye, target, solids)) blocked++;
      }
    }
    if (blocked > 0 && blocked < total) return `${stop.id ?? 'hoop'} (${blocked} of ${total})`;
  }
  return null;
}
