// The court's look: every tunable value in one object, plus the pure layouts built from it (no three
// import, so tests and the shader side share one source). M3-L: key light, lamp banks, beams, ribbons,
// floor streaks, crowd, grain and vignette. A note changes one value here.
import type { QualityTier } from '../types';

type V3 = readonly [number, number, number];

export const COURT_LOOK = {
  /** House level at which a bank's lamps, beams and streaks are fully off (the dark work light). */
  workLight: 0.1,
  ambient: 0.04,
  key: { at: [2, 15, 4] as V3, to: [0, 0, -1.5] as V3, intensity: 700, angle: 0.5, penumbra: 0.9 },
  rim: { at: [0, 7, -8] as V3, intensity: 220 },
  /** Honey maple (ADR-002 #C68A4E, warmed). */
  floor: { color: 0xc98a4a, roughness: 0.3, plank: 0.19, board: 2.6, seam: 0.05, grain: 0.06, edgeFade: 3, edgeDark: 0.3, warmGlow: 0.012 },
  /** Banks 1 NW, 2 NE, 3 SE, 4 SW: truss height and the z of each truss (3 and 4 hang just south of centre). */
  truss: { y: 10.6, zFar: -5.2, zNear: 1.4, x0: 2.7, step: 2.9, thick: 0.28 },
  lamp: { size: 0.24, gap: 0.34, intensity: 2.6, color: [0.82, 0.88, 1] as V3 },
  beam: {
    length: 11.5,
    radius: 2.1,
    /** Peak brightness before tone mapping (spec: <= 0.25). */
    peak: 0.24,
    color: [0.58, 0.68, 1] as V3,
    /** World y at which a beam is gone (3 m above the floor) and where it is fully there. */
    fadeY: [3, 6.5] as const,
    /** Where each cluster's beam aims, [x out from centre, z signed] metres from the cluster. Far banks (1, 2) fan out to the stands; near banks (3, 4) cross the court. */
    aim: {
      far: [[7, -1.8], [6, -3], [5, -3.8]],
      near: [[2, -4.5], [3, -5.5], [3.5, -6]],
    } as { far: ReadonlyArray<readonly [number, number]>; near: ReadonlyArray<readonly [number, number]> },
    aimY: 3.2,
    /** Haze drift: peak-to-peak brightness (<= 0.1), period in seconds. */
    haze: 0.1,
    hazeSpeed: 0.35,
  },
  ribbon: { yLower: 4.75, yUpper: 7.7, height: 0.12, inset: 0.12, intensity: 1.3, color: [0.5, 0.62, 1] as V3 },
  floorStreak: { strength: 0.55, width: 0.55, length: 5.5, color: [0.62, 0.72, 1] as V3 },
  crowd: {
    rows: 4,
    rowStep: 0.46,
    rowRise: 0.42,
    firstInset: 0.32,
    spacing: 0.52,
    figure: { w: 0.4, h: 0.82 },
    silhouette: [0.0012, 0.0014, 0.0022] as V3,
    empty: [0.0022, 0.0026, 0.0036] as V3,
    phone: { size: 0.1, intensity: 2.2, color: [0.85, 0.93, 1] as V3, y0: 5.4, y1: 9.2, rows: 5, spacing: 0.7 },
    sway: 0.012,
    swaySpeed: 1.1,
  },
  post: { vignette: 0.55, vignetteRadius: [0.42, 0.95] as const, grain: 0.012 },
  /** Per-tier caps (spec table). Beams equal lamp clusters; clusters reflected in the floor equal them too. */
  tiers: {
    high: { clusters: 12, lamps: 8, haze: true, beamWidth: 1, figures: 2000, share: 1, phones: 700, grain: 0.7, vignette: 1 },
    medium: { clusters: 8, lamps: 6, haze: true, beamWidth: 1, figures: 1000, share: 0.5, phones: 350, grain: 0.35, vignette: 1 },
    low: { clusters: 4, lamps: 4, haze: false, beamWidth: 0.5, figures: 0, share: 0, phones: 300, grain: 0, vignette: 1 },
  } satisfies Record<QualityTier, TierLook>,
} as const;

export interface TierLook {
  clusters: number;
  lamps: number;
  haze: boolean;
  /** Scales every beam's radius, so the summed on-screen beam area fits the tier's overdraw cap. */
  beamWidth: number;
  figures: number;
  /** Share of the built figures drawn on this tier (the cap above also applies). */
  share: number;
  phones: number;
  grain: number;
  vignette: number;
}

export const MAX_CLUSTERS = 12;

/** A bank's lamps, beams and streaks: 0 at the work light, 1 at full house level. */
export function bankLevel(level: number): number {
  return Math.min(1, Math.max(0, (level - COURT_LOOK.workLight) / (1 - COURT_LOOK.workLight)));
}

/** Ribbons switch on after the last bank: smoothstep(0.9, 1, lowest house level). */
export function ribbonLevel(houseLevels: readonly number[]): number {
  const t = Math.min(1, Math.max(0, (Math.min(...houseLevels) - 0.9) / 0.1));
  return t * t * (3 - 2 * t);
}

export interface Cluster {
  /** 1..4, the house section whose level drives it. */
  bank: 1 | 2 | 3 | 4;
  pos: V3;
  /** Unit direction of its beam. */
  dir: V3;
}

const SIGNS: Record<1 | 2 | 3 | 4, readonly [number, number]> = { 1: [-1, -1], 2: [1, -1], 3: [1, 1], 4: [-1, 1] };

/**
 * Clusters in tier order: index i is bank (i % 4) + 1, so the first 4 are one per bank, the first 8 two
 * per bank and all 12 three per bank. A smaller tier is a prefix of a bigger one.
 */
export function clusterLayout(count = MAX_CLUSTERS): Cluster[] {
  const { truss, beam } = COURT_LOOK;
  return Array.from({ length: count }, (_, i) => {
    const bank = ((i % 4) + 1) as 1 | 2 | 3 | 4;
    const j = Math.floor(i / 4);
    const [sx, sz] = SIGNS[bank];
    const x = sx * (truss.x0 + truss.step * j);
    const z = sz < 0 ? truss.zFar : truss.zNear;
    const a = (sz < 0 ? beam.aim.far : beam.aim.near)[j % 3] as readonly [number, number];
    const d: [number, number, number] = [sx * a[0], beam.aimY - truss.y, a[1]];
    const len = Math.hypot(...d);
    return { bank, pos: [x, truss.y, z], dir: [d[0] / len, d[1] / len, d[2] / len] };
  });
}

/** Lamp offsets inside a cluster (x along the truss, y, z across), `n` of a 4 x 2 grid. */
export function lampOffsets(n: number): V3[] {
  const { gap } = COURT_LOOK.lamp;
  return Array.from({ length: n }, (_, k) => [((k % 4) - 1.5) * gap, -0.22, (Math.floor(k / 4) - 0.5) * gap] as const);
}

/** Haze multiplier (0.9..1 at the default): a slow sine per beam, never more than `haze` below 1. */
export function hazeFactor(time: number, index: number, on: boolean): number {
  if (!on) return 1;
  const { haze, hazeSpeed } = COURT_LOOK.beam;
  return 1 - haze * (0.5 + 0.5 * Math.sin(time * hazeSpeed + index * 1.7));
}

/** Grain frames per second, and the frame counter wraps here so every value stays an exact float32 integer. */
export const GRAIN_FPS = 24;
export const GRAIN_FRAME_WRAP = 1 << 20;

/** Grain frame number for a clock in seconds (exact integer below 2^20, whatever the tab's age). */
export function grainFrame(time: number): number {
  return Math.floor(time * GRAIN_FPS) % GRAIN_FRAME_WRAP;
}

/**
 * The grain's hash input for a pixel: x + 4099 y + 7919 frame in 32-bit unsigned integer math, the same
 * wrap the shader's uint arithmetic does. (Summed in float32 this passed 2^24 and neighbours collided.)
 */
export function grainIndex(x: number, y: number, frame: number): number {
  return (x + Math.imul(y, 4099) + Math.imul(frame, 7919)) >>> 0;
}

/** A clock in seconds reduced to a sine phase in [0, 2 pi): computed in doubles, so it never loses precision with age and never jumps. */
export function phaseOf(time: number, speed: number): number {
  const tau = Math.PI * 2;
  return (((time * speed) % tau) + tau) % tau;
}

/** Grain strength and vignette strength for a tier (renderer.ts reads these). */
export function postFor(tier: QualityTier): { grain: number; vignette: number } {
  const t = COURT_LOOK.tiers[tier];
  return { grain: COURT_LOOK.post.grain * t.grain, vignette: COURT_LOOK.post.vignette * t.vignette };
}
