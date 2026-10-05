import { chapters } from '@/data/story';
import { easeInOutCubic, morphProgress } from './buffers';
import { applyCamera, centeredCamera, parallax } from './camera';
import { SHOT_COUNT } from './constants';
import { SHOTS, shotLocalTime } from './shots';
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

export function activeWeights(
  w: Float32Array,
): Array<{ index: number; weight: number }> {
  const out: Array<{ index: number; weight: number }> = [];
  for (let i = 0; i < w.length; i++) {
    if (w[i] > WEIGHT_EPSILON) out.push({ index: i, weight: w[i] });
  }
  return out;
}

function clampIndex(i: number): number {
  return i < 0 ? 0 : i > SHOT_COUNT - 1 ? SHOT_COUNT - 1 : Math.floor(i);
}

function chapterColors(id: string): { bg: string; glow: string } {
  const chapter = chapters.find((c) => c.id === id);
  if (!chapter) throw new Error(`no chapter "${id}" in story.ts`);
  return { bg: chapter.bg, glow: chapter.glow };
}

/**
 * Each shot borrows its background and glow from the webtoon chapter it
 * retells, so /hero shares one palette with the rest of the site. Reading from
 * story.ts rather than copying hex values keeps the two in sync.
 *
 * `bgEnd` is set only for the shot that spans two chapters, which fades
 * between them internally.
 */
export function atmosphereFor(shotIndex: number): {
  bg: string;
  glow: string;
  bgEnd?: string;
} {
  const shot = SHOTS[clampIndex(shotIndex)];
  const start = chapterColors(shot.chapterId);
  if (shot.chapterIdEnd === undefined) return start;
  return { ...start, bgEnd: chapterColors(shot.chapterIdEnd).bg };
}

// Scratch buffers, reused across every particle to keep the hot loop
// allocation-free.
const a = new Float32Array(OUT_SIZE);
const b = new Float32Array(OUT_SIZE);

/**
 * Draws one frame. A pure function of `state` -- it reads no clock and
 * measures no DOM, which is what lets the same code serve the scrubbed web
 * view and the frame-by-frame video export.
 *
 * `fade` is the trail-decay factor for this frame. The trail buffer is the one
 * piece of real state here: it accumulates across frames, so a cold seek shows
 * no trails until a few frames have run.
 */
export function render(
  ctx: CanvasRenderingContext2D,
  uctx: CanvasRenderingContext2D,
  state: HeroState,
  vp: Viewport,
  buf: ParticleBuffers,
  formations: Formation[],
  fade: number,
): void {
  const active = activeWeights(state.w);
  const local = shotLocalTime(state.t);

  // Fade the previous frame rather than clearing it -- that is what produces
  // the motion trails. Identity transform so the fade covers device pixels.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = `rgba(0,0,0,${fade})`;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  uctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
  uctx.clearRect(0, 0, vp.w, vp.h);

  if (active.length === 0) {
    ctx.globalCompositeOperation = 'source-over';
    return;
  }

  applyCamera(ctx, state.cam, vp);
  ctx.globalCompositeOperation = 'lighter';

  const size = vp.mobile ? 1.8 : 2.1;
  // Parallax is measured against the camera's neutral position, so a still
  // camera leaves formation geometry exactly as authored.
  const home = centeredCamera(vp);
  // The last active index is the incoming formation; the first is outgoing.
  const primary = active[active.length - 1];
  const secondary = active.length > 1 ? active[0] : null;

  for (let i = 0; i < buf.n; i++) {
    formations[primary.index].sample(i, local, vp, buf, a);

    if (secondary) {
      // Crossfade, staggered per particle so the cloud reforms as a wave.
      const e = easeInOutCubic(morphProgress(primary.weight, buf.dl[i]));
      formations[secondary.index].sample(i, local, vp, buf, b);
      for (let k = 0; k < OUT_SIZE; k++) {
        a[k] = b[k] + (a[k] - b[k]) * e;
      }
    }

    if (a[OUT_A] < 0.02) continue;

    const p = parallax(a[OUT_X], a[OUT_Y], buf.z[i], state.cam, home);
    ctx.fillStyle = `rgba(${a[OUT_R] | 0},${a[OUT_G] | 0},${a[OUT_B] | 0},${a[
      OUT_A
    ].toFixed(2)})`;
    ctx.fillRect(p.x, p.y, size, size);
  }

  ctx.globalCompositeOperation = 'source-over';

  // Chart furniture: crisp, unblended, on its own canvas and outside the
  // camera transform so axis labels stay pixel-aligned and legible.
  for (const { index, weight } of active) {
    formations[index].furniture?.(uctx, weight, local, vp);
  }
}
