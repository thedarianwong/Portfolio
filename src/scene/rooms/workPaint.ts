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

export interface TextRow { text: string; size: number; y: number; kind: 'company' | 'title' }

/**
 * Where the company and the title go in a w x h area: the company as large as fits (never breaking a word), the title under
 * it, the pair centred. `measure(size, text, kind)` is the width in px. Pure, so tests can use any measure.
 */
export function layoutPlateText(measure: (size: number, text: string, kind: 'company' | 'title') => number, company: string, title: string, w: number, h: number): TextRow[] {
  const maxW = w * 0.96;
  const hasTitle = title.trim() !== '';
  const lineH = 1.04;
  const c = fitTitle((s, t) => measure(s, t, 'company'), company, maxW, hasTitle ? h * 0.62 : h * 0.9, h * 0.45, h * 0.11, lineH);
  const t = hasTitle ? fitTitle((s, x) => measure(s, x, 'title'), title, maxW, h * 0.34, h * 0.24, h * 0.08, lineH) : { size: 0, lines: [] as string[] };
  const gap = hasTitle ? h * 0.06 : 0;
  const total = c.lines.length * c.size * lineH + gap + t.lines.length * t.size * lineH;
  let y = (h - total) / 2;
  const rows: TextRow[] = [];
  for (const line of c.lines) {
    rows.push({ text: line, size: c.size, y: y + (c.size * lineH) / 2, kind: 'company' });
    y += c.size * lineH;
  }
  y += gap;
  for (const line of t.lines) {
    rows.push({ text: line, size: t.size, y: y + (t.size * lineH) / 2, kind: 'title' });
    y += t.size * lineH;
  }
  return rows;
}

const css = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;

/** The plate's lettering on a transparent canvas, w x h px. */
export function paintPlateText(company: string, title: string, ink: { company: number; title: number }, w: number, h: number): HTMLCanvasElement | null {
  const cv = canvas(w, h);
  if (!cv) return null;
  const { x, c } = cv;
  x.clearRect(0, 0, w, h);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const font = (size: number, kind: 'company' | 'title'): string => `${kind === 'company' ? 800 : 700} ${Math.round(size)}px ${PLATE_FONT}`;
  const rows = layoutPlateText(
    (size, text, kind) => {
      x.font = font(size, kind);
      return x.measureText(kind === 'company' ? text.toUpperCase() : text).width;
    },
    company,
    title,
    w,
    h,
  );
  for (const r of rows) {
    x.font = font(r.size, r.kind);
    x.fillStyle = css(r.kind === 'company' ? ink.company : ink.title);
    x.fillText(r.kind === 'company' ? r.text.toUpperCase() : r.text, w / 2, r.y);
  }
  return c;
}

/** The phone's lock screen: two swap arrows over YOU HAVE BEEN TRADED in three lines. w x h px, portrait. */
export function paintPhoneFace(w: number, h: number): HTMLCanvasElement | null {
  const cv = canvas(w, h);
  if (!cv) return null;
  const { x, c } = cv;
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#16224f');
  g.addColorStop(1, '#070a1c');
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
