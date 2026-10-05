import gsap from 'gsap';
import { BEATS } from './beats';
import {
  EXIT_START,
  LAND_A,
  LAND_B,
  SHOT_COUNT,
  SHOT_SECONDS,
  TOTAL_SECONDS,
} from './constants';
import type { HeroState, Viewport } from './types';

/**
 * The card's rotation waypoints, as [absolute seconds, degrees].
 *
 * One monotonic arc, 0 -> 360, never reversing. Faces arrive as a consequence
 * of the turn instead of as separate tricks, and the metaphor comes free: the
 * card turns edge-on exactly when the noise is loudest, and returns to face
 * you at the close.
 *
 *   0deg   front  HOOK     identity face
 *   90deg  edge   PROBLEM  card nearly vanishes while noise storms
 *   110deg 3/4    PRODUCT  the most flattering product angle
 *   180deg back   SPECS    spec sheet, square on
 *   270deg edge   PROOF
 *   360deg front  CLOSE    identity returns, docked
 *
 * Rates vary -- slow through HOLD, fast across a cut -- so it never freezes
 * but never reads as a turntable either.
 */
const CARD_ARC: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [2.4, 18],
  [4, 46],
  [6.4, 90],
  [8, 104],
  [10.4, 128],
  [12, 150],
  [14.4, 180],
  [16, 206],
  [18.4, 270],
  [20, 300],
  [22.4, 352],
  [24, 360],
];

/**
 * Crossfade window. Shot N's EXIT begins at local 3.4s and shot N+1's MORPH
 * ends at its local 0.8s, so the handover spans 1.4s straddling the cut.
 */
const CROSSFADE_START = EXIT_START;
const CROSSFADE_DURATION = 1.4;

/** Absolute timeline seconds for a shot-local offset. */
function at(shot: number, local: number): number {
  return shot * SHOT_SECONDS + local;
}

/**
 * Camera moves. Deliberately restrained: in v2 the camera carried the whole
 * piece, but the product card is the hero object now, and a camera that also
 * swoops would fight it for attention. This is one continuous slow push plus
 * a lateral track on the pipeline beat -- enough that the frame is never
 * static, little enough that the card stays the subject.
 */
function cameraMoves(tl: gsap.core.Timeline, state: HeroState, vp: Viewport): void {
  const cx = vp.w / 2;
  const cy = vp.h / 2;

  tl.set(state.cam, { x: cx, y: cy, zoom: 1, rot: 0 }, 0);

  // One continuous, very slow push across the whole film.
  tl.fromTo(
    state.cam,
    { zoom: 1 },
    { zoom: 1.08, duration: TOTAL_SECONDS, ease: 'none' },
    0,
  );

  // PROOF: track with the flow, slightly slower than the particles, so the
  // stream appears to overtake the camera.
  tl.fromTo(
    state.cam,
    { x: cx - vp.w * 0.04 },
    { x: cx + vp.w * 0.04, duration: SHOT_SECONDS, ease: 'none' },
    at(4, 0),
  );
  tl.to(state.cam, { x: cx, duration: SHOT_SECONDS, ease: 'power2.inOut' }, at(5, 0));
}

/**
 * The DOM half of the piece: the card's rotation arc and the caption reveals.
 * Both ride the SAME timeline as the canvas state, so a seek can never desync
 * them -- which is what the screenshot pass and the video export depend on.
 */
function domTweens(tl: gsap.core.Timeline, root: ParentNode): void {
  const card = root.querySelector<HTMLElement>('[data-card]');

  if (card) {
    gsap.set(card, { rotateY: CARD_ARC[0][1], transformPerspective: 1200 });
    for (let i = 1; i < CARD_ARC.length; i++) {
      const [t0, d0] = CARD_ARC[i - 1];
      const [t1, d1] = CARD_ARC[i];
      tl.to(
        card,
        {
          rotateY: d1,
          duration: t1 - t0,
          // Shared endpoints + inOut keeps velocity continuous across every
          // segment, so the arc varies in rate without ever stopping.
          ease: d1 - d0 > 30 ? 'power2.inOut' : 'none',
        },
        t0,
      );
    }
    // A slow push-in over the first beat, then it simply holds its scale --
    // the rotation is what carries the motion from there.
    tl.fromTo(card, { scale: 0.9 }, { scale: 1, duration: 4, ease: 'power2.out' }, 0);
  }

  for (const beat of BEATS) {
    const box = root.querySelector<HTMLElement>(`[data-caption="${beat.id}"]`);
    if (!box) continue;

    const eyebrow = box.querySelector('[data-caption-eyebrow]');
    const a = box.querySelector('[data-caption-a]');
    const b = box.querySelector('[data-caption-b]');
    const offset = beat.align === 'left' ? -28 : 28;

    gsap.set(box, { opacity: 0 });
    gsap.set([eyebrow, a, b].filter(Boolean), { opacity: 0, x: offset });

    tl.set(box, { opacity: 1 }, beat.start + 0.6);
    tl.to(
      eyebrow,
      { opacity: 1, x: 0, duration: 0.3, ease: 'power3.out' },
      beat.start + LAND_A - 0.25,
    );
    tl.to(a, { opacity: 1, x: 0, duration: 0.35, ease: 'power3.out' }, beat.start + LAND_A);
    tl.to(b, { opacity: 1, x: 0, duration: 0.35, ease: 'power3.out' }, beat.start + LAND_B);

    // Leave during EXIT, so the next beat's cut lands on a clean frame.
    tl.to(
      [eyebrow, a, b].filter(Boolean),
      { opacity: 0, x: -offset * 0.5, duration: 0.4, ease: 'power2.in' },
      beat.start + EXIT_START,
    );
    tl.set(box, { opacity: 0 }, beat.start + SHOT_SECONDS - 0.05);
  }
}

export function buildTimeline(opts: {
  state: HeroState;
  vp: Viewport;
  onFrame: () => void;
  /** Scope for the DOM tweens -- the card and caption layer. */
  root?: ParentNode;
}): gsap.core.Timeline {
  const { state, vp, onFrame, root } = opts;

  const tl = gsap.timeline({
    paused: true,
    // Redraw synchronously on every progress change, including seek(). A
    // canvas that only drew inside rAF would hand the video renderer blank
    // frames.
    onUpdate: onFrame,
  });

  // The renderer's only clock.
  tl.fromTo(
    state,
    { t: 0 },
    { t: TOTAL_SECONDS, duration: TOTAL_SECONDS, ease: 'none' },
    0,
  );

  // Formation weights: one crossfade per cut.
  for (let i = 0; i < SHOT_COUNT - 1; i++) {
    const start = at(i, CROSSFADE_START);
    tl.to(state.w, { [i]: 0, duration: CROSSFADE_DURATION, ease: 'none' }, start);
    tl.to(state.w, { [i + 1]: 1, duration: CROSSFADE_DURATION, ease: 'none' }, start);
  }

  // Beat index steps at each cut. The field colour is NOT tweened -- it is
  // derived from state.shot and cuts hard, because interpolating red into
  // blue passes through purple.
  for (let i = 0; i < SHOT_COUNT; i++) {
    tl.set(state, { shot: i }, at(i, 0));
  }

  cameraMoves(tl, state, vp);
  if (root) domTweens(tl, root);

  // Pin the timeline to exactly TOTAL_SECONDS regardless of where the last
  // tween ends, so frame maths stays exact for the export.
  tl.set({}, {}, TOTAL_SECONDS);

  return tl;
}
