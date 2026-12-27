import { describe, expect, it } from 'vitest';
import { fitTitle, paintFlag, wrapWords } from '../../src/scene/rooms/projectsPaint';

// 10 px per character: easy to reason about.
const measure = (size: number, text: string) => text.length * size * 0.5;
const widest = (size: number, lines: string[]) => Math.max(0, ...lines.map((l) => measure(size, l)));

describe('flag titles', () => {
  it('wraps on spaces and keeps a long word whole', () => {
    expect(wrapWords((t) => t.length * 10, 'Unified Quant System', 100)).toEqual(['Unified', 'Quant', 'System']);
    expect(wrapWords((t) => t.length * 10, 'Cafe Shift Scheduler', 190)).toEqual(['Cafe Shift', 'Scheduler']);
    expect(wrapWords((t) => t.length * 10, 'Supercalifragilistic', 50)).toEqual(['Supercalifragilistic']);
    expect(wrapWords((t) => t.length * 10, '   ', 50)).toEqual([]);
  });

  it('fits every title inside the flag, shrinking the font as needed', () => {
    for (const title of ['Munch', 'moodscapist', 'Unified Quant System', 'Cafe Shift Scheduler', 'Software Factory', 'A Very Long Project Name That Keeps Going On And On Forever']) {
      const fit = fitTitle(measure, title, 380, 360, 112, 40);
      expect(fit.lines.length).toBeGreaterThan(0);
      expect(widest(fit.size, fit.lines)).toBeLessThanOrEqual(380);
      expect(fit.lines.length * fit.size * 1.08).toBeLessThanOrEqual(360 + 1e-6);
    }
  });

  it('uses a big font for a short title and cuts an impossible one with an ellipsis', () => {
    expect(fitTitle(measure, 'Munch', 380, 360, 112, 40).size).toBeGreaterThan(80);
    const cut = fitTitle(measure, 'x'.repeat(400), 380, 100, 112, 40);
    expect(cut.size).toBe(40);
    expect(cut.lines.at(-1)!.endsWith('…')).toBe(true);
    expect(widest(cut.size, cut.lines)).toBeLessThanOrEqual(380);
  });

  it('paints nothing without a DOM', () => {
    expect(paintFlag('Munch', { width: 512, family: 'serif' })).toBeNull();
  });
});
