import type { AdTheme } from '../theme';

/**
 * Literal accent values for the shader.
 *
 * WebGL cannot read CSS custom properties, so these mirror the --t-* accent
 * block in globals.css. Keep the two in sync: if an accent changes there and
 * not here, the object's rim light quietly stops matching the act it belongs
 * to.
 */
const ACCENT_HEX: Record<string, { light: string; dark: string }> = {
  amber: { light: '#b47708', dark: '#ffb224' },
  data: { light: '#1b3fe0', dark: '#5b8cff' },
  bull: { light: '#0b7a52', dark: '#21d08a' },
  bear: { light: '#c8281b', dark: '#ff5a4d' },
};

export type Rgb = readonly [number, number, number];

/** Hex to 0..1 rgb. Returns amber for anything unparseable. */
export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [1, 0.7, 0.14];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function accentRgb(id: string, theme: AdTheme): Rgb {
  const entry = ACCENT_HEX[id] ?? ACCENT_HEX.amber;
  return hexToRgb(theme === 'dark' ? entry.dark : entry.light);
}

/**
 * Accent for a continuous act position, blended across the boundary.
 *
 * Snapping the accent at the halfway point would pop the object's rim light
 * one frame while the rest of the stage is still mid-dissolve -- the same
 * class of mismatch that made the particle fields overlap.
 */
export function accentAt(
  actPos: number,
  accents: readonly string[],
  theme: AdTheme,
): Rgb {
  if (accents.length === 0) return accentRgb('amber', theme);
  const clamped = Math.max(0, Math.min(accents.length - 1, actPos));
  const i = Math.floor(clamped);
  const j = Math.min(accents.length - 1, i + 1);
  const f = clamped - i;
  const a = accentRgb(accents[i], theme);
  const b = accentRgb(accents[j], theme);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
