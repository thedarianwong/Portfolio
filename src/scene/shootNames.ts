// Shoot Around's sign atlas: each interest's icon and name painted on one canvas, a cell each (no three.js). It comes in beside the
// room's code in its own small chunk (shootLink.ts), so the room's chunk stays small.
import { drawIcon } from './shootDraw';

let nameFace: Promise<boolean> | null = null;
/** Texturina for the sign names: the same file the flags use. Resolves true when it had to be fetched (the names then need repainting). */
function nameFont(): Promise<boolean> {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve(false);
  if (document.fonts.check("700 20px 'Texturina'") && [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Texturina' && f.status === 'loaded')) return Promise.resolve(false);
  nameFace ??= new FontFace('Texturina', `url(${import.meta.env.BASE_URL ?? '/'}fonts/texturina-latin.woff2)`, { weight: '400 800' })
    .load()
    .then((f) => {
      document.fonts.add(f);
      return true;
    })
    .catch(() => false);
  return nameFace;
}

/** The name in up to two lines, as large as fits `width` px: returns the lines and the font size. */
export const fitName = (measure: (text: string, px: number) => number, title: string, width: number, maxPx: number, minPx: number): { lines: string[]; px: number } =>
  fitTwo(measure, title, width, maxPx, minPx);

function fitTwo(measure: (text: string, px: number) => number, title: string, width: number, maxPx: number, minPx: number): { lines: string[]; px: number } {
  const words = title.split(/\s+/).filter(Boolean);
  let best = { lines: [title], px: minPx };
  for (let px = maxPx; px >= minPx; px -= 1) {
    const one = [title];
    if (measure(title, px) <= width) return { lines: one, px };
    // The split of two lines whose longer one is the shortest.
    let cut = -1;
    let least = Infinity;
    for (let k = 1; k < words.length; k++) {
      const longest = Math.max(measure(words.slice(0, k).join(' '), px), measure(words.slice(k).join(' '), px));
      if (longest < least) [least, cut] = [longest, k];
    }
    if (cut > 0) {
      best = { lines: [words.slice(0, cut).join(' '), words.slice(cut).join(' ')], px };
      if (least <= width) return best;
    }
  }
  return best;
}


/** The atlas of `interests` (icon above, name below, `columns` cells across), or null where there is no document. */
export function createNameAtlas(interests: readonly { id: string; title: string }[], cellPx: number, columns: number, rows: number, colourOf: (id: string) => string): NameAtlas | null {
  if (typeof document === 'undefined' || interests.length === 0) return null;
  const canvas = document.createElement('canvas');
  canvas.width = cellPx * columns;
  canvas.height = Math.round(cellPx * 1.2) * rows;
  const c = canvas.getContext('2d');
  const paint = (): void => {
    if (!c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    interests.forEach((e, i) => {
      const [col, row] = [i % columns, Math.floor(i / columns)];
      c.save();
      c.translate(col * cellPx, row * Math.round(cellPx * 1.2));
      c.translate(cellPx * 0.1, 0);
      drawIcon(c, e.id, cellPx * 0.8, colourOf(e.id));
      c.restore();
      c.save();
      c.translate(col * cellPx, row * Math.round(cellPx * 1.2));
      const lowTop = cellPx * 0.8;
      const lowH = cellPx * 0.4;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const family = "'Texturina', Georgia, serif";
      const measure = (t: string, px: number): number => {
        c.font = `700 ${px}px ${family}`;
        return c.measureText(t).width;
      };
      const fit = fitName(measure, e.title, cellPx * 0.98, Math.round(cellPx * 0.145), Math.round(cellPx * 0.1));
      c.font = `700 ${fit.px}px ${family}`;
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(42,27,62,0.85)';
      c.lineWidth = fit.px * 0.26;
      const lineY = (k: number): number => lowTop + lowH * 0.36 + (k - (fit.lines.length - 1) / 2) * fit.px * 1.12;
      fit.lines.forEach((t, k) => c.strokeText(t, cellPx / 2, lineY(k)));
      c.fillStyle = '#fdf3de';
      fit.lines.forEach((t, k) => c.fillText(t, cellPx / 2, lineY(k)));
      c.restore();
    });
  };
  paint();
  return {
    canvas,
    // The names are painted in Texturina: wait for it (the page may not have used it yet) and repaint when it comes, so no sign keeps
    // the fallback face, whose widths also made the long names shrink.
    onFont(repainted) {
      void nameFont().then((came) => {
        if (!came) return;
        paint();
        repainted();
      });
    },
  };
}

export interface NameAtlas {
  canvas: HTMLCanvasElement;
  /** Calls `repainted` after the atlas was painted again because the names' font came in. */
  onFont(repainted: () => void): void;
}
