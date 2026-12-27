// Titles for the tape spines, painted in 3D (Darian 2026-12-27: names belong on the objects). One atlas for every spine, so
// the whole row of labels is one draw call. Returns null where there is no DOM (unit tests); the room then keeps plain labels.
import * as THREE from 'three/webgpu';
import { wrapWords } from './projectsPaint';

export interface SpineAtlas {
  texture: THREE.CanvasTexture;
  /** One entry per title, in order: the atlas rectangle as [u0, v0, u1, v1]. */
  rects: [number, number, number, number][];
}

export const SPINE_FONT = '"Archivo Narrow", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
export const SPINE_PAPER = '#e4dccb';
export const SPINE_INK = '#15151b';

/** Paints `titles` (each at most two lines, never cut) into tiles of the given shape. `aspect` is width over height. */
export function paintSpines(titles: readonly string[], aspect: number, maxTexture = 4096): SpineAtlas | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || titles.length === 0) return null;
  const cols = titles.length > 1 ? 2 : 1;
  const rows = Math.ceil(titles.length / cols);
  let tileW = 768;
  while (tileW > 256 && rows * Math.round(tileW / aspect) > maxTexture) tileW -= 64;
  const tileH = Math.round(tileW / aspect);
  const c = document.createElement('canvas');
  c.width = tileW * cols;
  c.height = tileH * rows;
  const x = c.getContext('2d');
  if (!x) return null;
  const rects: SpineAtlas['rects'] = [];
  titles.forEach((title, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ox = col * tileW;
    const oy = row * tileH;
    x.save();
    x.translate(ox, oy);
    x.fillStyle = SPINE_PAPER;
    x.fillRect(0, 0, tileW, tileH);
    // A tape's label: a dark bar at the top and a thin line at the foot.
    x.fillStyle = SPINE_INK;
    x.fillRect(0, 0, tileW, tileH * 0.09);
    x.fillRect(tileW * 0.05, tileH * 0.93, tileW * 0.9, tileH * 0.018);
    x.fillStyle = SPINE_INK;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const font = (size: number): string => `800 ${size}px ${SPINE_FONT}`;
    // Up to two lines within 90% of the width: the largest size at which the words wrap into two lines or fewer.
    const measure = (size: number, text: string): number => ((x.font = font(size)), x.measureText(text).width);
    const fit = fitSpine(measure, title, tileW * 0.9, tileH * 0.7, Math.round(tileH * 0.4), Math.round(tileH * 0.1));
    x.font = font(fit.size);
    const lineH = fit.size * 1.04;
    const top = tileH * 0.52 - (fit.lines.length * lineH) / 2 + lineH / 2;
    fit.lines.forEach((line, j) => x.fillText(line, tileW / 2, top + j * lineH));
    x.restore();
    // v runs upward in a texture.
    rects.push([ox / c.width, 1 - (oy + tileH) / c.height, (ox + tileW) / c.width, 1 - oy / c.height]);
  });
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  return { texture, rects };
}

/** The largest font size at which `title` wraps into at most two lines inside the box. A word is never broken. */
export function fitSpine(
  measure: (size: number, text: string) => number,
  title: string,
  maxWidth: number,
  maxHeight: number,
  max: number,
  min: number,
): { size: number; lines: string[] } {
  let lines: string[] = [title];
  for (let size = max; size >= min; size -= 2) {
    lines = wrapWords((t) => measure(size, t), title, maxWidth);
    if (lines.length <= 2 && lines.every((l) => measure(size, l) <= maxWidth) && lines.length * size * 1.04 <= maxHeight) return { size, lines };
  }
  return { size: min, lines };
}
