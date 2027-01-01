// Canvas paint for the court (M5-C): the four tunnel labels and the jumbotron's faces. The words are the page's own
// (`SceneDeps.roomNames`, `SceneDeps.hallOf`); the page also holds them as HTML, so nothing here is exhibit text.
// No DOM (tests, node) or no 2D context: every function returns null and the caller builds a plain board.
import * as THREE from 'three/webgpu';
import { SIGN } from './courtLayout';

export interface Atlas {
  texture: THREE.CanvasTexture;
  /** u0, v0, u1, v1 of each cell, in texture space (v up). */
  rects: Record<string, readonly [number, number, number, number]>;
}

const FONT = '"Helvetica Neue", Helvetica, Arial, system-ui, sans-serif';

function canvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  return g ? { c, g } : null;
}

function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const rect = (x: number, y: number, w: number, h: number, W: number, H: number): readonly [number, number, number, number] => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];

/** The biggest font size in px (at most `max`) at which every line fits `width`. */
function fit(g: CanvasRenderingContext2D, lines: readonly string[], width: number, max: number): number {
  let px = max;
  g.font = `800 ${px}px ${FONT}`;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  if (widest > width) px = Math.floor((px * width) / widest);
  return px;
}

/**
 * The colour a tunnel's label rim is drawn in: the room's colour, lifted to a lightness the lit frame and strips show it at
 * (the dark room colours read as another hue next to a lit edge), same hue and saturation.
 */
export function edgeColour(field: string): string {
  const c = new THREE.Color(field);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return `#${c.setHSL(hsl.h, hsl.s, Math.max(hsl.l, 0.55)).getHexString()}`;
}

/** Dark rows between stacked label cells, and the inset of each cell's UVs: bilinear and mip sampling at a cell's edge must never reach its neighbour's rim. */
export const LABEL_GUTTER = 32;
export const LABEL_INSET = 2;
/** The tunnel names' plate and letters (contrast tested in legibility.test.ts). */
export const LABEL_PLATE = '#12395c';
export const LABEL_LETTER = '#f4f6fa';
export const LABEL_CELL = { w: 1024, h: Math.round(1024 * (SIGN.h / SIGN.w)) } as const;

/**
 * One cell per tunnel label, stacked: a dark plate with a rim in the room's colour and the room's name in white,
 * with at least 0.05 of the plate's width as padding either side. `fields` are the room colours.
 */
export function paintLabels(names: ReadonlyArray<{ key: string; text: string; field: string }>): Atlas | null {
  const { w, h } = LABEL_CELL;
  const made = canvas(w, (h + LABEL_GUTTER) * names.length);
  if (!made) return null;
  const { c, g } = made;
  const rects: Atlas['rects'] = {};
  g.fillStyle = LABEL_PLATE;
  g.fillRect(0, 0, c.width, c.height); // the gutters are the plate's own dark
  names.forEach((n, i) => {
    const y = i * (h + LABEL_GUTTER);
    g.fillStyle = LABEL_PLATE;
    g.fillRect(0, y, w, h);
    g.strokeStyle = edgeColour(n.field);
    g.lineWidth = 20;
    g.strokeRect(10, y + 10, w - 20, h - 20); // the whole rim inside the cell
    const px = fit(g, [n.text], w * 0.88, Math.round(h * 0.64));
    g.font = `800 ${px}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = LABEL_LETTER;
    g.fillText(n.text, w / 2, y + h / 2 + px * 0.04);
    rects[n.key] = rect(LABEL_INSET, y + LABEL_INSET, w - 2 * LABEL_INSET, h - 2 * LABEL_INSET, c.width, c.height);
  });
  return { texture: texture(c), rects };
}

/** The board's letters and the plate they sit on (contrast 11.5 : 1, tested in legibility.test.ts). */
export const LETTER = '#fffaf0';
export const PLATE = '#0e3a60';
/** A thin dark edge round each letter: it keeps the letters' outline hard against bright light, where a glow would soften it. */
const PLATE_EDGE = '#0a2a48';

/** One line of lit letters with a hard edge: a narrow outline under the fill, and no blur of any kind. */
function crisp(g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, fill: string, edge: string): void {
  g.shadowBlur = 0;
  g.lineJoin = 'round';
  g.lineWidth = Math.max(2, px * 0.05);
  g.strokeStyle = edge;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

/** A lit board: dark blue with a thin rim and the lines in lit letters, as large as fit. */
function drawBoard(g: CanvasRenderingContext2D, cx: { x: number; y: number; w: number; h: number }, lines: readonly string[]): void {
  g.fillStyle = PLATE;
  g.fillRect(cx.x, cx.y, cx.w, cx.h);
  g.strokeStyle = '#8ccbea';
  g.lineWidth = 8;
  g.strokeRect(cx.x + 14, cx.y + 14, cx.w - 28, cx.h - 28);
  const px = fit(g, lines, cx.w * 0.8, Math.floor((cx.h * 0.62) / lines.length));
  g.font = `800 ${px}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((l, i) => crisp(g, l, cx.x + cx.w / 2, cx.y + cx.h / 2 + (i - (lines.length - 1) / 2) * px * 1.05, px, LETTER, PLATE_EDGE));
}

export const JUMBO_CELLS = { wide: { x: 0, y: 0, w: 1024, h: 480 }, tall: { x: 0, y: 512, w: 384, h: 480 } } as const;

/** The jumbotron's faces: the name on one line on the long faces, on two lines on the ends. Letters lit, board dark blue. */
export function paintJumbotron(name: string): Atlas | null {
  const made = canvas(1024, 1024);
  if (!made) return null;
  const { c, g } = made;
  const text = name.toUpperCase();
  const words = text.split(/\s+/);
  const cell = (cx: { x: number; y: number; w: number; h: number }, lines: readonly string[]): void => drawBoard(g, cx, lines);
  cell(JUMBO_CELLS.wide, [text]);
  cell(JUMBO_CELLS.tall, words.length > 1 ? words : [text]);
  const W = c.width;
  const H = c.height;
  const r = (k: { x: number; y: number; w: number; h: number }): readonly [number, number, number, number] => rect(k.x, k.y, k.w, k.h, W, H);
  return { texture: texture(c), rects: { wide: r(JUMBO_CELLS.wide), tall: r(JUMBO_CELLS.tall) } };
}

/** Where the ring screen's four sides are centred along its u (0..1 once round the ring; the model's own layout, see blender/jumbotron.py). */
export const RING_U = { south: 0.834, north: 0.334 } as const;

/** The flat frame the ring's words are drawn in: 5.2 m wide, 0.82 m high, 494 px per metre. */
const WORLD = { w: 2568, h: 406 } as const;
/** The straight part of a long side in ring-texture pixels (5.2 m of the 16.57 m ring, over 4096 px). */
const SIDE_PX = 1285;

export interface Screens {
  /** The two long faces. */
  wide: THREE.CanvasTexture;
  /** The two ends. */
  tall: THREE.CanvasTexture;
  ring: THREE.CanvasTexture;
  /** Repaints the ring screen with a line of words (the room faced) on its two long sides. */
  setRing(text: string): void;
}

/** The scorer's table front: a dark LED board, the lines in lit letters (name big, the title under it). `aspect` is width over height. */
export function paintLedBoard(lines: readonly string[], aspect: number): THREE.CanvasTexture | null {
  const w = 1024;
  const h = Math.max(64, Math.round(w / aspect));
  const b = canvas(w, h);
  if (!b) return null;
  const { g } = b;
  g.fillStyle = '#0d2c48';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255, 170, 70, 0.05)';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const sizes = [0.5, 0.3];
  lines.slice(0, 2).forEach((t, i) => {
    const px = fit(g, [t.toUpperCase()], w * 0.86, h * (sizes[i] as number));
    g.font = `800 ${px}px ${FONT}`;
    crisp(g, t.toUpperCase(), w / 2, h * (lines.length > 1 ? (i === 0 ? 0.36 : 0.76) : 0.5), px, i === 0 ? '#fff0d0' : '#f8d28c', '#0d2c48');
  });
  const t = texture(b.c);
  return t;
}

/** The model jumbotron's screens: the name on the main faces (one line on the long ones, two on the ends) and the ring screen's words. */
export function paintScreens(name: string, ringText: string): Screens | null {
  const long = canvas(1024, 369);
  const end = canvas(512, 553);
  const ring = canvas(4096, 128);
  const world = canvas(WORLD.w, WORLD.h);
  const side = canvas(SIDE_PX, 128);
  if (!long || !end || !ring || !world || !side) return null;
  const text = name.toUpperCase();
  const words = text.split(/\s+/);
  drawBoard(long.g, { x: 0, y: 0, w: 1024, h: 369 }, [text]);
  drawBoard(end.g, { x: 0, y: 0, w: 512, h: 553 }, words.length > 1 ? words : [text]);
  const setRing = (words2: string): void => {
    const { g } = ring;
    g.fillStyle = PLATE;
    g.fillRect(0, 0, 4096, 128);
    g.fillStyle = '#8ccbea';
    g.fillRect(0, 6, 4096, 6);
    g.fillRect(0, 116, 4096, 6);
    const t = words2.toUpperCase();
    // The band is a trapezoid (its bottom edge is shorter than its top by RING_TAPER), and only 5.2 m of each long side is straight.
    // So the words are drawn upright in a flat frame of that straight side, then laid onto the texture a row at a time, each row
    // stretched by what the band's width is at that height: the letters stand upright and even in the world.
    const w = world.g;
    w.clearRect(0, 0, WORLD.w, WORLD.h);
    // Tall as the band allows (0.66 of it), so a short word like MYCAREER stands large; a long one is held by the width.
    const px = fit(w, [t], WORLD.w * 0.92, WORLD.h * 0.66);
    w.font = `800 ${px}px ${FONT}`;
    w.textAlign = 'center';
    w.textBaseline = 'middle';
    crisp(w, t, WORLD.w / 2, WORLD.h / 2, px, LETTER, PLATE_EDGE);
    // Each long side is one trapezoid of two triangles, so the texture lands on it with a different slant in each half. Undo that
    // pixel by pixel: for every texel find the metre of the flat frame it ends up on (the model's own numbers) and take the colour there.
    const src = w.getImageData(0, 0, WORLD.w, WORLD.h).data;
    const out = side.g.createImageData(SIDE_PX, 128);
    for (let r = 0; r < 128; r++) {
      const v = 1 - (r + 0.5) / 128;
      for (let i = 0; i < SIDE_PX; i++) {
        const u = (i + 0.5) / SIDE_PX;
        // Triangle A (below the diagonal) and B (above it) of the quad: bottom edge +-2.3 m, top edge +-2.6 m.
        const x = u >= v ? -2.3 + 4.6 * u + 0.3 * v : -2.3 + 5.2 * u - 0.3 * v;
        const sx = Math.min(WORLD.w - 1, Math.max(0, Math.floor(((x + 2.6) / 5.2) * WORLD.w)));
        const sy = Math.min(WORLD.h - 1, Math.floor((1 - v) * WORLD.h));
        const k = (sy * WORLD.w + sx) * 4;
        const o = (r * SIDE_PX + i) * 4;
        out.data[o] = src[k] as number;
        out.data[o + 1] = src[k + 1] as number;
        out.data[o + 2] = src[k + 2] as number;
        out.data[o + 3] = src[k + 3] as number;
      }
    }
    side.g.putImageData(out, 0, 0);
    for (const u of [RING_U.south, RING_U.north]) g.drawImage(side.c, Math.round(u * 4096 - SIDE_PX / 2), 0);
    ringTexture.needsUpdate = true;
  };
  const ringTexture = texture(ring.c);
  setRing(ringText);
  const wide = texture(long.c);
  const tall = texture(end.c);
  // The model's UVs are glTF's (v from the top), the canvas is drawn from the top: no flip.
  for (const t of [wide, tall, ringTexture]) t.flipY = false;
  return { wide, tall, ring: ringTexture, setRing };
}
