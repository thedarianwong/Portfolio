import { smoothstep } from '../buffers';
import { LAND_B, SEED } from '../constants';
import { gaussian, mulberry32 } from '../rng';
import {
  OUT_A,
  OUT_B,
  OUT_G,
  OUT_R,
  OUT_X,
  OUT_Y,
  type Formation,
  type Viewport,
} from '../types';

export const SKYLINE_BARS = 24;

/** How long after LAND_B the tallest-bar kick takes to decay, in seconds. */
const KICK_DECAY = 0.45;
const KICK_PX = 8;

/**
 * The rectangle every chart-like formation draws inside. On mobile it is
 * confined to the top ~47% of the viewport so it never collides with the type
 * block beneath -- the same discipline v1 used.
 */
export function chartRegion(vp: Viewport): {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
} {
  if (vp.mobile) {
    return { x0: 20, x1: vp.w - 20, y0: vp.h * 0.13, y1: vp.h * 0.47 };
  }
  return {
    x0: Math.min(Math.max(vp.w * 0.12, 120), vp.w * 0.2),
    x1: vp.w - 120,
    y0: vp.h * 0.2,
    y1: vp.h * 0.78,
  };
}

/**
 * Shot 1. Particles start as Gaussian noise filling the frame, then resolve
 * into a city skyline whose silhouette is also a bar chart. The two readings
 * share one geometry, which is the thesis of the piece stated as an image
 * rather than as a sentence.
 */
export function createSkylineFormation(): Formation {
  // Bar heights, seeded. Normalised 0..1; the tallest index is cached so the
  // LAND_B kick can target it.
  const heights = new Float32Array(SKYLINE_BARS);
  let tallest = 0;

  // Per-particle resolved target inside the skyline.
  let barX = new Float32Array(0);
  let barTop = new Float32Array(0);
  let barOf = new Int32Array(0);
  // Per-particle noise home, so the noise is stable rather than re-randomised
  // every frame -- a drifting-but-fixed cloud reads as substance, not static.
  let noiseX = new Float32Array(0);
  let noiseY = new Float32Array(0);

  {
    const rand = mulberry32(SEED ^ 0x05b1);
    for (let k = 0; k < SKYLINE_BARS; k++) {
      // Two octaves: a broad swell across the skyline plus local jitter, so
      // the silhouette has a centre of mass instead of reading as pure noise.
      const swell = Math.sin((k / SKYLINE_BARS) * Math.PI) ** 0.7;
      heights[k] = Math.min(1, Math.max(0.12, swell * (0.55 + rand() * 0.6)));
      if (heights[k] > heights[tallest]) tallest = k;
    }
  }

  return {
    id: 'skyline',

    layout(vp, buf) {
      const r = chartRegion(vp);
      const n = buf.n;
      const bandW = (r.x1 - r.x0) / SKYLINE_BARS;
      const bodyW = bandW * 0.68;

      barX = new Float32Array(n);
      barTop = new Float32Array(n);
      barOf = new Int32Array(n);
      noiseX = new Float32Array(n);
      noiseY = new Float32Array(n);

      const rand = mulberry32(SEED ^ 0x0a01);
      for (let i = 0; i < n; i++) {
        const k = i % SKYLINE_BARS;
        barOf[i] = k;
        const cx = r.x0 + (k + 0.5) * bandW;
        barX[i] = cx + (buf.r2[i] - 0.5) * bodyW;
        barTop[i] = r.y1 - heights[k] * (r.y1 - r.y0);

        // Gaussian noise home, clamped into frame.
        noiseX[i] = Math.min(
          vp.w,
          Math.max(0, vp.w * 0.5 + gaussian(rand) * vp.w * 0.28),
        );
        noiseY[i] = Math.min(
          vp.h,
          Math.max(0, vp.h * 0.5 + gaussian(rand) * vp.h * 0.3),
        );
      }
    },

    sample(i, t, vp, buf, out) {
      const r = chartRegion(vp);

      // Resolve from noise into the skyline across MORPH + SETTLE.
      const resolve = smoothstep(0.1, 1.35, t);

      // Drift keeps the noise alive without a wall clock: t is timeline time.
      const drift = 1 - resolve;
      const nx = noiseX[i] + Math.sin(t * 0.9 + buf.ph[i] * 6.2832) * 22 * drift;
      const ny = noiseY[i] + Math.cos(t * 0.75 + buf.ph[i] * 5.1) * 22 * drift;

      // Inside a bar, particles stack between the bar top and the baseline.
      const bx = barX[i];
      const by = barTop[i] + (r.y1 - barTop[i]) * buf.r3[i];

      const x = nx + (bx - nx) * resolve;
      let y = ny + (by - ny) * resolve;

      // LAND_B: the tallest bar kicks up and decays back.
      if (barOf[i] === tallest && t >= LAND_B) {
        const kick = Math.exp(-(t - LAND_B) / KICK_DECAY);
        y -= KICK_PX * kick * resolve;
      }

      // Violet atmosphere (the prologue's glow) brightening as form resolves.
      out[OUT_X] = x;
      out[OUT_Y] = y;
      out[OUT_R] = 150 + 50 * resolve;
      out[OUT_G] = 120 + 20 * resolve;
      out[OUT_B] = 255;
      out[OUT_A] = (0.3 + buf.r2[i] * 0.28) * (0.55 + 0.45 * resolve);
    },
  };
}
