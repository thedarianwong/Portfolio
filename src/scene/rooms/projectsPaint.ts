// Canvas painting for the Hall of Fame: flags with the project titles, frame faces (icon and name), the
// checker floor, carpet and stone. Every function returns null where there is no DOM (unit tests, workers)
// and the room falls back to plain colours. Lettering exists on the flags (project titles) and on the frame
// faces (the category name); the same words are HTML in the page.

import type { Category } from '../../types';
import { CATEGORY_NAMES } from '../../data/schema';

export interface FittedTitle {
  size: number;
  lines: string[];
}

/** Greedy word wrap; a word wider than `maxWidth` stays on its own line (the caller shrinks the font). */
export function wrapWords(measure: (text: string) => number, title: string, maxWidth: number): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (line !== '' && measure(next) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/**
 * The largest font size (from `max` down to `min`) at which the wrapped title fits `maxWidth` x `maxHeight`.
 * At `min` an overlong title is cut with an ellipsis so it never leaves the flag.
 */
export function fitTitle(
  measure: (size: number, text: string) => number,
  title: string,
  maxWidth: number,
  maxHeight: number,
  max: number,
  min: number,
  lineHeight = 1.08,
): FittedTitle {
  for (let size = max; size >= min; size -= 2) {
    const lines = wrapWords((t) => measure(size, t), title, maxWidth);
    if (lines.length * size * lineHeight <= maxHeight && lines.every((l) => measure(size, l) <= maxWidth)) return { size, lines };
  }
  const rows = Math.max(1, Math.floor(maxHeight / (min * lineHeight)));
  let lines = wrapWords((t) => measure(min, t), title, maxWidth);
  if (lines.length > rows) {
    lines = lines.slice(0, rows);
    let last = `${lines[rows - 1]!}…`;
    while (last.length > 1 && measure(min, last) > maxWidth) last = `${last.slice(0, -2)}…`;
    lines[rows - 1] = last;
  }
  lines = lines.map((l) => {
    let t = l;
    while (t.length > 1 && measure(min, t) > maxWidth) t = `${t.slice(0, -2)}…`;
    return t;
  });
  return { size: min, lines };
}

const hasDom = (): boolean => typeof document !== 'undefined' && typeof document.createElement === 'function';

function canvas(w: number, h: number): { c: HTMLCanvasElement; x: CanvasRenderingContext2D } | null {
  if (!hasDom()) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  return x ? { c, x } : null;
}

/** The noise as steps of `chunk` specks, so a caller can yield between them. */
function* noiseSteps(x: CanvasRenderingContext2D, w: number, h: number, alpha: number, n: number, chunk: number): Generator<void, void, void> {
  // Deterministic, so a repaint (font loaded, tier changed) does not shimmer.
  let s = 1234567;
  const rnd = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < n; i++) {
    x.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * alpha})`;
    x.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    if (i % chunk === chunk - 1 && i < n - 1) yield;
  }
}

function noise(x: CanvasRenderingContext2D, w: number, h: number, alpha: number, n: number): void {
  for (const _ of noiseSteps(x, w, h, alpha, n, n)) void _;
}

function goldGradient(x: CanvasRenderingContext2D, y0: number, y1: number): CanvasGradient {
  const g = x.createLinearGradient(0, y0, 0, y1);
  for (const [t, c] of [[0, '#fff3c4'], [0.35, '#e8b954'], [0.52, '#9a6a1c'], [0.56, '#f6d987'], [1, '#c4852a']] as const) g.addColorStop(t, c);
  return g;
}

export const FLAG_FONT = 'Texturina';

/** The cloth's stops, left to right, and the title's letters (contrast against the lightest stop tested in legibility.test.ts). */
export const FLAG_CLOTH = [[0, '#0f2c4a'], [0.22, '#17406a'], [0.5, '#103154'], [0.78, '#1a4672'], [1, '#0e2944']] as const;
export const FLAG_LETTER = '#fff6dc';

export interface FlagPaint {
  /** Texture width in px; the height follows the flag's 1.8 : 3.5 shape. */
  width: number;
  family: string;
}

// Every flag shares its cloth, border and crest; only the title differs. The shared part is painted once per
// width (in steps, so a staged build can yield) and kept until `dropFlagBase`, which the room calls once the
// font has settled.
let flagBase: { width: number; c: HTMLCanvasElement } | null = null;

export function dropFlagBase(): void {
  flagBase = null;
}

/** Paints (or finds) the shared part of a flag at this width, yielding between steps. Null without a DOM. */
export function* paintFlagBase(width: number): Generator<void, HTMLCanvasElement | null, void> {
  if (flagBase?.width === width) return flagBase.c;
  const w = width;
  const h = Math.round((w * 3.5) / 1.8);
  const k = w / 512;
  const made = canvas(w, h);
  if (!made) return null;
  const { c, x } = made;
  x.scale(k, k);
  const W = 512;
  const H = h / k;
  const g = x.createLinearGradient(0, 0, W, 0);
  for (const [t, col] of FLAG_CLOTH) g.addColorStop(t, col);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  yield* noiseSteps(x, W, H, 0.07, 40000, 1000);
  x.strokeStyle = '#f5cf85';
  x.lineWidth = 12;
  x.strokeRect(24, -20, W - 48, H - 130);
  x.lineWidth = 3;
  x.strokeRect(44, -20, W - 88, H - 170);
  // Basketball crest.
  x.save();
  x.translate(W / 2, 170);
  x.strokeStyle = goldGradient(x, -90, 90);
  x.lineWidth = 8;
  x.beginPath();
  x.arc(0, 0, 84, 0, Math.PI * 2);
  x.moveTo(-84, 0);
  x.lineTo(84, 0);
  x.moveTo(0, -84);
  x.lineTo(0, 84);
  x.stroke();
  x.beginPath();
  x.arc(-112, 0, 78, -0.86, 0.86);
  x.stroke();
  x.beginPath();
  x.arc(112, 0, 78, Math.PI - 0.86, Math.PI + 0.86);
  x.stroke();
  x.restore();
  flagBase = { width, c };
  return c;
}

/** The widest a title line may be: the flag is 512 wide and its inner border sits at 44, so this leaves 42 clear of it on each side (was 436: a long word ran 6 over the border). */
export const FLAG_TEXT_W = 340;

/** A flag: deep red cloth, gold border, basketball crest, the title in gold, a swallow-tail cut at the foot. */
export function paintFlag(title: string, o: FlagPaint): HTMLCanvasElement | null {
  let base = flagBase?.width === o.width ? flagBase.c : null;
  if (!base) {
    const steps = paintFlagBase(o.width);
    let r = steps.next();
    while (!r.done) r = steps.next();
    base = r.value;
  }
  if (!base) return null;
  const w = o.width;
  const h = base.height;
  const k = w / 512;
  const made = canvas(w, h);
  if (!made) return null;
  const { c, x } = made;
  x.drawImage(base, 0, 0);
  x.scale(k, k);
  const W = 512;
  const H = h / k;
  // Title.
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const font = (size: number): string => `800 ${size}px ${o.family}`;
  const fit = fitTitle((size, text) => ((x.font = font(size)), x.measureText(text).width), title, FLAG_TEXT_W, H * 0.36, 118, 40);
  const lineH = fit.size * 1.08;
  const top = H * 0.56 - (fit.lines.length * lineH) / 2 + lineH / 2;
  x.font = font(fit.size);
  fit.lines.forEach((line, j) => {
    const y = top + j * lineH;
    x.strokeStyle = '#0c2f4c';
    x.lineJoin = 'round';
    x.lineWidth = fit.size * 0.16;
    x.strokeText(line, W / 2, y);
    x.fillStyle = FLAG_LETTER;
    x.fillText(line, W / 2, y);
  });
  // Swallow-tail cut, for the alpha test.
  x.globalCompositeOperation = 'destination-out';
  x.beginPath();
  x.moveTo(0, H);
  x.lineTo(W / 2, H - 120);
  x.lineTo(W, H);
  x.fill();
  return c;
}

// ---- Frame faces: an induction plaque with one engraved icon and the category name ----------------------------
// Everything is drawn in a 400-unit-wide design space and scaled to the texture, so a tier only changes pixels.
// The only text is the category name, taken from the page's own CATEGORY_NAMES; the icon is vector shapes.

/** Ink (icon, name) and paper (behind them) of a face: exported so a test can keep the contrast above 4.5. */
export const FACE_INK = '#0a2340';
export const FACE_PAPER = '#fdf3dc';
const FACE_W = 400;
const MEDAL = 118; // medallion radius
const FACE_LIP = 24; // the frame's inner lip covers about this much of each edge, in design units

export type FaceIcon = 'people' | 'chart' | 'code';
/** Which icon each frame carries. */
export const FACE_ICON: Record<Category, FaceIcon> = { 'real-consumers': 'people', data: 'chart', software: 'code' };

/** Draws one icon centred on the origin inside a unit circle, as an engraving: a light edge, then the ink. */
function drawIcon(x: CanvasRenderingContext2D, icon: FaceIcon, size: number, medallion: string): void {
  const paintPass = (ink: string, cut: boolean): void => {
    x.fillStyle = ink;
    x.strokeStyle = ink;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    if (icon === 'people') {
      const person = (cx: number, cy: number, s: number, outline: boolean): void => {
        x.beginPath();
        x.ellipse(cx, cy + 0.66 * s, 0.46 * s, 0.6 * s, 0, Math.PI, Math.PI * 2);
        x.closePath();
        x.moveTo(cx + 0.21 * s, cy - 0.36 * s);
        x.arc(cx, cy - 0.36 * s, 0.21 * s, 0, Math.PI * 2);
        if (outline) {
          x.save();
          x.strokeStyle = medallion;
          x.lineWidth = 0.075;
          x.stroke();
          x.restore();
        }
        x.fill();
      };
      person(-0.68, 0.14, 0.7, false);
      person(0.68, 0.14, 0.7, false);
      person(0, -0.06, 1, cut);
    } else if (icon === 'chart') {
      x.lineWidth = 0.09;
      x.beginPath();
      x.moveTo(-0.92, 0.78);
      x.lineTo(0.92, 0.78);
      x.stroke();
      const tops: number[] = [];
      [0.46, 0.8, 1.12, 1.46].forEach((h, i) => {
        const bx = -0.66 + i * 0.44;
        x.fillRect(bx - 0.14, 0.68 - h, 0.28, h);
        tops.push(0.68 - h);
      });
      x.lineWidth = 0.07;
      x.beginPath();
      tops.forEach((t, i) => (i === 0 ? x.moveTo(-0.66, t - 0.26) : x.lineTo(-0.66 + i * 0.44, t - 0.26)));
      x.stroke();
      tops.forEach((t, i) => {
        x.beginPath();
        x.arc(-0.66 + i * 0.44, t - 0.26, 0.095, 0, Math.PI * 2);
        x.fill();
      });
    } else {
      x.lineWidth = 0.17;
      x.beginPath();
      x.moveTo(-0.5, -0.62);
      x.lineTo(-0.98, 0);
      x.lineTo(-0.5, 0.62);
      x.moveTo(0.5, -0.62);
      x.lineTo(0.98, 0);
      x.lineTo(0.5, 0.62);
      x.moveTo(0.2, -0.8);
      x.lineTo(-0.2, 0.8);
      x.stroke();
    }
  };
  x.save();
  x.scale(size, size);
  x.save();
  x.translate(0.022, 0.022);
  paintPass('rgba(255,250,228,0.9)', false);
  x.restore();
  paintPass(FACE_INK, true);
  x.restore();
}

function star(x: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  x.closePath();
  x.fill();
}

function diamond(x: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  x.beginPath();
  x.moveTo(cx, cy - ry);
  x.lineTo(cx + rx, cy);
  x.lineTo(cx, cy + ry);
  x.lineTo(cx - rx, cy);
  x.closePath();
  x.fill();
}

export interface FacePaint {
  /** Texture width in px. */
  width: number;
  /** Height over width of the face (the frame's inner opening). */
  aspect: number;
  family: string;
  /** The name waits for the font: false paints the plaque and icon only. */
  withName: boolean;
}

/**
 * A frame face: cream plaque with a double border and corner studs, a medallion holding the category's
 * engraved icon, a divider, and the category name in the Royal style. Null without a DOM.
 */
export function paintFace(category: Category, o: FacePaint): HTMLCanvasElement | null {
  const w = Math.round(o.width);
  const h = Math.round(o.width * o.aspect);
  const made = canvas(w, h);
  if (!made) return null;
  const { c, x } = made;
  const k = w / FACE_W;
  const W = FACE_W;
  const H = h / k;
  const bg = x.createRadialGradient(w / 2, h * 0.42, w * 0.05, w / 2, h * 0.45, w * 0.95);
  bg.addColorStop(0, '#fffaf0');
  bg.addColorStop(0.55, FACE_PAPER);
  bg.addColorStop(1, '#e8dcc0');
  x.fillStyle = bg;
  x.fillRect(0, 0, w, h);
  noise(x, w, h, 0.05, Math.round(w * 16));
  x.scale(k, k);

  const inkGold = x.createLinearGradient(0, 0, W, H);
  for (const [t, col] of [[0, '#8a5a12'], [0.3, '#d9a63a'], [0.5, '#8a5a12'], [0.75, '#d9a63a'], [1, '#8a5a12']] as const) inkGold.addColorStop(t, col);
  // Border: crimson, gold, crimson hairline.
  x.strokeStyle = FACE_INK;
  x.lineWidth = 6;
  x.strokeRect(FACE_LIP, FACE_LIP, W - FACE_LIP * 2, H - FACE_LIP * 2);
  x.strokeStyle = inkGold;
  x.lineWidth = 2.6;
  x.strokeRect(FACE_LIP + 9, FACE_LIP + 9, W - (FACE_LIP + 9) * 2, H - (FACE_LIP + 9) * 2);
  x.strokeStyle = FACE_INK;
  x.lineWidth = 1.4;
  x.strokeRect(FACE_LIP + 16, FACE_LIP + 16, W - (FACE_LIP + 16) * 2, H - (FACE_LIP + 16) * 2);
  // Corner studs and the diamonds mid-way along the top and bottom.
  for (const [cx, cy] of [[FACE_LIP, FACE_LIP], [W - FACE_LIP, FACE_LIP], [FACE_LIP, H - FACE_LIP], [W - FACE_LIP, H - FACE_LIP]] as const) {
    x.fillStyle = inkGold;
    x.beginPath();
    x.arc(cx, cy, 11, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = FACE_INK;
    x.lineWidth = 2.4;
    x.stroke();
    x.fillStyle = FACE_INK;
    x.beginPath();
    x.arc(cx, cy, 3.4, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = FACE_INK;
  diamond(x, W / 2, FACE_LIP, 12, 9);
  diamond(x, W / 2, H - FACE_LIP, 12, 9);

  // Top finial: a star between two rules.
  const topY = FACE_LIP + 52;
  x.strokeStyle = FACE_INK;
  x.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    x.beginPath();
    x.moveTo(W / 2 + s * 26, topY);
    x.lineTo(W / 2 + s * 96, topY);
    x.stroke();
    x.fillStyle = FACE_INK;
    diamond(x, W / 2 + s * 104, topY, 5, 5);
  }
  x.fillStyle = inkGold;
  star(x, W / 2, topY, 14);
  x.strokeStyle = FACE_INK;
  x.lineWidth = 1.2;
  x.stroke();

  // Medallion.
  const my = FACE_LIP + 52 + 24 + MEDAL;
  const medal = x.createRadialGradient(W / 2, my - 24, 8, W / 2, my, MEDAL);
  medal.addColorStop(0, '#ffeebd');
  medal.addColorStop(1, '#e2b865');
  x.fillStyle = medal;
  x.beginPath();
  x.arc(W / 2, my, MEDAL, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = inkGold;
  x.lineWidth = 8;
  x.beginPath();
  x.arc(W / 2, my, MEDAL, 0, Math.PI * 2);
  x.stroke();
  x.strokeStyle = FACE_INK;
  x.lineWidth = 1.6;
  x.beginPath();
  x.arc(W / 2, my, MEDAL - 9, 0, Math.PI * 2);
  x.stroke();
  x.fillStyle = FACE_INK;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    x.beginPath();
    x.arc(W / 2 + Math.cos(a) * (MEDAL + 7.5), my + Math.sin(a) * (MEDAL + 7.5), 1.8, 0, Math.PI * 2);
    x.fill();
  }
  x.save();
  x.translate(W / 2, my);
  drawIcon(x, FACE_ICON[category], 74, '#f3d890');
  x.restore();

  // Divider.
  const divY = my + MEDAL + 26;
  x.strokeStyle = FACE_INK;
  x.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    x.beginPath();
    x.moveTo(W / 2 + s * 18, divY);
    x.lineTo(W / 2 + s * 120, divY);
    x.stroke();
    x.beginPath();
    x.arc(W / 2 + s * 128, divY, 2.6, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = inkGold;
  diamond(x, W / 2, divY, 11, 8);
  x.strokeStyle = FACE_INK;
  x.lineWidth = 1.2;
  x.stroke();

  // Name, only once the font is in.
  if (o.withName) {
    const name = CATEGORY_NAMES[category];
    const zoneTop = divY + 10;
    const zoneBottom = H - FACE_LIP - 22;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const font = (size: number): string => `700 ${size}px ${o.family}`;
    const fit = fitTitle((size, text) => ((x.font = font(size)), x.measureText(text).width), name, W - 2 * (FACE_LIP + 24), zoneBottom - zoneTop, 78, 30, 1.02);
    const lineH = fit.size * 1.02;
    const top = (zoneTop + zoneBottom) / 2 - (fit.lines.length * lineH) / 2 + lineH / 2;
    x.font = font(fit.size);
    fit.lines.forEach((line, j) => {
      const y = top + j * lineH;
      x.fillStyle = 'rgba(255,250,228,0.9)';
      x.fillText(line, W / 2 + 1.4, y + 1.6);
      x.fillStyle = FACE_INK;
      x.fillText(line, W / 2, y);
    });
  }
  return c;
}

/** Dark red and brown marble checker, one 2 x 2 tile. */
export function paintFloor(size: number): HTMLCanvasElement | null {
  const made = canvas(size, size);
  if (!made) return null;
  const { c, x } = made;
  const half = size / 2;
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      x.fillStyle = (i + j) % 2 ? '#ecd2b0' : '#2f5474';
      x.fillRect(i * half, j * half, half, half);
    }
  x.globalAlpha = 0.22;
  let s = 99;
  const rnd = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 40; i++) {
    x.strokeStyle = '#f6d2ae';
    x.lineWidth = rnd() * 1.6;
    x.beginPath();
    let a = rnd() * size;
    let b = rnd() * size;
    x.moveTo(a, b);
    for (let k = 0; k < 6; k++) x.lineTo((a += rnd() * 60 - 30), (b += rnd() * 60 - 10));
    x.stroke();
  }
  x.globalAlpha = 1;
  x.fillStyle = 'rgba(0,0,0,0.35)';
  x.fillRect(half - 1, 0, 2, size);
  x.fillRect(0, half - 1, size, 2);
  x.fillRect(0, 0, 1, size);
  x.fillRect(0, 0, size, 1);
  return c;
}

/** Red carpet pile with a gold diamond motif down its length; one tile of 3.2 x 3.2 m. */
export function paintCarpet(size: number): HTMLCanvasElement | null {
  const made = canvas(size, size);
  if (!made) return null;
  const { c, x } = made;
  x.fillStyle = '#27527c';
  x.fillRect(0, 0, size, size);
  noise(x, size, size, 0.3, size * 30);
  x.strokeStyle = 'rgba(226,176,74,0.9)';
  x.lineWidth = size * 0.012;
  const m = size * 0.1;
  x.strokeRect(m, -4, size - m * 2, size + 8);
  x.lineWidth = size * 0.006;
  x.strokeRect(m * 1.5, -4, size - m * 3, size + 8);
  x.fillStyle = 'rgba(226,176,74,0.55)';
  const d = size * 0.16;
  x.beginPath();
  x.moveTo(size / 2, size / 2 - d);
  x.lineTo(size / 2 + d * 0.7, size / 2);
  x.lineTo(size / 2, size / 2 + d);
  x.lineTo(size / 2 - d * 0.7, size / 2);
  x.closePath();
  x.fill();
  return c;
}

/** Warm stone blocks. */
export function paintStone(size: number): HTMLCanvasElement | null {
  const made = canvas(size, size);
  if (!made) return null;
  const { c, x } = made;
  const g = x.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#dcb080');
  g.addColorStop(1, '#b98658');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  noise(x, size, size, 0.15, size * 40);
  x.fillStyle = 'rgba(40,18,10,0.45)';
  const rows = 4;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    x.fillRect(0, r * rh, size, 2);
    const off = r % 2 ? size / 4 : 0;
    x.fillRect(off, r * rh, 2, rh);
    x.fillRect(off + size / 2, r * rh, 2, rh);
  }
  return c;
}
