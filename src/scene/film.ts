// The film pass: one golden-hour look for every room (ADR-005). Flat painted steps, a navy pen line where one
// thing ends and another begins, late sun through slatted windows, purple shade, a few motes of dust.
//
// The room comes from the scene's own state (hall.ts tells this module which place is on show; nothing here reads the
// URL). A change of room blends over FILM_BLEND_SECONDS; it is set at once when the change is covered (a walk-in's black,
// the first frame, a held frame), so a walk-in never shows the grade moving.
import * as THREE from 'three/webgpu';
import { abs, dot, exp, float, floor, fract, length, max, min, mix, screenSize, screenUV, sin, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import type { PlaceId, QualityTier } from '../types';
import { type ClearRect, fillMask, MASK_H, MASK_W } from './readable';

/** What differs from room to room: how much sun gets in, the colour of the shade, and how much of the bloom is kept. */
export interface RoomFilm {
  /** 0 no sun .. 1 full: the strength of the window light and the leak around it. */
  sun: number;
  /** Added to dark parts, bottom of the screen up (linear RGB). */
  shade: readonly [number, number, number];
  /** Where the eye goes: the share of light kept at the picture's edges, full in the middle. 1 is even light. */
  focus: number;
  /** 1 keeps the bloom as it is; below 1 holds back the glow of lamps in rooms that are meant to be dim. */
  bloom: number;
}

const WARM_SHADE = [0.034, 0.015, 0.06] as const;

/** The named numbers for each room. The gym with the lights low (personal) has the least sun and the least bloom. */
export const FILM_ROOMS: Readonly<Record<PlaceId, RoomFilm>> = {
  court: { sun: 0.85, shade: [0.034, 0.015, 0.064], focus: 0.78, bloom: 1 },
  education: { sun: 0.6, shade: [0.04, 0.016, 0.078], focus: 0.8, bloom: 1 },
  projects: { sun: 0.7, shade: [0.034, 0.015, 0.058], focus: 0.5, bloom: 1 },
  press: { sun: 0.6, shade: [0.03, 0.016, 0.055], focus: 0.6, bloom: 1 },
  work: { sun: 0.75, shade: WARM_SHADE, focus: 0.66, bloom: 0.12 },
  research: { sun: 0.8, shade: [0.032, 0.014, 0.062], focus: 0.62, bloom: 1 },
  personal: { sun: 0.38, shade: [0.018, 0.011, 0.042], focus: 0.9, bloom: 0.12 },
};

/** The same in every room: the sun's colour, and the tint of the lit and the unlit parts. One look, not seven. */
export const FILM_LOOK = {
  sun: [1, 0.5, 0.2],
  lit: [1.05, 0.98, 0.91],
  unlit: [1.03, 0.95, 1.06],
  ink: [0.006, 0.022, 0.06],
  /** How rich the colours are in the dark, in the light, and the share kept at the picture's edges. */
  colourDark: 0.97,
  colourLight: 1.3,
  colourEdge: 0.85,
  /** How far darks and lights are pulled apart, and where a middle grey (0.2) lands: darks stay dark and the light shows what matters. */
  contrast: 1.36,
  middle: 0.3,
  /** Steps of brightness in the painted look. */
  steps: 7,
} as const;

/**
 * The glare, for every room at once (Darian 2027-01-01: "less strong, so everything looks sharp and clear", then again, as the haze still greyed the colours):
 * the share kept of the window light, of the haze over dark parts, and of the glow round lamps. 1 is the first approved draft.
 */
export const FILM_GLARE = { light: 0.36, haze: 0.18, bloom: 0.45 } as const;

/** How much of the window light (sunbeam, leak, dust) is kept off a readable thing: 1 would be none at all. The shade tint is never held back, and the bloom over words fades over a wide feather, so a zone cannot be seen as a shape. */
export const FILM_HELD = 0.7;

/** Seconds for a blend to get most of the way (95%). */
export const FILM_BLEND_SECONDS = 0.7;

/** How the pass is built per tier. The colours are the same everywhere; only how the lines and dust are found differs. */
export interface FilmDetail {
  /** Depth reads for the pen line: 5 = both directions across each of two axes, 3 = one side of each axis, 0 = no pen line (only to measure). */
  inkReads: 0 | 3 | 5;
  /** Dust in the light. */
  motes: boolean;
}
export const FILM_DETAIL: Readonly<Record<QualityTier, FilmDetail>> = {
  high: { inkReads: 5, motes: true },
  medium: { inkReads: 5, motes: true },
  low: { inkReads: 3, motes: false },
};

/**
 * The detail a tier gets. Debug and preview builds (never production, the condition is a build-time constant) take
 * `?film=full|cheap|bare` to measure one version on another tier's screen.
 */
export function filmDetailFor(tier: QualityTier, search = ''): FilmDetail {
  if (import.meta.env.DEV || import.meta.env.VITE_HALL_DEBUG === '1') {
    const v = new URLSearchParams(search).get('film');
    if (v === 'full') return FILM_DETAIL.high;
    if (v === 'cheap') return FILM_DETAIL.low;
    if (v === 'bare') return { inkReads: 0, motes: false };
  }
  return FILM_DETAIL[tier];
}

export interface FilmValues {
  sun: number;
  shade: [number, number, number];
  focus: number;
  bloom: number;
}

const valuesOf = (r: RoomFilm): FilmValues => ({ sun: r.sun, shade: [...r.shade], focus: r.focus, bloom: r.bloom });

/** The blend state, with no Three.js in it: the numbers the pass reads each frame. */
export class FilmBlend {
  readonly current: FilmValues;
  private goal: FilmValues;
  private room: PlaceId;

  constructor(room: PlaceId = 'court') {
    this.room = room;
    this.goal = valuesOf(FILM_ROOMS[room]);
    this.current = valuesOf(FILM_ROOMS[room]);
  }

  get target(): PlaceId {
    return this.room;
  }

  /** Aim at a room. `now` puts the grade there at once (covered changes); otherwise it glides. */
  setRoom(room: PlaceId, now: boolean): void {
    this.room = room;
    this.goal = valuesOf(FILM_ROOMS[room]);
    if (now) this.settle();
  }

  /** Moves toward the goal by `dt` seconds. Returns true while it is still moving. */
  step(dt: number): boolean {
    if (!(dt > 0)) return this.moving();
    const k = 1 - Math.exp((-dt * 3) / FILM_BLEND_SECONDS);
    this.current.sun += (this.goal.sun - this.current.sun) * k;
    this.current.bloom += (this.goal.bloom - this.current.bloom) * k;
    this.current.focus += (this.goal.focus - this.current.focus) * k;
    for (let i = 0; i < 3; i++) this.current.shade[i] = (this.current.shade[i] as number) + ((this.goal.shade[i] as number) - (this.current.shade[i] as number)) * k;
    if (this.distance() < 1e-3) this.settle();
    return this.moving();
  }

  settle(): void {
    this.current.sun = this.goal.sun;
    this.current.bloom = this.goal.bloom;
    this.current.focus = this.goal.focus;
    for (let i = 0; i < 3; i++) this.current.shade[i] = this.goal.shade[i] as number;
  }

  moving(): boolean {
    return this.distance() > 0;
  }

  private distance(): number {
    let d = Math.abs(this.goal.sun - this.current.sun) + Math.abs(this.goal.bloom - this.current.bloom) + Math.abs(this.goal.focus - this.current.focus);
    for (let i = 0; i < 3; i++) d += Math.abs((this.goal.shade[i] as number) - (this.current.shade[i] as number));
    return d;
  }
}

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

export interface Film {
  readonly blend: FilmBlend;
  /** How much of the picture is lit, 0 (black: the pass adds nothing) to 1. Set by the scene from its light levels each frame. */
  cover: number;
  /** The bloom's gain at each pixel, for the pipeline to multiply its bloom by: the room's gain, none over readable things. */
  readonly bloomGain: F;
  /** Boxes on the screen (0..1, y up) where the film keeps its light off: the words, from readable.ts. Set before each draw. */
  setClear(rects: readonly ClearRect[], count?: number): void;
  /** How many times the mask was refilled and uploaded (a still camera adds none). */
  readonly uploads: number;
  /** Frees the mask texture. */
  dispose(): void;
  /** Builds the grade over `out` (the scene colour with its bloom and vignette). */
  grade(out: unknown, scenePass: { getTextureNode(name: string): unknown }, camera: THREE.Camera, detail: FilmDetail): unknown;
  /** Copies the blend into the shader's numbers: call once before each draw. */
  sync(): void;
}

/** Boxes that moved less than this (summed over their four edges, in screen shares) keep the last mask: a tenth of a texel. */
const MASK_STILL = 0.1 / MASK_W;

export function createFilm(room: PlaceId = 'court'): Film {
  const blend = new FilmBlend(room);
  const amt = uniform(blend.current.sun);
  const shadeU = uniform(new THREE.Vector3(...blend.current.shade));
  const gain = uniform(blend.current.bloom);
  const focusU = uniform(blend.current.focus);
  const coverU = uniform(1);
  // Where words are: a coarse mask, filtered linearly so its edge is soft. Light and glow are held back there by HELD.
  const maskData = new Uint8Array(MASK_W * MASK_H);
  const maskTex = new THREE.DataTexture(maskData, MASK_W, MASK_H, THREE.RedFormat, THREE.UnsignedByteType);
  maskTex.magFilter = THREE.LinearFilter;
  maskTex.minFilter = THREE.LinearFilter;
  maskTex.needsUpdate = true;
  let last = new Float32Array(64);
  let lastCount = 0;
  const inWords = texture(maskTex, vec2(screenUV.x, screenUV.y.oneMinus())).r; // the mask's rows run top down, screenUV's up: measured on both backends
  const keep = float(1).sub(inWords.mul(FILM_HELD)) as never as F;
  const SUN = vec3(...FILM_LOOK.sun) as V3;
  const HI = vec3(...FILM_LOOK.lit) as V3;
  const LO = vec3(...FILM_LOOK.unlit) as V3;

  const film: Film = {
    blend,
    cover: 1,
    uploads: 0,
    // The glow of an emissive word lifts the plate behind it and costs contrast: over words the bloom is held back with the window light.
    bloomGain: gain.mul(keep) as never as F,
    setClear(rects, count = rects.length) {
      // The mask is refilled and uploaded only when a box moved by at least a texel's tenth: a still camera costs nothing.
      let same = count === lastCount;
      for (let i = 0; same && i < count; i++) {
        const r = rects[i] as ClearRect;
        same = Math.abs(r.x0 - last[i * 4]!) + Math.abs(r.y0 - last[i * 4 + 1]!) + Math.abs(r.x1 - last[i * 4 + 2]!) + Math.abs(r.y1 - last[i * 4 + 3]!) < MASK_STILL;
      }
      if (same) return;
      if (count * 4 > last.length) last = new Float32Array(count * 8);
      for (let i = 0; i < count; i++) {
        const r = rects[i] as ClearRect;
        last[i * 4] = r.x0;
        last[i * 4 + 1] = r.y0;
        last[i * 4 + 2] = r.x1;
        last[i * 4 + 3] = r.y1;
      }
      lastCount = count;
      (film as { uploads: number }).uploads++;
      fillMask(maskData, rects, count);
      maskTex.needsUpdate = true;
    },
    dispose() {
      maskTex.dispose();
    },
    sync() {
      amt.value = blend.current.sun * FILM_GLARE.light;
      coverU.value = film.cover;
      focusU.value = blend.current.focus;
      gain.value = blend.current.bloom * FILM_GLARE.bloom;
      (shadeU.value as THREE.Vector3).fromArray(blend.current.shade).multiplyScalar(FILM_GLARE.haze);
    },
    grade(out, scenePass, camera, detail) {
      const AMT = amt as never as F;
      const SHADE = shadeU as never as V3;
      const BLACK = coverU as never as F; // 0 in black: nothing is added to it
      const COVER = BLACK; // black stays black
      const c0 = (out as ReturnType<typeof vec4>).rgb;
      // flat painted steps, as in cel animation
      const l0 = max(dot(c0, vec3(0.3, 0.55, 0.15)), 0.0001);
      const e0 = l0.sqrt().mul(FILM_LOOK.steps);
      const step = floor(e0).add(smoothstep(0.36, 0.64, fract(e0))).div(FILM_LOOK.steps);
      const c3 = c0.mul(mix(float(1), step.mul(step).div(l0).clamp(0.5, 1.6), 0.5));
      const lum = dot(c3, vec3(0.3, 0.55, 0.15));
      // The light does the pointing: full in the middle, where the things to look at are, and less toward the edges, by the room's share.
      const edgeward = smoothstep(0.25, 0.8, length(vec2(screenUV.x.sub(0.5), screenUV.y.sub(0.52).mul(0.85))));
      const focus = mix(float(1), focusU as never as F, edgeward);
      // Colour follows light: lit things keep their colour, dark and outer parts are quieter. Contrast works on brightness alone: on each
      // channel it pushed every colour outward, and walls and wood were as loud as the plates (Darian 2027-01-01: "over saturated").
      const L = max(lum, 0.0001);
      const sat = mix(float(FILM_LOOK.colourDark), FILM_LOOK.colourLight, smoothstep(0.02, 0.28, L)).mul(mix(float(1), FILM_LOOK.colourEdge, edgeward));
      const stretch = L.div(0.2).pow(FILM_LOOK.contrast).mul(FILM_LOOK.middle).div(L);
      const film = max(mix(vec3(L), c3, sat), 0).mul(stretch).mul(focus).mul(mix(LO, HI, smoothstep(0.04, 0.6, lum)));
      const dark = float(1).sub(lum.mul(1.5).clamp(0, 1));

      // ink: a navy pen line where one thing ends and another begins (depth, second difference across each axis)
      const depthTex = scenePass.getTextureNode('depth') as { sample(u: unknown): { x: F } };
      const near = (camera as THREE.PerspectiveCamera).near;
      const inv = (ox: number, oy: number): F => float(1).sub(depthTex.sample(screenUV.add(vec2(ox, oy).mul(2.1).div(screenSize))).x);
      const mid = detail.inkReads === 0 ? float(1) : inv(0, 0);
      const edge =
        detail.inkReads === 0
          ? float(0)
          : detail.inkReads === 5
          ? max(abs(inv(1, 0).add(inv(-1, 0)).sub(mid.mul(2))), abs(inv(0, 1).add(inv(0, -1)).sub(mid.mul(2)))).div(max(mid, 0.00001))
          : max(abs(inv(1, 0).sub(mid)), abs(inv(0, 1).sub(mid))).div(max(mid, 0.00001)).mul(0.5);
      const far = float(near).div(max(mid, 0.00001));
      const ink = smoothstep(0.025, 0.085, edge).mul(smoothstep(24, 9, far)).mul(0.88).mul(BLACK); // the pen line stays round a plate's edge; words have no depth edge of their own
      // No contrast change over words: it showed as dark and red halos round plates and jerseys. Legibility is painted in.
      const drawn = mix(film, vec3(...FILM_LOOK.ink), ink);

      // the window light: slats, a glow where it comes in, and a dim leak around the corner
      const shade = SHADE.mul(dark).mul(smoothstep(1.3, 0.1, screenUV.y));
      const asp = screenSize.x.div(screenSize.y);
      const p = vec2(screenUV.x.mul(asp), screenUV.y);
      const fit = asp.clamp(0.62, 1);
      const from = p.sub(vec2(asp.mul(1.02), -0.08)).div(fit);
      const along = dot(from, vec2(-0.66, 0.75));
      const across = dot(from, vec2(0.75, 0.66));
      const bars = smoothstep(0.1, 0.6, sin(across.mul(21).add(1.1)).mul(0.5).add(0.5)).mul(0.85).add(0.15);
      const inside = smoothstep(0.36, 0.1, across.add(along.mul(0.1)).abs());
      const calm = smoothstep(0.4, 1.2, asp).mul(0.45).add(0.55);
      const clear = smoothstep(0.16, 0.56, length(vec2(screenUV.x.sub(0.5), screenUV.y.sub(0.5).mul(0.8)))).mul(0.72).add(0.28);
      const sun = clear.mul(bars).mul(inside).mul(exp(along.max(0).mul(-1.9))).mul(smoothstep(-0.1, 0.2, along)).mul(AMT).mul(calm);
      const leak = clear.mul(exp(length(from).mul(-3.1))).mul(AMT).mul(calm);
      // Only the window light is held back over words (keep); softly, the mask being blurred.
      let light: unknown = SUN.mul(SUN).mul(sun.mul(0.5).add(leak.mul(0.6)));
      if (detail.motes) {
        const cell = p.mul(13).add(vec2(0.3, 0.7));
        const id = floor(cell);
        const r1 = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5453));
        const r2 = fract(sin(dot(id, vec2(269.5, 183.3))).mul(43758.5453));
        const mote = smoothstep(r1.mul(0.05).add(0.035), 0.012, length(fract(cell).sub(vec2(r1.mul(0.6).add(0.2), r2.mul(0.6).add(0.2))))).mul(smoothstep(0.45, 0.95, r2)).mul(sun.mul(1.6).add(AMT.mul(0.04)));
        light = (light as V3).add(vec3(1, 0.86, 0.6).mul(mote.mul(0.5)));
      }
      // Already-bright pictures (the lit tunnel before the black) take less of the window light, so the film never whitens them.
      const damp = float(1).sub(lum.mul(0.7).clamp(0, 0.6));
      const warm = min(sun.add(leak), 1).mul(damp);
      return vec4(drawn.add(shade.mul(clear.mul(0.15).add(0.85)).mul(COVER)).mul(mix(vec3(1), SUN.mul(1.25), warm.mul(0.8))).add((light as V3).mul(COVER).mul(keep).mul(damp)), 1);
    },
  };
  return film;
}

/** How lit the picture is, from the scene's light levels (each 0..1): black at 0, fully lit from 0.03 up: a dim house (0.16) is still a lit picture. */
export function coverOf(levels: Iterable<number>): number {
  let top = 0;
  for (const v of levels) if (v > top) top = v;
  const k = Math.min(1, Math.max(0, top / 0.03));
  return k * k * (3 - 2 * k);
}
