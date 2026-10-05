import { beatLocalTime } from './beats';
import { easeInOutCubic } from './buffers';
import { applyCamera, centeredCamera, parallax } from './camera';
import {
  OUT_A,
  OUT_B,
  OUT_G,
  OUT_R,
  OUT_SIZE,
  OUT_X,
  OUT_Y,
  type Formation,
  type HeroState,
  type ParticleBuffers,
  type Viewport,
} from './types';

/** Below this, a formation contributes nothing visible and is skipped. */
const WEIGHT_EPSILON = 0.001;

/**
 * How far back in timeline-time a particle's streak reaches, in seconds.
 *
 * This replaces the old accumulating trail buffer. Because `sample()` is a pure
 * function of time, a particle's position a moment ago is simply
 * `sample(i, t - STREAK_DT)` -- so the motion blur is recomputed from scratch
 * every frame rather than smeared out of frame history. That makes it correct
 * when scrolling backwards and on a cold seek, both of which the trail buffer
 * got visibly wrong, and it removes the last piece of mutable state from the
 * renderer.
 */
export const STREAK_DT = 0.022;

/** Below this many px of travel, a streak is not worth the stroke setup. */
const STREAK_MIN_PX = 0.6;

/**
 * Fraction of a morph that any single particle spends in transit.
 *
 * Averaging two formations position-by-position puts every particle at the
 * midpoint of two shapes, which is a third shape that is neither -- always
 * mush, and on a scroll page someone will stop and stare at exactly that
 * frame. Instead each particle *switches* over this short window, and the
 * windows are spread radially, so at any instant ~85% of particles are fully
 * in one shape or the other and only a thin travelling band is in between.
 */
const SWITCH_SPAN = 0.15;

/** Which depth slice a pass draws. The product card sits between near and far. */
export type DepthPass = 'far' | 'near' | 'all';

/**
 * Per-particle morph delay: normalised distance from the frame centre, where
 * the product card sits. Every transformation therefore ripples outward from
 * the product rather than dissolving uniformly.
 */
function radialDelay(x: number, y: number, vp: Viewport): number {
  const dx = x - vp.w / 2;
  const dy = y - vp.h / 2;
  const maxR = Math.hypot(vp.w / 2, vp.h / 2);
  const d = Math.hypot(dx, dy) / maxR;
  return d < 0 ? 0 : d > 1 ? 1 : d;
}

export function activeWeights(
  w: Float32Array,
): Array<{ index: number; weight: number }> {
  const out: Array<{ index: number; weight: number }> = [];
  for (let i = 0; i < w.length; i++) {
    if (w[i] > WEIGHT_EPSILON) out.push({ index: i, weight: w[i] });
  }
  return out;
}

// Scratch buffers, reused across every particle to keep the hot loop
// allocation-free. `a`/`b` hold the current frame, `pa`/`pb` the streak tail.
const a = new Float32Array(OUT_SIZE);
const b = new Float32Array(OUT_SIZE);
const pa = new Float32Array(OUT_SIZE);
const pb = new Float32Array(OUT_SIZE);

/**
 * Samples the active formations at one instant and blends them into `out`.
 * Factored out so the current frame and the streak tail go through exactly
 * the same path -- any divergence between them would show up as a streak
 * pointing somewhere the particle never was.
 */
function sampleBlended(
  out: Float32Array,
  scratch: Float32Array,
  i: number,
  t: number,
  vp: Viewport,
  buf: ParticleBuffers,
  formations: Formation[],
  primary: { index: number; weight: number },
  secondary: { index: number; weight: number } | null,
): void {
  formations[primary.index].sample(i, t, vp, buf, out);
  if (!secondary) return;

  // Outgoing shape first -- its position decides when this particle switches,
  // so the ripple starts where the particle currently *is*.
  formations[secondary.index].sample(i, t, vp, buf, scratch);

  const delay = radialDelay(scratch[OUT_X], scratch[OUT_Y], vp);
  const start = delay * (1 - SWITCH_SPAN);
  const e = easeInOutCubic(
    Math.max(0, Math.min(1, (primary.weight - start) / SWITCH_SPAN)),
  );

  for (let k = 0; k < OUT_SIZE; k++) {
    out[k] = scratch[k] + (out[k] - scratch[k]) * e;
  }
}

/**
 * Draws one frame. A pure function of `state` -- it reads no clock, measures
 * no DOM, and keeps no frame history. That is what lets the same code serve
 * the scrubbed web view, a backwards scroll, a cold seek, and the
 * frame-by-frame video export, all identically.
 *
 * `streakScale` is the one decorative, non-pure input: scroll velocity
 * lengthens the motion blur. It defaults to 1 and the video export renders at
 * 1, so determinism is unaffected.
 */
export function render(
  ctx: CanvasRenderingContext2D,
  uctx: CanvasRenderingContext2D,
  state: HeroState,
  vp: Viewport,
  buf: ParticleBuffers,
  formations: Formation[],
  streakScale = 1,
  pass: DepthPass = 'all',
): void {
  const active = activeWeights(state.w);
  const local = beatLocalTime(state.t);
  const indices =
    pass === 'far' ? buf.farIdx : pass === 'near' ? buf.nearIdx : buf.allIdx;

  // Full clear, every frame. Nothing survives from the previous frame.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Furniture is drawn once per frame, on the near pass only -- the far pass
  // would otherwise clear and redraw it for no reason.
  const drawsFurniture = pass !== 'far';
  if (drawsFurniture) {
    uctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
    uctx.clearRect(0, 0, vp.w, vp.h);
  }

  if (active.length === 0) return;

  applyCamera(ctx, state.cam, vp);
  ctx.globalCompositeOperation = 'lighter';

  const size = vp.mobile ? 1.8 : 2.1;
  // Parallax is measured against the camera's neutral position, so a still
  // camera leaves formation geometry exactly as authored.
  const home = centeredCamera(vp);
  // The last active index is the incoming formation; the first is outgoing.
  const primary = active[active.length - 1];
  const secondary = active.length > 1 ? active[0] : null;

  const tail = local - STREAK_DT * streakScale;
  ctx.lineCap = 'round';
  ctx.lineWidth = size;

  // Consecutive particles usually quantise to the same colour, so batching the
  // path until the style actually changes turns ~2000 strokes into a few dozen.
  let openPath = false;
  let batchStyle = '';

  const flush = () => {
    if (openPath) {
      ctx.stroke();
      openPath = false;
    }
  };

  for (let n = 0; n < indices.length; n++) {
    const i = indices[n];
    sampleBlended(a, b, i, local, vp, buf, formations, primary, secondary);
    if (a[OUT_A] < 0.02) continue;

    const style = `rgba(${a[OUT_R] | 0},${a[OUT_G] | 0},${a[OUT_B] | 0},${a[
      OUT_A
    ].toFixed(2)})`;

    sampleBlended(pa, pb, i, tail, vp, buf, formations, primary, secondary);

    const p1 = parallax(a[OUT_X], a[OUT_Y], buf.z[i], state.cam, home);
    const p0 = parallax(pa[OUT_X], pa[OUT_Y], buf.z[i], state.cam, home);
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;

    if (dx * dx + dy * dy < STREAK_MIN_PX * STREAK_MIN_PX) {
      // Effectively still -- a dot is cheaper and reads the same.
      flush();
      batchStyle = '';
      ctx.fillStyle = style;
      ctx.fillRect(p1.x, p1.y, size, size);
      continue;
    }

    if (style !== batchStyle) {
      flush();
      ctx.strokeStyle = style;
      batchStyle = style;
      ctx.beginPath();
      openPath = true;
    }
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
  }
  flush();

  ctx.globalCompositeOperation = 'source-over';

  // Chart furniture: crisp, unblended, on its own canvas and outside the
  // camera transform so axis labels stay pixel-aligned and legible.
  if (drawsFurniture) {
    for (const { index, weight } of active) {
      formations[index].furniture?.(uctx, weight, local, vp);
    }
  }
}
