import {
  MORPH_STAGGER,
  PARTICLES_DESKTOP,
  PARTICLES_MOBILE,
  SEED,
} from './constants';
import { mulberry32 } from './rng';
import type { ParticleBuffers, Viewport } from './types';

/** Particles at or above this depth draw behind the product card. */
export const DEPTH_SPLIT = 0.5;

export function particleCount(vp: Viewport): number {
  return vp.mobile ? PARTICLES_MOBILE : PARTICLES_DESKTOP;
}

/**
 * Per-particle constants, seeded so the cloud is identical on every run.
 * Allocated once per viewport class; formations keep their own target arrays.
 */
export function createBuffers(vp: Viewport): ParticleBuffers {
  const n = particleCount(vp);
  const rand = mulberry32(SEED);
  const buf: ParticleBuffers = {
    n,
    r1: new Float32Array(n),
    r2: new Float32Array(n),
    r3: new Float32Array(n),
    ph: new Float32Array(n),
    dl: new Float32Array(n),
    z: new Float32Array(n),
    lane: new Float32Array(n),
    farIdx: new Int32Array(0),
    nearIdx: new Int32Array(0),
    allIdx: new Int32Array(n),
  };
  for (let i = 0; i < n; i++) {
    buf.r1[i] = rand();
    buf.r2[i] = rand();
    buf.r3[i] = rand();
    buf.ph[i] = rand();
    buf.dl[i] = rand();
    buf.z[i] = rand();
    buf.lane[i] = rand() * 2 - 1;
    buf.allIdx[i] = i;
  }

  // Partition by depth once. The near/far passes then walk only their own
  // particles instead of walking all n and skipping.
  const far: number[] = [];
  const near: number[] = [];
  for (let i = 0; i < n; i++) (buf.z[i] >= DEPTH_SPLIT ? far : near).push(i);
  buf.farIdx = Int32Array.from(far);
  buf.nearIdx = Int32Array.from(near);

  return buf;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Staggers a global morph 0..1 per particle, so the cloud reforms as a wave
 * rather than all at once. Every particle still completes by m = 1.
 */
export function morphProgress(m: number, delay: number): number {
  return clamp01((m - delay * MORPH_STAGGER) / (1 - MORPH_STAGGER));
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
