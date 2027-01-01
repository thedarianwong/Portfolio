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

/** The play on the screening room's board: a half court, a high pick and roll, the title. 1188 x 1050 px; null without a DOM. */
export function paintPlayBoard(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 1188;
  cv.height = 1050;
  const k = cv.getContext('2d');
  if (!k) return null;
  k.fillStyle = '#2c5c52'; k.fillRect(0, 0, 1188, 1050);
  const g = k.createRadialGradient(560, 420, 80, 594, 525, 820); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,20,30,0.25)'); k.fillStyle = g; k.fillRect(0, 0, 1188, 1050);
  k.lineCap = 'round'; k.lineJoin = 'round';
  // half court: 50 ft wide, baseline at the top; 20 px a foot, hoop 5.25 ft in
  const F = 20, cx = 594, by = 120; const X = (ft: number): number => cx + ft * F; const Y = (ft: number): number => by + ft * F;
  k.strokeStyle = 'rgba(253,243,220,0.62)'; k.lineWidth = 5;
  k.strokeRect(X(-25), Y(0), 1000, 42 * F);
  k.strokeRect(X(-8), Y(0), 16 * F, 19 * F);
  k.beginPath(); k.arc(X(0), Y(19), 6 * F, 0, Math.PI); k.stroke();
  k.beginPath(); k.moveTo(X(-3), Y(4)); k.lineTo(X(3), Y(4)); k.stroke();
  k.beginPath(); k.arc(X(0), Y(5.25), 0.9 * F, 0, 7); k.stroke();
  const th = Math.asin(8.95 / 23.75);
  k.beginPath(); k.moveTo(X(-22), Y(0)); k.lineTo(X(-22), Y(14.2)); k.arc(X(0), Y(5.25), 23.75 * F, Math.PI - th, th, true); k.lineTo(X(22), Y(0)); k.stroke();
  const arrow = (pts: [number, number][], col: string, kind: 'cut' | 'pass' | 'dribble' | 'screen'): void => {
    k.strokeStyle = col; k.lineWidth = 8; k.setLineDash(kind === 'pass' ? [20, 18] : []); k.beginPath();
    const P = pts.map(([a, b]) => [X(a), Y(b)] as const); let last = P[0]!, prev = P[0]!;
    const at = (t: number): [number, number] => { const [a, b, d] = [P[0]!, P[1]!, P[2] ?? P[1]!]; return P.length === 2 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * d[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * d[1]]; };
    k.moveTo(...at(0));
    for (let q = 1; q <= 60; q++) { const u = at(q / 60), w = at((q - 1) / 60); const l = Math.hypot(u[0] - w[0], u[1] - w[1]) || 1; const wob = kind === 'dribble' && q < 54 ? Math.sin(q * 0.95) * 11 : 0; prev = last; last = u; k.lineTo(u[0] - ((u[1] - w[1]) / l) * wob, u[1] + ((u[0] - w[0]) / l) * wob); }
    k.stroke(); k.setLineDash([]);
    const e1 = at(1), e0 = at(0.94), an = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]); void prev;
    k.beginPath();
    if (kind === 'screen') { k.moveTo(e1[0] - Math.sin(an) * 26, e1[1] + Math.cos(an) * 26); k.lineTo(e1[0] + Math.sin(an) * 26, e1[1] - Math.cos(an) * 26); }
    else { k.moveTo(e1[0] - Math.cos(an - 0.5) * 28, e1[1] - Math.sin(an - 0.5) * 28); k.lineTo(...e1); k.lineTo(e1[0] - Math.cos(an + 0.5) * 28, e1[1] - Math.sin(an + 0.5) * 28); }
    k.stroke();
  };
  const cream = '#fff4dc', gold = '#ffc46a', coral = '#ff9478';
  // high pick and roll: 5 screens for 1, 1 drives off it, 5 rolls to the rim, kick-out to 3 in the corner
  arrow([[1.5, 30.5], [9, 27], [8.5, 14.5]], gold, 'dribble');
  arrow([[4.2, 24.2], [0.5, 18], [1, 8.4]], cream, 'cut');
  arrow([[9.6, 12.6], [18.6, 5.8]], gold, 'pass');
  const man = (ft: number, d: number, n: string): void => { k.strokeStyle = cream; k.lineWidth = 7; k.beginPath(); k.arc(X(ft), Y(d), 31, 0, 7); k.stroke(); k.fillStyle = cream; k.font = "700 46px 'Chalkboard SE', 'Comic Sans MS', sans-serif"; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(n, X(ft), Y(d) + 2); };
  const def = (ft: number, d: number): void => { k.strokeStyle = coral; k.lineWidth = 9; k.beginPath(); k.moveTo(X(ft) - 20, Y(d) - 20); k.lineTo(X(ft) + 20, Y(d) + 20); k.moveTo(X(ft) + 20, Y(d) - 20); k.lineTo(X(ft) - 20, Y(d) + 20); k.stroke(); };
  man(0, 32, '1'); man(5, 26, '5'); man(-18.5, 20, '2'); man(21, 4, '3'); man(-20.5, 4, '4');
  def(-0.6, 27.6); def(6.4, 21.4); def(-13.5, 17); def(16, 7.6); def(-14, 5.5);
  k.fillStyle = cream; k.font = "700 66px 'Chalkboard SE', 'Comic Sans MS', sans-serif"; k.fillText('High pick and roll', cx, 64);
  return cv;
}
