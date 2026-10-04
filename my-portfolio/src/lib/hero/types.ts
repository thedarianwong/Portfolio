export interface Camera {
  /** World-space point the camera centres on. */
  x: number;
  y: number;
  zoom: number;
  /** Radians. */
  rot: number;
}

export interface Viewport {
  w: number;
  h: number;
  dpr: number;
  mobile: boolean;
}

/**
 * Everything the renderer is allowed to read. The GSAP timeline tweens these
 * fields and nothing else; render() is a pure function of this object. If the
 * renderer ever reads a clock or a DOM measurement instead, the mp4 export
 * (which seeks rather than plays) silently diverges from the web view.
 */
export interface HeroState {
  cam: Camera;
  /** Six formation weights, 0..1. At most two are non-zero at a time. */
  w: Float32Array;
  /** Timeline position in seconds, 0..24. The only clock the renderer sees. */
  t: number;
  /** Current shot index 0..5, for furniture and the meter. */
  shot: number;
  /** Interpolated atmosphere colour, as a CSS colour string. */
  bg: string;
}

export interface ParticleBuffers {
  n: number;
  /** Stable per-particle randoms in [0,1). */
  r1: Float32Array;
  r2: Float32Array;
  r3: Float32Array;
  /** Shimmer phase, [0,1). */
  ph: Float32Array;
  /** Morph delay, [0,1) -- drives the per-particle stagger. */
  dl: Float32Array;
  /** Depth for parallax, [0,1). 0 = near. */
  z: Float32Array;
  /** Signed lane offset, [-1,1]. Used by flow formations. */
  lane: Float32Array;
}

// Indices into the `out` array that Formation.sample writes.
export const OUT_X = 0;
export const OUT_Y = 1;
export const OUT_R = 2;
export const OUT_G = 3;
export const OUT_B = 4;
export const OUT_A = 5;
export const OUT_SIZE = 6;

export interface Formation {
  readonly id: string;
  /** Recompute viewport-dependent geometry. Called on mount and on resize. */
  layout(vp: Viewport, buf: ParticleBuffers): void;
  /**
   * Write this formation's target for particle `i` at shot-local time `t`
   * into `out` as [x, y, r, g, b, a]. Must be pure w.r.t. its arguments.
   */
  sample(
    i: number,
    t: number,
    vp: Viewport,
    buf: ParticleBuffers,
    out: Float32Array,
  ): void;
  /** Crisp chart furniture on the UI canvas. `weight` is this formation's 0..1 weight. */
  furniture?(
    uctx: CanvasRenderingContext2D,
    weight: number,
    t: number,
    vp: Viewport,
  ): void;
}

export interface Shot {
  readonly index: number;
  readonly id: string;
  /** Chapter id in src/data/story.ts that supplies this shot's atmosphere. */
  readonly chapterId: string;
  /**
   * Second chapter, for the one shot that spans two. Shot 5 covers Side Quests
   * and Boss Battles, so its atmosphere fades orange -> red internally.
   */
  readonly chapterIdEnd?: string;
  readonly title: string;
  /** Absolute timeline seconds this shot begins. */
  readonly start: number;
  /** Headline landing at LAND_A, and the line landing at LAND_B. */
  readonly lineA: string;
  readonly lineB: string;
  /** The single phrase in lineB set in Fraunces italic. Must appear in lineB. */
  readonly emphasis: string;
}
