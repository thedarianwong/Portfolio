import gsap from 'gsap';
import { EXIT_START, SHOT_COUNT, SHOT_SECONDS, TOTAL_SECONDS } from './constants';
import type { HeroState, Viewport } from './types';


/**
 * Crossfade window. Shot N's EXIT begins at local 3.4s and shot N+1's MORPH
 * ends at its local 0.8s, so the handover spans 1.4s straddling the cut.
 */
const CROSSFADE_START = EXIT_START;
const CROSSFADE_DURATION = 0.9;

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

export function buildTimeline(opts: {
  state: HeroState;
  vp: Viewport;
  onFrame: () => void;
}): gsap.core.Timeline {
  const { state, vp, onFrame } = opts;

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

  // Pin the timeline to exactly TOTAL_SECONDS regardless of where the last
  // tween ends, so frame maths stays exact for the export.
  tl.set({}, {}, TOTAL_SECONDS);

  return tl;
}
