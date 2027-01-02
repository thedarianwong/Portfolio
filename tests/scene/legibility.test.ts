// Words must stay readable (ADR-005, Darian's top wish): the painted letters against their plates, by WCAG contrast.
// Body text needs 4.5 : 1; large names 3 : 1. These are the painted colours before the film; the film keeps its light off
// every readable mesh (readable.ts), and the measured values on captures are in artifacts/m6-b/contrast.md.
import { describe, expect, it } from 'vitest';
import { LABEL_LETTER, LABEL_PLATE, LETTER, PLATE } from '../../src/scene/courtPaint';
import { FLAG_CLOTH, FLAG_LETTER } from '../../src/scene/rooms/projectsPaint';

const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * lin(((n >> 16) & 255) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255);
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('painted letters against their plates', () => {
  it('jumbotron names: at least 4.5 : 1', () => {
    expect(contrast(LETTER, PLATE)).toBeGreaterThanOrEqual(4.5);
  });
  it('tunnel names: at least 4.5 : 1', () => {
    expect(contrast(LABEL_LETTER, LABEL_PLATE)).toBeGreaterThanOrEqual(4.5);
  });
  it('flag titles against the lightest stop of the cloth: at least 4.5 : 1', () => {
    for (const [, cloth] of FLAG_CLOTH) expect(contrast(FLAG_LETTER, cloth), cloth).toBeGreaterThanOrEqual(4.5);
  });
});
