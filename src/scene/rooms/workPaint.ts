// Canvas painting for the Locker room: the lettering on a header plate, the phone's face, and the logo pictures.
// Every painter returns null where there is no DOM (unit tests, workers) and the room falls back to plain colours.
// Lettering is part of the 3D object (CLAUDE.md, 2026-12-27); the same words are an HTML link in the page.
import { fitTitle } from './projectsPaint';

/** The site's display stack (src/ui/tokens.css): a strong condensed sans, so long names fit a narrow plate. */
export const PLATE_FONT = "'Big Shoulders Display', 'Avenir Next Condensed', 'Arial Narrow', 'Roboto Condensed', sans-serif";

const hasDom = (): boolean => typeof document !== 'undefined' && typeof document.createElement === 'function';
function canvas(w: number, h: number): { c: HTMLCanvasElement; x: CanvasRenderingContext2D } | null {
  if (!hasDom()) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  return x ? { c, x } : null;
}

export interface TextRow { text: string; size: number; y: number; kind: 'company' | 'title' | 'dates' }

/** Clear space kept on every side of the lettering, as a share of the plate's width and of its height (Darian: at least 8%). */
export const PLATE_PAD = 0.1;

/**
 * Where the company, the title and the dates go on a w x h plate: three blocks in falling size (the company as large as it
 * fits and may wrap, the title under it, the dates last), an even gap between blocks, the whole stack centred, all inside the
 * plate minus PLATE_PAD on each side. `measure(size, text, kind)` is the width in px. Pure, so tests can use any measure.
 * Rows are centre-lines: a row at y with size s fills y - s/2 .. y + s/2.
 */
export function layoutPlateText(measure: (size: number, text: string, kind: 'company' | 'title' | 'dates') => number, company: string, title: string, dates: string, w: number, h: number): TextRow[] {
  const iw = w * (1 - 2 * PLATE_PAD);
  const ih = h * (1 - 2 * PLATE_PAD);
  const lineH = 1.08;
  const hasTitle = title.trim() !== '';
  const hasDates = dates.trim() !== '';
  // A hyphenated name may break after the hyphen ("Malaysia-" / "Singaporean"), so a long one can be set larger.
  const cf = fitTitle((s, t) => measure(s, t, 'company'), company.replace(/-(?=\S)/g, '- '), iw, ih * (hasTitle || hasDates ? 0.5 : 0.9), h * 0.24, h * 0.07, lineH);
  const c = { size: cf.size, lines: cf.lines.map((l) => l.replace(/- /g, '-')) };
  const tMax = Math.min(c.size * 0.75, h * 0.15);
  const t = hasTitle ? fitTitle((s, x) => measure(s, x, 'title'), title, iw, ih * 0.3, tMax, h * 0.05, lineH) : { size: 0, lines: [] as string[] };
  let ds = hasDates ? Math.min(hasTitle ? t.size * 0.9 : c.size * 0.5, h * 0.11) : 0;
  while (hasDates && ds > h * 0.04 && measure(ds, dates, 'dates') > iw) ds -= 1;
  const blocks = [
    { kind: 'company' as const, size: c.size, lines: c.lines },
    { kind: 'title' as const, size: t.size, lines: t.lines },
    { kind: 'dates' as const, size: ds, lines: hasDates ? [dates] : [] },
  ].filter((k) => k.lines.length > 0);
  const gap = h * 0.055;
  const stack = (k: number): number => blocks.reduce((n, b) => n + b.lines.length * b.size * lineH * k, 0) + (blocks.length - 1) * gap * k;
  const k = Math.min(1, ih / stack(1)); // never taller than the padded box
  let y = (h - stack(k)) / 2;
  const rows: TextRow[] = [];
  for (const b of blocks) {
    const size = b.size * k;
    for (const line of b.lines) {
      rows.push({ text: line, size, y: y + (size * lineH) / 2, kind: b.kind });
      y += size * lineH;
    }
    y += gap * k;
  }
  return rows;
}

const css = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;

/** The plate's lettering on a transparent canvas the size of the whole plate, w x h px. */
export function paintPlateText(company: string, title: string, dates: string, ink: { company: number; title: number }, w: number, h: number): HTMLCanvasElement | null {
  const cv = canvas(w, h);
  if (!cv) return null;
  const { x, c } = cv;
  x.clearRect(0, 0, w, h);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const font = (size: number, kind: 'company' | 'title' | 'dates'): string => `${kind === 'company' ? 800 : kind === 'title' ? 700 : 600} ${Math.round(size)}px ${PLATE_FONT}`;
  const shown = (text: string, kind: string): string => (kind === 'company' ? text.toUpperCase() : text);
  void layoutPlateText;
  const iw = w * (1 - 2 * PLATE_PAD);
  const row = (text: string, kind: 'company' | 'title' | 'dates', size: number, y: number, colour: number): void => {
    if (!text) return;
    const s = shown(text, kind);
    x.font = font(size, kind);
    const k = Math.max(0.62, Math.min(1, iw / x.measureText(s).width));
    x.font = font(size * k, kind);
    x.fillStyle = css(colour);
    x.fillText(s, w / 2, y, iw);
  };
  row(company, 'company', h * 0.19, h * 0.31, ink.company);
  x.globalAlpha = 0.55;
  x.fillStyle = css(ink.title);
  x.fillRect(w / 2 - iw * 0.5, h * 0.475, iw, Math.max(2, h * 0.006));
  x.globalAlpha = 1;
  row(title, 'title', h * 0.1, h * 0.605, ink.title);
  row(dates, 'dates', h * 0.088, h * 0.755, ink.title);
  return c;
}

/** The phone's lock screen: two swap arrows over YOU HAVE BEEN TRADED in three lines. w x h px, portrait. */
export function paintPhoneFace(w: number, h: number): HTMLCanvasElement | null {
  const cv = canvas(w, h);
  if (!cv) return null;
  const { x, c } = cv;
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1f6694');
  g.addColorStop(1, '#0d2c48');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  // Swap arrows in a ring.
  const cx = w / 2;
  const cy = h * 0.2;
  const r = w * 0.2;
  x.strokeStyle = 'rgba(190,205,255,0.6)';
  x.lineWidth = w * 0.014;
  x.beginPath();
  x.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
  x.stroke();
  x.fillStyle = '#ffffff';
  const arrow = (dir: 1 | -1, dy: number): void => {
    const len = r * 0.95;
    const th = w * 0.026;
    const head = w * 0.065;
    x.beginPath();
    x.moveTo(cx - len * dir, cy + dy - th);
    x.lineTo(cx + (len - head) * dir, cy + dy - th);
    x.lineTo(cx + (len - head) * dir, cy + dy - head);
    x.lineTo(cx + (len + head * 0.4) * dir, cy + dy);
    x.lineTo(cx + (len - head) * dir, cy + dy + head);
    x.lineTo(cx + (len - head) * dir, cy + dy + th);
    x.lineTo(cx - len * dir, cy + dy + th);
    x.closePath();
    x.fill();
  };
  arrow(1, -r * 0.38);
  arrow(-1, r * 0.38);
  // The words: each line as wide as the screen allows, "TRADED" in the warm colour.
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const lines: Array<[string, string]> = [['YOU HAVE', '#ffffff'], ['BEEN', '#ffffff'], ['TRADED', '#ffd36b']];
  const probe = (text: string): number => {
    x.font = `800 100px ${PLATE_FONT}`;
    return (w * 0.88) / (x.measureText(text).width / 100);
  };
  const common = Math.min(probe('YOU HAVE'), h * 0.15);
  let y = h * 0.46;
  for (const [text, colour] of lines) {
    const size = text === 'TRADED' ? Math.min(probe(text), h * 0.17) : common;
    x.font = `800 ${Math.round(size)}px ${PLATE_FONT}`;
    x.fillStyle = colour;
    x.fillText(text, cx, y + size * 0.5);
    y += size * 1.08;
  }
  x.fillStyle = 'rgba(255,255,255,0.55)';
  x.beginPath();
  x.roundRect(w * 0.34, h * 0.955, w * 0.32, h * 0.008, h * 0.004);
  x.fill();
  return c;
}
