// Shoot Around's icons: glowing line art drawn in code on a canvas, one per interest id. An id without a drawing gets a plain basketball
// outline. Pure canvas 2D: no three.js.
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
    OUTLINE(c, s);
    seamArc(c, -0.02, -0.95, 0.95, s);
    seamArc(c, 1.02, Math.PI - 0.95, Math.PI + 0.95, s);
  },
  volleyball(c, s) {
    circle(c, 0.5, 0.5, 0.36, s);
    for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
      c.beginPath();
      c.moveTo(0.5 * s, 0.5 * s);
      c.quadraticCurveTo((0.5 + 0.2 * Math.cos(a + 0.9)) * s, (0.5 + 0.2 * Math.sin(a + 0.9)) * s, (0.5 + 0.36 * Math.cos(a + 0.35)) * s, (0.5 + 0.36 * Math.sin(a + 0.35)) * s);
      c.stroke();
    }
    circle(c, 0.5, 0.5, 0.17, s);
  },
  badminton(c, s) {
    c.save();
    c.translate(0.5 * s, 0.5 * s);
    c.rotate(-0.6);
    c.translate(-0.5 * s, -0.5 * s);
    circle(c, 0.5, 0.78, 0.1, s);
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
const seamArc = (c: Ctx, x: number, a0: number, a1: number, s: number): void => {
  c.beginPath();
  c.arc(x * s, 0.5 * s, 0.4 * s, a0, a1);
  c.stroke();
};

/** Draws the icon of `id` in a square of `size` px at the origin, glowing, in its colour. */
export function drawIcon(c: Ctx, id: string, size: number, colour: string): void {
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
