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

/** The plate's fixed grid, as shares of its height: the same on every plate, so the company, the rule and the dates line up. */
export const PLATE_GRID = { company: 0.16, role: 0.09, dates: 0.07, gap: 0.055 } as const;

/**
 * Where the company, the role and the dates go on a w x h plate. The grid is fixed: the company at one size, a rule, room for TWO
 * lines of role (a one-line role is centred in that room), then the dates, the whole stack centred inside the plate minus
 * PLATE_PAD. So the company, the rule and the dates sit at the same height and size on every plate whatever the role's length.
 * Only a text too wide for the plate steps down (the company wraps); it then moves the whole grid, never the role alone.
 * `measure(size, text, kind)` is the width in px. Pure. Rows are centre-lines: a row at y with size s fills y - s/2 .. y + s/2.
 */
export function layoutPlateText(measure: (size: number, text: string, kind: 'company' | 'title' | 'dates') => number, company: string, title: string, dates: string, w: number, h: number): TextRow[] {
  const iw = w * (1 - 2 * PLATE_PAD);
  const ih = h * (1 - 2 * PLATE_PAD);
  const lineH = 1.08;
  const hasTitle = title.trim() !== '';
  const hasDates = dates.trim() !== '';
  const G = PLATE_GRID;
  const cf = fitTitle((s, t) => measure(s, t, 'company'), company.replace(/-(?=\S)/g, '- '), iw, ih * 0.5, h * G.company, h * 0.07, lineH);
  const cLines = cf.lines.map((l) => l.replace(/- /g, '-'));
  const tf = hasTitle ? fitTitle((s, x) => measure(s, x, 'title'), title, iw, 2 * h * G.role * lineH, h * G.role, h * 0.04, lineH) : { size: 0, lines: [] as string[] };
  let ds = hasDates ? h * G.dates : 0;
  while (hasDates && ds > h * 0.035 && measure(ds, dates, 'dates') > iw) ds -= 1;
  const roleRoom = hasTitle ? 2 * h * G.role * lineH : 0;
  const gap = h * G.gap;
  const parts = [cLines.length * cf.size * lineH, roleRoom, hasDates ? ds * lineH : 0].filter((n) => n > 0);
  const stack = parts.reduce((n, v) => n + v, 0) + (parts.length - 1) * gap;
  const k = Math.min(1, ih / stack);
  let y = (h - stack * k) / 2;
  const rows: TextRow[] = [];
  const cs = cf.size * k;
  for (const line of cLines) {
    rows.push({ text: line, size: cs, y: y + (cs * lineH) / 2, kind: 'company' });
    y += cs * lineH;
  }
  y += gap * k;
  if (hasTitle) {
    const ts = tf.size * k;
    const used = tf.lines.length * ts * lineH;
    let ty = y + (roleRoom * k - used) / 2;
    for (const line of tf.lines) {
      rows.push({ text: line, size: ts, y: ty + (ts * lineH) / 2, kind: 'title' });
      ty += ts * lineH;
    }
    y += roleRoom * k + gap * k;
  }
  if (hasDates) rows.push({ text: dates, size: ds * k, y: y + (ds * k * lineH) / 2, kind: 'dates' });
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
  const rows = layoutPlateText(
    (size, text, kind) => {
      x.font = font(size, kind);
      return x.measureText(shown(text, kind)).width;
    },
    company,
    title,
    dates,
    w,
    h,
  );
  for (const r of rows) {
    x.font = font(r.size, r.kind);
    x.fillStyle = css(r.kind === 'company' ? ink.company : ink.title);
    x.fillText(shown(r.text, r.kind), w / 2, r.y);
  }
  // A fine rule between the company and what follows it (the approved look): a fixed distance under the company row, so it sits at
  // the same height on every plate.
  const last = [...rows].reverse().find((r) => r.kind === 'company');
  if (last && rows.some((r) => r.kind !== 'company')) {
    const iw = w * (1 - 2 * PLATE_PAD);
    x.globalAlpha = 0.55;
    x.fillStyle = css(ink.title);
    x.fillRect(w / 2 - iw / 2, last.y + last.size * 0.54 + h * PLATE_GRID.gap * 0.5, iw, Math.max(2, h * 0.006));
    x.globalAlpha = 1;
  }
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
