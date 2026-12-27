// The AgX inverse the plates, jerseys and ball use so brand colours survive the renderer's tone mapping.
import { describe, expect, it } from 'vitest';
import { agx, nearestAgx } from '../../src/scene/rooms/workTone';

const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hexLin = (h: number): [number, number, number] => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];

describe('AgX inverse', () => {
  const disp = (c: readonly number[]) => c.map((x) => Math.round((x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055) * 255));
  it('agx pulls a saturated colour toward grey and lifts a dark one: the problem being solved', () => {
    const red = disp(agx(hexLin(0xf04e39)));
    const navy = disp(agx(hexLin(0x00365b)));
    expect(red[1]).toBeGreaterThan(100); // 78 in the brand colour: pink
    expect(navy[1]! - 54).toBeGreaterThan(5);
  });
  it('the refined inverse brings the colours that can be reached back to themselves', () => {
    // [colour, allowed error per channel in 0..255]: navy, TransLink, Surge and MSSC are within reach
    for (const [h, tol] of [[0x00365b, 4], [0x3b4db0, 4], [0x0179c1, 50], [0xbc292a, 20]] as const) {
      const got = disp(agx(nearestAgx(hexLin(h), 0.85, 8, 1)));
      const want = disp(hexLin(h));
      for (let i = 0; i < 3; i++) expect(Math.abs(got[i]! - want[i]!), h.toString(16)).toBeLessThanOrEqual(tol);
    }
  });
  const lab = (c: readonly number[]) => {
    const [r, g, b] = c as [number, number, number];
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const X = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
    const Y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const Z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  };
  const dE = (a: readonly number[], b: readonly number[]) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]!));
  it('is perceptually closer than the plain colour for all six brands (Vancity far closer; WorkSafe orange is limited by AgX itself)', () => {
    for (const h of [0x00365b, 0xf04e39, 0xf79020, 0x0179c1, 0xbc292a, 0x3b4db0]) {
      const want = hexLin(h);
      expect(dE(agx(nearestAgx(want, 0.85, 8, 0.9)), want), h.toString(16)).toBeLessThanOrEqual(dE(agx(want), want) + 0.5);
    }
    const v = hexLin(0xf04e39);
    expect(dE(agx(nearestAgx(v, 0.85, 8, 0.9)), v)).toBeLessThan(dE(agx(v), v) / 1.5);
  });
  it('black stays black, and nothing is pushed past the ceiling', () => {
    expect(nearestAgx([0, 0, 0]).every((x) => x < 0.001)).toBe(true);
    expect(Math.max(...agx(nearestAgx([5, 5, 5])))).toBeLessThanOrEqual(0.9);
  });
});
