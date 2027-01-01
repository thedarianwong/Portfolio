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
    const [TW, TH] = [tileW, tileH], colour = ['#d9694a', '#3f7fb0', '#e0a23c', '#5c9a82'][i % 4]!;
    const rr = (x0: number, y0: number, w: number, h: number, r: number, f: string): void => { x.fillStyle = f; x.beginPath(); x.roundRect(x0, y0, w, h, r); x.fill(); };
    x.fillStyle = '#1c2a45'; x.fillRect(0, 0, TW, TH);
    rr(TW * 0.012, TH * 0.025, TW * 0.976, TH * 0.95, TH * 0.05, '#2e4266');
    rr(TW * 0.012, TH * 0.045, TW * 0.976, TH * 0.93, TH * 0.05, '#25365a');
    // ridges at the sides
    for (let q = 0; q < 6; q++) for (const s of [0.026, 0.95]) rr(TW * s, TH * (0.68 + q * 0.04), TW * 0.024, TH * 0.016, 2, '#1a2742');
    // the label
    rr(TW * 0.04, TH * 0.08, TW * 0.92, TH * 0.55, TH * 0.03, '#f6ead0');
    x.fillStyle = colour; x.fillRect(TW * 0.04, TH * 0.515, TW * 0.92, TH * 0.05);
    x.globalAlpha = 0.55; x.fillRect(TW * 0.04, TH * 0.58, TW * 0.92, TH * 0.022); x.globalAlpha = 1;
    // the window and its two reels
    rr(TW * 0.2, TH * 0.68, TW * 0.6, TH * 0.24, TH * 0.12, '#141d33');
    for (const [s, full] of [[0.315, 0.108], [0.685, 0.085]] as const) {
      const [qx, qy] = [TW * s, TH * 0.8];
      x.fillStyle = '#5a3a34'; x.beginPath(); x.arc(qx, qy, TH * full, 0, 7); x.fill();
      x.fillStyle = '#f6ead0'; x.beginPath(); x.arc(qx, qy, TH * 0.058, 0, 7); x.fill();
      x.fillStyle = '#141d33'; x.beginPath(); x.arc(qx, qy, TH * 0.03, 0, 7); x.fill();
      x.strokeStyle = '#f6ead0'; x.lineWidth = TH * 0.014; for (let q = 0; q < 3; q++) { const an = (q / 3) * 6.283 + 0.4; x.beginPath(); x.moveTo(qx + Math.cos(an) * TH * 0.012, qy + Math.sin(an) * TH * 0.012); x.lineTo(qx + Math.cos(an) * TH * 0.036, qy + Math.sin(an) * TH * 0.036); x.stroke(); }
    }
    rr(TW * 0.44, TH * 0.745, TW * 0.12, TH * 0.11, TH * 0.02, colour);
    x.fillStyle = '#2a2b45'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const font = (size: number): string => `800 ${size}px ${SPINE_FONT}`;
    const measure = (size: number, text: string): number => ((x.font = font(size)), x.measureText(text).width);
    const fit = fitSpine(measure, title, TW * 0.86, TH * 0.4, Math.round(TH * 0.24), Math.round(TH * 0.1));
    x.font = font(fit.size);
    const lineH = fit.size * 1.02, top = TH * 0.305 - (fit.lines.length * lineH) / 2 + lineH / 2;
    fit.lines.forEach((line, j) => x.fillText(line, TW / 2, top + j * lineH));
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
