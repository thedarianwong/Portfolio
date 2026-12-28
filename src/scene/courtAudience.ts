// The courtside audience: where the chairs stand and who sits in them. Pure data: the arena instances the models over it.
import type { QualityTier } from '../types';
import { FLOOR, HEAD_ABOVE, HOOP, LOWER, STAND, TUNNELS, courtSolids, inGap, ovalValue, sightBlocker } from './courtLayout';

export interface Seat {
  x: number;
  z: number;
  /** Rotation about y: the models face -z. */
  yaw: number;
  zone: 'side' | 'hoop' | 'mouth';
  /** Null: an empty chair. Otherwise the figure variant (0 upright, 1 leans forward, 2 cheers, 3 turns to its -x neighbour), mirrored or not, and its colours. */
  person: { variant: 0 | 1 | 2 | 3; mirror: boolean; skin: number; hair: number; cloth: number } | null;
}

/** Skin tones, hair and clothes: everyday colours, a few brighter; no team colours. */
export const SKIN_TONES: readonly number[] = [0xf1c9a5, 0xe0ac84, 0xc68863, 0xa86b45, 0x8a5233, 0x5e3a24];
export const HAIR_TONES: readonly number[] = [0x14100d, 0x2a1d14, 0x4a3020, 0x7a5a36, 0xb08a52, 0x6b6b6b, 0xc9c2b4];
export const CLOTH_TONES: readonly number[] = [
  0x3d4a5c, 0x56606b, 0x6b5a4a, 0x4a5a48, 0x6a4e56, 0x2f3640, 0x7a7468, 0x4b5f73, 0x8a5a4a, 0x5a4a6a, // muted
  0xc46a3c, 0x3f8f8a, 0xd0b04a, 0xb04a5a, 0x4a7fc4, // a few brighter
];

/** Chairs allowed per tier (the people are about 92% of them). */
export const SEATS_PER_TIER: Record<QualityTier, number> = { low: 60, medium: 60, high: 100 };

/** Spacing of chairs along a row, metres. */
export const CHAIR_PITCH = 0.64;
/** Clearance from a walk (the stand's straight line to a tunnel mouth), metres. */
export const WALK_CLEAR = 2.5;

const face = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** Distance from a floor point to the nearest walk. */
export function walkDistance(x: number, z: number): number {
  let best = Infinity;
  for (const t of TUNNELS) {
    const vx = t.x - STAND.x;
    const vz = t.z - STAND.z;
    const k = Math.max(0, Math.min(1, ((x - STAND.x) * vx + (z - STAND.z) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(STAND.x + vx * k - x, STAND.z + vz * k - z));
  }
  return best;
}

const onFloor = (x: number, z: number): boolean => Math.abs(x) < FLOOR.width / 2 + 0.5 && Math.abs(z) < FLOOR.length / 2 + 0.5;
const inBowl = (x: number, z: number): boolean => ovalValue(LOWER.r0 - 0.9, x, z) <= 0;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Spot = Omit<Seat, 'person'>;

function candidates(): Spot[] {
  const out: Spot[] = [];
  // Nobody sits where a hoop's stand, a table, a bench or a cut's wall hides the ball or centre court from their eyes.
  const solids = courtSolids();
  const ok = (x: number, z: number): boolean =>
    !onFloor(x, z) && inBowl(x, z) && !inGap(x, z, 0.8) && walkDistance(x, z) >= WALK_CLEAR && sightBlocker(x, HEAD_ABOVE + 0.05, z, solids) === null;
  // The side opposite the team benches (x < 0): two rows facing the court, the announcers' table in the middle of the first.
  for (const x of [-9.2, -10.05]) {
    for (let z = -13.4; z <= 13.4; z += CHAIR_PITCH) {
      if (Math.abs(z) < 1.9 && x > -9.6) continue; // the table's own footprint
      if (Math.abs(z) < 1.4) continue;
      if (ok(x, z)) out.push({ x, z, yaw: face(1, 0), zone: 'side' });
    }
  }
  // Behind both hoops: two rows looking at the court.
  for (const sz of [-1, 1]) {
    for (const d of [1.45, 2.35]) {
      const z = sz * (HOOP.baseline + d);
      for (let x = -6; x <= 6.01; x += CHAIR_PITCH) {
        if (ok(x, z)) out.push({ x, z, yaw: face(0, -sz), zone: 'hoop' });
      }
    }
  }
  // Beside every tunnel mouth, on the court side of the bowl, looking at centre court.
  for (const t of TUNNELS) {
    const r = Math.hypot(t.x, t.z);
    const ux = -t.x / r;
    const uz = -t.z / r;
    for (const off of [1.7, 2.5]) {
      for (const s of [-6.6, -5.9, -5.2, -4.5, 4.5, 5.2, 5.9, 6.6]) {
        const x = t.x + ux * off - uz * s;
        const z = t.z + uz * off + ux * s;
        if (ok(x, z)) out.push({ x, z, yaw: face(ux, uz), zone: 'mouth' });
      }
    }
  }
  return out;
}

/**
 * The chairs for a tier, in an order where any prefix is spread over all three zones, and who sits in them
 * (nearly every chair is taken). Deterministic: the same chairs on every load.
 */
export function audienceSeats(tier: QualityTier): Seat[] {
  const rand = rng(2026);
  const all = candidates();
  const zones = (['side', 'hoop', 'mouth'] as const).map((z) => all.filter((s) => s.zone === z));
  // Within a zone, a fixed shuffle; across zones, a round robin weighted by the zone's size.
  zones.forEach((list) => list.sort(() => rand() - 0.5));
  const order: Spot[] = [];
  const left = zones.map((l) => l.length);
  const total = left.reduce((a, b) => a + b, 0);
  const taken = zones.map(() => 0);
  for (let i = 0; i < total; i++) {
    let pick = -1;
    let need = -1;
    zones.forEach((l, k) => {
      if ((taken[k] as number) >= l.length) return;
      const behind = ((i + 1) * l.length) / total - (taken[k] as number);
      if (behind > need) {
        need = behind;
        pick = k;
      }
    });
    const list = zones[pick] as Spot[];
    order.push(list[taken[pick] as number] as Spot);
    taken[pick] = (taken[pick] as number) + 1;
  }
  const spots = order.slice(0, SEATS_PER_TIER[tier]);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rand() * a.length) % a.length]!;
  const near = (a: Spot, dx: number, dz: number): boolean => spots.some((b) => b !== a && Math.hypot(b.x - dx, b.z - dz) < 0.2);
  return spots.map((s, i) => {
    if (i % 12 === 5) return { ...s, person: null }; // an empty chair here and there
    const cos = Math.cos(s.yaw);
    const sin = Math.sin(s.yaw);
    // The model's -x side in the world, and the +x side.
    const lx = -cos;
    const lz = sin;
    const hasLeft = near(s, s.x + lx * CHAIR_PITCH, s.z + lz * CHAIR_PITCH);
    const hasRight = near(s, s.x - lx * CHAIR_PITCH, s.z - lz * CHAIR_PITCH);
    const r = rand();
    let variant: 0 | 1 | 2 | 3 = r < 0.45 ? 0 : r < 0.7 ? 1 : 2;
    let mirror = false;
    if ((hasLeft || hasRight) && r > 0.72) {
      variant = 3;
      mirror = !hasLeft;
    }
    return { ...s, person: { variant, mirror, skin: pick(SKIN_TONES), hair: pick(HAIR_TONES), cloth: pick(CLOTH_TONES) } };
  });
}
