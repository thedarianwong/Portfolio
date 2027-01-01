// Pure shapes and colour rules for the Locker room: no three.js import, so they test without a renderer.
import { LOCKER_LOOK as L } from './workLook';

export type Pt = readonly [number, number];

const quad = (a: Pt, c: Pt, b: Pt, n: number): Pt[] => {
  const out: Pt[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
};

/**
 * A basketball jersey from the front, counter-clockwise, y up with the shoulders at 0: two straps, a scooped neck,
 * deep armholes and a straight hem. Width and height come from the look.
 */
export function jerseyOutline(width: number = L.jersey.width, height: number = L.jersey.height): Pt[] {
  const sx = width / 0.51;
  const sy = height / 0.58;
  const p = (x: number, y: number): Pt => [x * sx, y * sy];
  const pts: Pt[] = [p(-0.09, 0), p(-0.165, 0)];
  pts.push(...quad(p(-0.165, 0), p(-0.13, -0.15), p(-0.25, -0.24), 8));
  pts.push(p(-0.255, -0.58), p(0.255, -0.58), p(0.25, -0.24));
  pts.push(...quad(p(0.25, -0.24), p(0.13, -0.15), p(0.165, 0), 8));
  pts.push(p(0.09, 0));
  pts.push(...quad(p(0.09, 0), p(0.09, -0.16), p(0, -0.16), 8));
  pts.push(...quad(p(0, -0.16), p(-0.09, -0.16), p(-0.09, 0), 8).slice(0, -1));
  return pts;
}

/** Signed area: positive for a counter-clockwise polygon. */
export function area(poly: readonly Pt[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i]!;
    const [x1, y1] = poly[(i + 1) % poly.length]!;
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

/** The polygon moved `d` inward (outward when negative), by the mitred vertex normals. */
export function offsetPolygon(poly: readonly Pt[], d: number): Pt[] {
  const ccw = area(poly) > 0 ? 1 : -1;
  const n = poly.length;
  return poly.map((p, i) => {
    const a = poly[(i + n - 1) % n]!;
    const b = poly[(i + 1) % n]!;
    const norm = (from: Pt, to: Pt): Pt => {
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const len = Math.hypot(dx, dy) || 1;
      return [(-dy / len) * ccw, (dx / len) * ccw];
    };
    const n1 = norm(a, p);
    const n2 = norm(p, b);
    let nx = n1[0] + n2[0];
    let ny = n1[1] + n2[1];
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const cos = Math.max(0.5, nx * n1[0] + ny * n1[1]); // miter, capped
    return [p[0] + (nx * d) / cos, p[1] + (ny * d) / cos] as Pt;
  });
}

/** "#RRGGBB" as a number, or `fallback` for anything else. */
export function parseHex(h: string | undefined, fallback: number): number {
  return h && /^#[0-9a-fA-F]{6}$/.test(h) ? parseInt(h.slice(1), 16) : fallback;
}

const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function luminance(hex: number): number {
  return 0.2126 * lin(((hex >> 16) & 255) / 255) + 0.7152 * lin(((hex >> 8) & 255) / 255) + 0.0722 * lin((hex & 255) / 255);
}
/** WCAG contrast ratio, 1 .. 21. */
export function contrast(a: number, b: number): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export interface Ink { company: number; title: number }
/**
 * Lettering colours on a plate: the trim colour for the company when it reads at 4.5 or more, else white, else black
 * (whichever is stronger); the title in white or near-black, whichever is stronger.
 */
export function plateInk(base: number, trim: number): Ink {
  const white = 0xffffff;
  const black = 0x0b0b0e;
  const stronger = contrast(base, white) >= contrast(base, black) ? white : black;
  const company = contrast(base, trim) >= 4.5 ? trim : contrast(base, white) >= 4.5 ? white : stronger;
  return { company, title: stronger };
}

/**
 * How much the plate's fill (never the jersey) moves away from its lettering, in linear light: the room's warm light and shade
 * eat part of the painted contrast, so a mid-tone brand colour goes a little deeper under light ink, a little lighter under
 * dark ink. 1 when the painted contrast already has room to spare (7 : 1).
 */
export function plateTone(base: number, ink: number): number {
  const c = contrast(base, ink);
  if (c >= 7) return 1;
  return ink > 0x808080 ? 0.64 : 1.18;
}

/** The plate's fill as painted: the brand colour moved by `plateTone`, in linear light (what a colour multiply does in the renderer). */
export function tonedPlate(base: number, ink: number): number {
  const k = plateTone(base, ink);
  const enc = (v: number): number => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055));
  const ch = (shift: number): number => Math.min(255, Math.max(0, enc(lin(((base >> shift) & 255) / 255) * k)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** The plate's box in the locker's own coordinates (for SceneApi.screenRect): the whole plate. */
export function plateBox(): [number, number, number, number, number, number] {
  const P = L.plate;
  return [-P.width / 2, P.bottomAt, P.front, P.width / 2, P.bottomAt + P.height, P.front];
}
