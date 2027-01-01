// Shoot Around's icons: glowing line art drawn in code on a canvas, one per interest id, and the short move each makes as the
// ball passes. An id without a drawing gets a plain basketball outline. No brands, characters or tickers. Pure canvas 2D: no three.js.

export interface IconMove {
  /** Radians the icon is turned about its middle. */
  rot: number;
  /** Up, as a share of the icon's height. */
  dy: number;
  /** Stretch across (brackets snapping apart). */
  sx: number;
  /** Brightness factor (a shutter blink, a twinkle). */
  blink: number;
  /** How much of the icon is drawn, from the bottom up (1: all). */
  mask: number;
}

const clamp = (k: number): number => Math.min(1, Math.max(0, k));
const ease = (k: number): number => 1 - (1 - clamp(k)) ** 3;
const bump = (k: number, at: number, width: number): number => Math.max(0, 1 - Math.abs(k - at) / width);
const REST: IconMove = { rot: 0, dy: 0, sx: 1, blink: 1, mask: 1 };

/** The accent of each icon, one each. */
export const ICON_COLOURS: Record<string, string> = {
  basketball: '#e5793a',
  badminton: '#3fa08c',
  volleyball: '#e0a02c',
  'photography-videography': '#3a8fc4',
  'building-projects': '#5a74bc',
  'stock-market': '#3c9a68',
  'shows-and-anime': '#d8607a',
};
export const FALLBACK_COLOUR = '#ffb870';
export const colourOf = (id: string): string => ICON_COLOURS[id] ?? FALLBACK_COLOUR;

/** The move of icon `id` while the flash runs: `k` is 0 as the ball passes and 1 when the flash is over. At 0 and 1 it rests. */
export function iconMove(id: string, k: number): IconMove {
  const f = clamp(k);
  if (f <= 0 || f >= 1) return { ...REST };
  switch (id) {
    case 'basketball':
      return { ...REST, rot: (Math.PI / 2) * (1 - ease(f)) * -1 };
    case 'badminton':
      return { ...REST, rot: 0.4 * Math.sin(Math.PI * f), dy: -0.06 * Math.sin(Math.PI * f) };
    case 'volleyball':
      return { ...REST, dy: 0.14 * 4 * f * (1 - f) };
    case 'photography-videography':
      return { ...REST, blink: 1 - 0.9 * bump(f, 0.5, 0.18) };
    case 'building-projects':
      return { ...REST, sx: 1 - 0.2 * (1 - ease(f)) + 0.06 * Math.sin(Math.PI * f), dy: -0.05 * (1 - ease(f)) };
    case 'stock-market':
      return { ...REST, mask: ease(f) };
    case 'shows-and-anime':
      return { ...REST, blink: 1 + 0.7 * Math.abs(Math.sin(4 * Math.PI * f)) * (1 - f) };
    default:
      return { ...REST };
  }
}

type Ctx = CanvasRenderingContext2D;
type Draw = (c: Ctx, s: number) => void;

const line = (c: Ctx, pts: [number, number][], s: number, close = false): void => {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s)));
  if (close) c.closePath();
  c.stroke();
};
const circle = (c: Ctx, x: number, y: number, r: number, s: number): void => {
  c.beginPath();
  c.arc(x * s, y * s, r * s, 0, Math.PI * 2);
  c.stroke();
};
const sparkle = (c: Ctx, x: number, y: number, r: number, s: number): void => line(c, [[x, y - r], [x + r * 0.22, y - r * 0.22], [x + r, y], [x + r * 0.22, y + r * 0.22], [x, y + r], [x - r * 0.22, y + r * 0.22], [x - r, y], [x - r * 0.22, y - r * 0.22]], s, true);

/** Each draws in a unit box (0..1, y down) with room at the edges for the glow. */
const DRAW: Record<string, Draw> = {
  basketball(c, s) {
    circle(c, 0.5, 0.5, 0.36, s);
    line(c, [[0.5, 0.14], [0.5, 0.86]], s);
    line(c, [[0.14, 0.5], [0.86, 0.5]], s);
    c.beginPath();
    c.arc(-0.02 * s, 0.5 * s, 0.4 * s, -0.95, 0.95);
    c.stroke();
    c.beginPath();
    c.arc(1.02 * s, 0.5 * s, 0.4 * s, Math.PI - 0.95, Math.PI + 0.95);
    c.stroke();
  },
  volleyball(c, s) {
    circle(c, 0.5, 0.5, 0.36, s);
    for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
      c.beginPath();
      c.moveTo(0.5 * s, 0.5 * s);
      c.quadraticCurveTo((0.5 + 0.2 * Math.cos(a + 0.9)) * s, (0.5 + 0.2 * Math.sin(a + 0.9)) * s, (0.5 + 0.36 * Math.cos(a + 0.35)) * s, (0.5 + 0.36 * Math.sin(a + 0.35)) * s);
      c.stroke();
    }
    c.beginPath();
    c.arc(0.5 * s, 0.5 * s, 0.17 * s, 0, Math.PI * 2);
    c.stroke();
  },
  badminton(c, s) {
    c.save();
    c.translate(0.5 * s, 0.5 * s);
    c.rotate(-0.6);
    c.translate(-0.5 * s, -0.5 * s);
    c.beginPath();
    c.arc(0.5 * s, 0.78 * s, 0.1 * s, 0, Math.PI * 2);
    c.stroke();
    line(c, [[0.4, 0.7], [0.24, 0.24], [0.76, 0.24], [0.6, 0.7]], s);
    for (const x of [0.4, 0.5, 0.6]) line(c, [[x - (0.5 - x) * 0.6, 0.7], [0.24 + (x - 0.4) * 2.6, 0.24]], s);
    c.beginPath();
    c.ellipse(0.5 * s, 0.24 * s, 0.26 * s, 0.05 * s, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  },
  'photography-videography'(c, s) {
    c.beginPath();
    c.roundRect(0.12 * s, 0.28 * s, 0.76 * s, 0.5 * s, 0.07 * s);
    c.stroke();
    line(c, [[0.34, 0.28], [0.4, 0.18], [0.6, 0.18], [0.66, 0.28]], s);
    circle(c, 0.5, 0.53, 0.16, s);
    circle(c, 0.5, 0.53, 0.07, s);
    circle(c, 0.78, 0.38, 0.015, s);
  },
  'building-projects'(c, s) {
    line(c, [[0.3, 0.26], [0.1, 0.5], [0.3, 0.74]], s);
    line(c, [[0.7, 0.26], [0.9, 0.5], [0.7, 0.74]], s);
    c.strokeRect(0.42 * s, 0.42 * s, 0.16 * s, 0.16 * s);
  },
  'stock-market'(c, s) {
    const candles: [number, number, number][] = [[0.2, 0.6, 0.78], [0.4, 0.46, 0.66], [0.6, 0.34, 0.54], [0.8, 0.2, 0.42]];
    for (const [x, top, bottom] of candles) {
      line(c, [[x, top - 0.07], [x, bottom + 0.07]], s);
      c.strokeRect((x - 0.05) * s, top * s, 0.1 * s, (bottom - top) * s);
    }
    line(c, [[0.1, 0.78], [0.3, 0.6], [0.5, 0.64], [0.7, 0.4], [0.9, 0.14]], s);
  },
  'shows-and-anime'(c, s) {
    c.beginPath();
    c.roundRect(0.1 * s, 0.26 * s, 0.7 * s, 0.5 * s, 0.06 * s);
    c.stroke();
    line(c, [[0.38, 0.38], [0.38, 0.64], [0.58, 0.51]], s, true);
    line(c, [[0.35, 0.76], [0.28, 0.84]], s);
    line(c, [[0.55, 0.76], [0.62, 0.84]], s);
    sparkle(c, 0.86, 0.2, 0.09, s);
    sparkle(c, 0.92, 0.46, 0.06, s);
  },
};

/** The plain fallback: a basketball outline. */
const OUTLINE: Draw = (c, s) => {
  circle(c, 0.5, 0.5, 0.36, s);
  line(c, [[0.5, 0.14], [0.5, 0.86]], s);
  line(c, [[0.14, 0.5], [0.86, 0.5]], s);
};

/** Draws the icon of `id` in a square of `size` px at the origin, glowing, in its colour. */
export function drawIcon(c: Ctx, id: string, size: number, colour = colourOf(id)): void {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const mid = size / 2, my = size * 0.5, r = size * 0.4;
  c.fillStyle = colour; c.beginPath(); c.arc(mid, my, r, 0, Math.PI * 2); c.fill();
  c.save(); c.beginPath(); c.arc(mid, my, r, 0, Math.PI * 2); c.clip();
  c.fillStyle = 'rgba(40, 20, 50, 0.16)'; c.beginPath(); c.rect(0, 0, size, size); c.arc(mid - r * 0.2, my - r * 0.25, r, 0, Math.PI * 2, true); c.fill(); c.restore();
  c.strokeStyle = '#f6ead0'; c.lineWidth = size * 0.03; c.beginPath(); c.arc(mid, my, r, 0, Math.PI * 2); c.stroke();
  c.translate(mid - size * 0.28, my - size * 0.28);
  c.strokeStyle = '#fff8e8'; c.lineWidth = size * 0.56 * 0.06; (DRAW[id] ?? OUTLINE)(c, size * 0.56);
  c.restore();
}

export const hasIcon = (id: string): boolean => id in DRAW;
