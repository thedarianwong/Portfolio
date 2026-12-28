// Canvas paint for the court (M5-C): the four tunnel labels and the jumbotron's faces. The words are the page's own
// (`SceneDeps.roomNames`, `SceneDeps.hallOf`); the page also holds them as HTML, so nothing here is exhibit text.
// No DOM (tests, node) or no 2D context: every function returns null and the caller builds a plain board.
import * as THREE from 'three/webgpu';
import { LABEL } from './courtLayout';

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
  const g = c.getContext('2d');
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

export const LABEL_CELL = { w: 1024, h: Math.round(1024 * (LABEL.h / LABEL.w)) } as const;

/**
 * One cell per tunnel label, stacked: a dark plate with a rim in the room's colour and the room's name in white,
 * with at least 0.05 of the plate's width as padding either side. `fields` are the room colours.
 */
export function paintLabels(names: ReadonlyArray<{ key: string; text: string; field: string }>): Atlas | null {
  const { w, h } = LABEL_CELL;
  const made = canvas(w, h * names.length);
  if (!made) return null;
  const { c, g } = made;
  const rects: Atlas['rects'] = {};
  names.forEach((n, i) => {
    const y = i * h;
    g.fillStyle = '#0b0d12';
    g.fillRect(0, y, w, h);
    g.strokeStyle = n.field;
    g.lineWidth = 20;
    g.strokeRect(0, y, w, h);
    const px = fit(g, [n.text], w * 0.88, Math.round(h * 0.56));
    g.font = `800 ${px}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f4f6fa';
    g.fillText(n.text, w / 2, y + h / 2 + px * 0.04);
    rects[n.key] = rect(0, y, w, h, c.width, c.height);
  });
  return { texture: texture(c), rects };
}

export const JUMBO_CELLS = { wide: { x: 0, y: 0, w: 1024, h: 480 }, tall: { x: 0, y: 512, w: 384, h: 480 } } as const;

/** The jumbotron's faces: the name on one line on the long faces, on two lines on the ends. Letters lit, board dark blue. */
export function paintJumbotron(name: string): Atlas | null {
  const made = canvas(1024, 1024);
  if (!made) return null;
  const { c, g } = made;
  const text = name.toUpperCase();
  const words = text.split(/\s+/);
  const cell = (cx: { x: number; y: number; w: number; h: number }, lines: readonly string[]): void => {
    g.fillStyle = '#071430';
    g.fillRect(cx.x, cx.y, cx.w, cx.h);
    g.strokeStyle = '#2f6fe0';
    g.lineWidth = 8;
    g.strokeRect(cx.x + 14, cx.y + 14, cx.w - 28, cx.h - 28);
    const px = fit(g, lines, cx.w * 0.8, Math.floor((cx.h * 0.62) / lines.length));
    g.font = `800 ${px}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#7fb2ff';
    g.shadowBlur = px * 0.18;
    g.fillStyle = '#eaf4ff';
    lines.forEach((l, i) => g.fillText(l, cx.x + cx.w / 2, cx.y + cx.h / 2 + (i - (lines.length - 1) / 2) * px * 1.05));
    g.shadowBlur = 0;
  };
  cell(JUMBO_CELLS.wide, [text]);
  cell(JUMBO_CELLS.tall, words.length > 1 ? words : [text]);
  const W = c.width;
  const H = c.height;
  const r = (k: { x: number; y: number; w: number; h: number }): readonly [number, number, number, number] => rect(k.x, k.y, k.w, k.h, W, H);
  return { texture: texture(c), rects: { wide: r(JUMBO_CELLS.wide), tall: r(JUMBO_CELLS.tall) } };
}
