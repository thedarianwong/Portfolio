// Canvas painting for the Walk of Fame: flags with the project titles, frame faces (a border only), the
// checker floor, carpet and stone. Every function returns null where there is no DOM (unit tests, workers)
// and the room falls back to plain colours. Lettering exists only on the flags and is decoration: the same
// titles are HTML in the page.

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
  for (const [t, col] of [[0, '#6a0c16'], [0.22, '#b3162a'], [0.5, '#8f101f'], [0.78, '#b81a2d'], [1, '#62090f']] as const) g.addColorStop(t, col);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  yield* noiseSteps(x, W, H, 0.07, 40000, 8000);
  x.strokeStyle = '#e2b04a';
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
  const font = (size: number): string => `700 ${size}px ${o.family}`;
  const fit = fitTitle((size, text) => ((x.font = font(size)), x.measureText(text).width), title, 380, H * 0.36, 112, 40);
  const lineH = fit.size * 1.08;
  const top = H * 0.56 - (fit.lines.length * lineH) / 2 + lineH / 2;
  x.font = font(fit.size);
  fit.lines.forEach((line, j) => {
    const y = top + j * lineH;
    x.fillStyle = '#2b0306';
    x.fillText(line, W / 2 + 3, y + 5);
    x.fillStyle = goldGradient(x, y - fit.size * 0.45, y + fit.size * 0.45);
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

/** A cream certificate face with a double red border and nothing else (labels are HTML). */
export function paintFace(width: number): HTMLCanvasElement | null {
  const w = width;
  const h = Math.round(width * 1.5);
  const made = canvas(w, h);
  if (!made) return null;
  const { c, x } = made;
  const g = x.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.95);
  g.addColorStop(0, '#ffe9b4');
  g.addColorStop(1, '#d7a24f');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  noise(x, w, h, 0.05, 20000);
  x.strokeStyle = '#7a0d16';
  x.lineWidth = w * 0.02;
  x.strokeRect(w * 0.07, w * 0.07, w * 0.86, h - w * 0.14);
  x.lineWidth = w * 0.006;
  x.strokeRect(w * 0.105, w * 0.105, w * 0.79, h - w * 0.21);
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
      x.fillStyle = (i + j) % 2 ? '#7c3a2e' : '#3b1816';
      x.fillRect(i * half, j * half, half, half);
    }
  x.globalAlpha = 0.22;
  let s = 99;
  const rnd = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 40; i++) {
    x.strokeStyle = '#e0a98a';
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
  x.fillStyle = '#86101f';
  x.fillRect(0, 0, size, size);
  noise(x, size, size, 0.2, size * 60);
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
  g.addColorStop(0, '#d2a46a');
  g.addColorStop(1, '#b9824a');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  noise(x, size, size, 0.1, size * 80);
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
