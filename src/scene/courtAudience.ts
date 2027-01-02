// The courtside audience: where the chairs stand and who sits in them. Pure data: the arena instances the models over it.
import type { QualityTier } from '../types';
import { CUT, FLOOR, HOOP, HOOP_SIGHT, LOWER, OVAL_LONGER, STAND, TUNNELS, inGap, ovalAt, ovalValue } from './courtLayout';
import { HEAD_ABOVE, courtSolids, partlyCovered, sightBlocker } from './courtSight';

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
/** No shirt is near a skin tone (tests/scene/audience.test.ts holds the distance). */
export const CLOTH_TONES: readonly number[] = [
  0x4a7aa0, 0x8fa9c0, 0x7b4f74, 0x6fa6a8, 0x6a86a8, 0x2c4a6c, 0xeee6d6, 0x5fa3c8, 0xd6a31f, 0x6478a0, // muted: blues, plum, cream, mustard
  0xa04a5e, 0x58b0c0, 0xf0cf82, 0xc86a66, 0x3f92cc, // a few brighter
];

/** Chairs allowed per tier (the people are about 92% of them). */
export const SEATS_PER_TIER: Record<QualityTier, number> = { low: 84, medium: 150, high: 220 };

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

/** How the chairs of a tier are shared out: the cuts' mouths get the most, so no floor beside a tunnel is empty. */
const ZONE_WEIGHT = { mouth: 0.64, hoop: 0.18, side: 0.18 } as const;

/**
 * Every free chair place of each zone, in the order it is filled: even rows, a pair at a time (one each side of the middle), so any
 * prefix is a row or two of chairs and not scattered ones. A place a hoop's stand, a table or a wall would hide from is skipped, and
 * the next one in line takes its place, so a blocked seat moves along the row instead of being dropped.
 */
function candidates(): Record<keyof typeof ZONE_WEIGHT, Spot[]> {
  const solids = courtSolids();
  const ok = (x: number, z: number): boolean =>
    !onFloor(x, z) &&
    inBowl(x, z) &&
    !inGap(x, z, 0.8) &&
    walkDistance(x, z) >= WALK_CLEAR &&
    sightBlocker(x, HEAD_ABOVE + 0.05, z, solids) === null &&
    // seen whole from the five stops, from the waist up (a floor chair's person: 0.6 to 1.35 m)
    partlyCovered(x, 0.6, 1.35, z, solids) === null;
  const keep = (list: Spot[]): Spot[] => list.filter((s) => ok(s.x, s.z));

  // The side opposite the team benches (x < 0): two rows facing the court, outward from the announcers' table in both directions.
  const side: Spot[] = [];
  for (let k = 0; k < 20; k++) {
    for (const x of [-9.2, -10.05]) {
      for (const sg of [-1, 1]) {
        const z = sg * (1.9 + CHAIR_PITCH * k);
        if (Math.abs(z) < 1.9 && x > -9.6) continue; // the table's own footprint
        if (Math.abs(z) <= 13.4) side.push({ x, z, yaw: face(1, 0), zone: 'side' });
      }
    }
  }
  // Behind both hoops: two rows looking at the court, outward from the middle, the two hoops in turn.
  const hoopRows: Spot[][] = [1, -1].map((sz) => {
    const out: Spot[] = [];
    for (let k = 0; k < 12; k++) {
      for (const d of [1.45, 2.35]) {
        // Not within the pad's width plus a seat each side of the stand.
        for (const sg of [-1, 1]) {
          const x = sg * (0.32 + CHAIR_PITCH * k);
          if (Math.abs(x) >= HOOP_SIGHT.halfX) out.push({ x, z: sz * (HOOP.baseline + d), yaw: face(0, -sz), zone: 'hoop' });
        }
      }
    }
    return keep(out);
  });
  const hoop = interleave(hoopRows);
  // Beside every tunnel's cut, on the court side of the bowl: two rows following the front wall (1.0 and 1.9 m in front of it), looking at
  // centre court, a pair of chairs at a time outward from the cut's walls, one each side, so both sides of every cut fill in step.
  const mouthRows: Spot[][] = TUNNELS.map((t) => {
    const mouthDeg = (Math.atan2(t.x / LOWER.r0, -t.z / (LOWER.r0 + OVAL_LONGER)) * 180) / Math.PI;
    const out: Spot[] = [];
    const sides: Record<number, Array<{ deg: number; ring: number }>> = { '-1': [], '1': [] };
    for (const [row, ring] of [LOWER.r0 - 1.0, LOWER.r0 - 1.9].entries()) {
      for (const sg of [-1, 1]) {
        // Walk along the ring from the mouth, 0.64 m between chairs, starting beside the cut's wall.
        let deg = mouthDeg;
        let walked = 0;
        const start = CUT.halfW + CUT.wall + 0.9 + row * 0.32;
        for (let k = 0; k < 12; k++) {
          const want = start + CHAIR_PITCH * k;
          while (walked < want && Math.abs(deg - mouthDeg) < 80) {
            const a = ovalAt(ring, deg);
            const b = ovalAt(ring, deg + sg * 0.1);
            walked += Math.hypot(b.x - a.x, b.z - a.z);
            deg += sg * 0.1;
          }
          sides[sg]!.push({ deg, ring });
        }
      }
    }
    // Order: for each step outward, row 1 both sides, then row 2 both sides.
    for (let k = 0; k < 12; k++) {
      for (let row = 0; row < 2; row++) {
        for (const sg of [-1, 1]) {
          const q = sides[sg]![row * 12 + k]!;
          const p = ovalAt(q.ring, q.deg);
          out.push({ x: p.x, z: p.z, yaw: face(-p.x, -p.z), zone: 'mouth' });
        }
      }
    }
    return keep(out);
  });
  return { mouth: interleave(mouthRows), hoop, side: keep(side) };
}

/** Takes the lists in turn, one chair from each, until all are used. */
function interleave<T>(lists: readonly T[][]): T[] {
  const out: T[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i] as T);
  return out;
}

/**
 * The chairs for a tier, in an order where any prefix is shared out like the whole (mouths 64%, hoops 18%, the far side 18%), in even rows,
 * and who sits in them (nearly every chair is taken). Deterministic: the same chairs on every load.
 */
export function audienceSeats(tier: QualityTier): Seat[] {
  const rand = rng(2026);
  const zones = candidates();
  const lists = (Object.keys(ZONE_WEIGHT) as Array<keyof typeof ZONE_WEIGHT>).map((z) => ({ list: zones[z], weight: ZONE_WEIGHT[z], taken: 0 }));
  const total = lists.reduce((n, l) => n + l.list.length, 0);
  const order: Spot[] = [];
  // Each chair goes to the zone furthest behind its share (largest deficit), so every prefix has the same mix.
  for (let i = 0; i < total; i++) {
    let best = -1;
    let need = -Infinity;
    lists.forEach((l, k) => {
      if (l.taken >= l.list.length) return;
      const behind = (i + 1) * l.weight - l.taken;
      if (behind > need) {
        need = behind;
        best = k;
      }
    });
    const l = lists[best] as (typeof lists)[number];
    order.push(l.list[l.taken] as Spot);
    l.taken++;
  }
  // Rows of two zones meet at the ends: the later chair of a pair that would touch is left out.
  const apart: Spot[] = [];
  for (const s of order) if (!apart.some((b) => Math.hypot(b.x - s.x, b.z - s.z) < 0.58)) apart.push(s);
  const spots = apart.slice(0, SEATS_PER_TIER[tier]);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rand() * a.length) % a.length]!;
  const near = (a: Spot, dx: number, dz: number): boolean => spots.some((b) => b !== a && Math.hypot(b.x - dx, b.z - dz) < 0.2);
  return spots.map((s, i) => {
    if (i % 20 === 9) return { ...s, person: null }; // an empty chair here and there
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
