import gsap from 'gsap';
import { EXIT_START, SHOT_COUNT, SHOT_SECONDS, TOTAL_SECONDS } from './constants';
import { atmosphereFor } from './engine';
import type { HeroState, Viewport } from './types';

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
 * Camera keyframes per shot. See STORYBOARD.md section 3 -- each shot gets one
 * distinct move, and the moves are deliberately not repeated: the orbit
 * happens once, the lock-off happens once, so each reads as a choice.
 */
function cameraMoves(tl: gsap.core.Timeline, state: HeroState, vp: Viewport): void {
  const cx = vp.w / 2;
  const cy = vp.h / 2;

  // Shot 1 -- slow push-in with a counter-drift.
  tl.set(state.cam, { x: cx, y: cy, zoom: 1, rot: 0 }, 0);
  tl.to(state.cam, { zoom: 1.12, rot: 0.035, duration: 4, ease: 'none' }, at(0, 0));

  // Shot 2 -- whip-pan L->R stopping ON the word at LAND_A, then rack in.
  tl.set(state.cam, { x: vp.w * 0.28, rot: 0 }, at(1, 0));
  tl.to(state.cam, { x: vp.w * 0.72, duration: 1.4, ease: 'power4.out' }, at(1, 0));
  tl.to(state.cam, { zoom: 1.75, duration: 1.0, ease: 'power2.inOut' }, at(1, 1.4));
  tl.to(state.cam, { zoom: 1.05, duration: 1.2, ease: 'power2.inOut' }, at(1, 2.4));

  // Shot 3 -- the only orbit, with a zoom dip at the midpoint.
  tl.set(state.cam, { x: cx, y: cy }, at(2, 0));
  tl.fromTo(
    state.cam,
    { rot: -0.05 },
    { rot: 0.05, duration: 4, ease: 'sine.inOut' },
    at(2, 0),
  );
  tl.to(state.cam, { zoom: 0.92, duration: 2, ease: 'sine.inOut' }, at(2, 0));
  tl.to(state.cam, { zoom: 1.08, duration: 2, ease: 'sine.inOut' }, at(2, 2));

  // Shot 4 -- lock-off, plus five 4% snap-zoom punches 160ms apart. After
  // shot 3's orbit, stillness reads as emphasis.
  tl.set(state.cam, { x: cx, y: cy, zoom: 1, rot: 0 }, at(3, 0));
  for (let k = 0; k < 5; k++) {
    const punchAt = at(3, 1.4 + k * 0.16);
    tl.to(state.cam, { zoom: 1.04, duration: 0.06, ease: 'power2.out' }, punchAt);
    tl.to(state.cam, { zoom: 1, duration: 0.1, ease: 'power2.in' }, punchAt + 0.06);
  }

  // Shot 5 -- lateral tracking shot, no zoom, no rotation. Pure travel is the
  // right grammar for a pipeline.
  tl.set(state.cam, { y: cy, zoom: 1, rot: 0 }, at(4, 0));
  tl.fromTo(
    state.cam,
    { x: vp.w * 0.34 },
    { x: vp.w * 0.66, duration: 4, ease: 'none' },
    at(4, 0),
  );

  // Shot 6 -- pull back, arriving exactly as the name becomes legible at
  // LAND_A. Settling after that would feel sloppy; before it, early.
  tl.set(state.cam, { x: cx, y: cy, rot: 0 }, at(5, 0));
  tl.fromTo(
    state.cam,
    { zoom: 1.25 },
    { zoom: 1, duration: 1.4, ease: 'expo.out' },
    at(5, 0),
  );
}

/**
 * The single source of truth for the piece. Built paused so that whoever owns
 * playback can drive it: ScrollTrigger on the web, HyperFrames for video.
 *
 * Never attach a ScrollTrigger to this timeline -- that transfers ownership of
 * the playhead and breaks seeking, which is what the mp4 export depends on.
 */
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

  // Shot index steps at each cut; atmosphere cross-fades into it.
  tl.set(state, { bg: atmosphereFor(0).bg }, 0);
  for (let i = 0; i < SHOT_COUNT; i++) {
    tl.set(state, { shot: i }, at(i, 0));
    if (i > 0) {
      tl.to(
        state,
        { bg: atmosphereFor(i).bg, duration: CROSSFADE_DURATION, ease: 'none' },
        at(i - 1, CROSSFADE_START),
      );
    }
    // The one shot spanning two chapters fades again inside itself.
    const { bgEnd } = atmosphereFor(i);
    if (bgEnd !== undefined) {
      tl.to(state, { bg: bgEnd, duration: 1.6, ease: 'none' }, at(i, 1.4));
    }
  }

  cameraMoves(tl, state, vp);

  // Pin the timeline to exactly TOTAL_SECONDS regardless of where the last
  // tween ends, so frame maths stays exact for the export.
  tl.set({}, {}, TOTAL_SECONDS);

  return tl;
}
