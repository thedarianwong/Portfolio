// WCAG contrast helpers shared by the UI colour tests.
export type Rgb = [number, number, number];
export const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lin = (v: number): number => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
export const lum = ([r, g, b]: Rgb): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const ratio = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** `c` at `alpha` over `under`. */
export const over = (c: Rgb, alpha: number, under: Rgb): Rgb =>
  c.map((v, i) => v * alpha + under[i]! * (1 - alpha)) as Rgb;
/** What `color-mix(in srgb, c 78%, #000)` gives: the hover fill of every button. */
export const hover = (c: Rgb): Rgb => over(c, 0.78, [0, 0, 0]);
