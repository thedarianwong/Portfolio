// The court's look: every tunable value in one object, plus the pure layouts built from it (no three
// import, so tests and the shader side share one source). M3-L: key light, lamp banks, beams, ribbons,
// floor streaks, crowd, grain and vignette. A note changes one value here.
import type { QualityTier } from '../types';
import { BEAM_AIM_R, bankHeading, CLUSTER_HEADINGS, RIBBON, TRUSS } from './courtLayout';

type V3 = readonly [number, number, number];

export const COURT_LOOK = {
  /** House level at which a bank's lamps, beams and streaks are fully off (the dark work light). */
  workLight: 0.1,
  ambient: 0.04,
  key: { at: [0, 16, 0] as V3, to: [0, 0, 0] as V3, intensity: 760, angle: 0.66, penumbra: 0.9 },
  rim: { at: [0, 7, -8] as V3, intensity: 220 },
  /** Honey maple (ADR-002 #C68A4E, warmed). */
  floor: { color: 0xc98a4a, roughness: 0.3, plank: 0.19, board: 2.6, seam: 0.05, grain: 0.06, edgeFade: 3, edgeDark: 0.3, warmGlow: 0.03 },
  /** Banks 1 front left, 2 front right, 3 back right, 4 back left (M5-C): the ring truss, see courtLayout.ts. */
  truss: TRUSS,
  lamp: { size: 0.24, gap: 0.34, intensity: 1.25, color: [0.86, 0.92, 1] as V3 },
  beam: {
    length: 11.5,
    radius: 2.1,
    /** Peak brightness before tone mapping (spec: <= 0.25). */
    peak: 0.24,
    color: [0.78, 0.84, 1] as V3,
    /** World y at which a beam is gone (3 m above the floor) and where it is fully there. */
    fadeY: [3, 6.5] as const,
    /** Where each cluster's beam lands: BEAM_AIM_R of the truss radius out from the centre, on the cluster's own heading (courtLayout.ts). */
    aimY: 3.2,
    /** Haze drift: peak-to-peak brightness (<= 0.1), period in seconds. */
    haze: 0.1,
    hazeSpeed: 0.35,
  },
  ribbon: { yLower: RIBBON.y[0] as number, yUpper: RIBBON.y[1] as number, height: RIBBON.height, intensity: 1.3, color: [0.5, 0.62, 1] as V3 },
  floorStreak: { strength: 0.55, width: 0.55, length: 5.5, color: [0.9, 0.85, 0.95] as V3 },
  /** Where a beam lands: a faint, wide pool of its own light on the floor. */
  pool: { radius: 2.6, strength: 0.05, color: [0.86, 0.9, 1] as V3 },
  /** The jumbotron's reflection in the floor. */
  jumbo: { width: 1.4, length: 7, strength: 0.28 },
  crowd: {
    /** Seat spacing along a row, and the figure cut-outs' size (8 triangles each, facing the centre). */
    spacing: 0.55,
    figure: { w: 0.5, h: 0.95 },
    /** The bowl's painted crowd: seats and people, as colours before the house level. */
    seat: [0.004, 0.0045, 0.007] as V3,
    /** Painted people at a full house: a shirt's brightness. */
    shirt: 0.05,
    empty: [0.0022, 0.0026, 0.0036] as V3,
    phone: { size: 0.08, intensity: 1.9, color: [0.85, 0.93, 1] as V3 },
    sway: 0.012,
    swaySpeed: 1.1,
  },
  post: { vignette: 0.55, vignetteRadius: [0.42, 0.95] as const, grain: 0.012 },
  /** Per-tier caps (spec table). Beams equal lamp clusters; clusters reflected in the floor equal them too. */
  tiers: {
    high: { clusters: 12, lamps: 8, haze: true, beamWidth: 1, figures: 2000, share: 1, phones: 1400, grain: 0.7, vignette: 1 },
    medium: { clusters: 8, lamps: 6, haze: true, beamWidth: 1, figures: 950, share: 1, phones: 900, grain: 0.35, vignette: 1 },
    low: { clusters: 4, lamps: 4, haze: false, beamWidth: 0.4, figures: 800, share: 1, phones: 600, grain: 0, vignette: 0 },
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

/**
 * Clusters in tier order: index i is bank (i % 4) + 1, so the first 4 are one per bank, the first 8 two
 * per bank and all 12 three per bank. A smaller tier is a prefix of a bigger one. They sit on the truss
 * ring, three per quarter, and each beam points down and inward to a spot on its own heading.
 */
export function clusterLayout(count = MAX_CLUSTERS): Cluster[] {
  const { truss, beam } = COURT_LOOK;
  return Array.from({ length: count }, (_, i) => {
    const bank = ((i % 4) + 1) as 1 | 2 | 3 | 4;
    const j = Math.floor(i / 4);
    const a = (bankHeading(bank, CLUSTER_HEADINGS[j] as number) * Math.PI) / 180;
    const x = truss.r * Math.sin(a);
    const z = -truss.r * Math.cos(a);
    const k = truss.r * (BEAM_AIM_R[j] as number);
    const d: [number, number, number] = [k * Math.sin(a) - x, beam.aimY - truss.y, -k * Math.cos(a) - z];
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
