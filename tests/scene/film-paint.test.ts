// Titles on the tape spines: the fit never breaks a word and never uses more than two lines.
import { describe, expect, it } from 'vitest';
import { fitSpine, paintSpines } from '../../src/scene/rooms/researchPaint';

// A fixed-width stand-in for a font: 0.46 em a letter.
const measure = (size: number, text: string): number => text.length * size * 0.46;
const TITLES = ['Factor Research', 'The Agent Company Question', 'Sentiment vs Prediction Markets', 'Confidence-Scored Nutrition', 'A', 'Extraordinarily'];

describe('spine titles', () => {
  it('fit in two lines or fewer, whole words, inside the width', () => {
    for (const title of TITLES) {
      const fit = fitSpine(measure, title, 691, 307, 175, 44);
      expect(fit.lines.length).toBeLessThanOrEqual(2);
      expect(fit.lines.join(' ')).toBe(title);
      for (const line of fit.lines) expect(measure(fit.size, line)).toBeLessThanOrEqual(691);
    }
  });
  it('take the biggest size that fits, so a short title is big and the longest is still readable', () => {
    expect(fitSpine(measure, 'Factor Research', 691, 307, 175, 44).size).toBeGreaterThan(fitSpine(measure, 'Sentiment vs Prediction Markets', 691, 307, 175, 44).size);
    // The longest title at a phone: the tile is about 150 px wide for 768, so its text is at least 12 px tall.
    const fit = fitSpine(measure, 'Sentiment vs Prediction Markets', 691, 307, 175, 44);
    expect((fit.size / 768) * 150).toBeGreaterThan(12);
  });
  it('without a canvas there is no atlas', () => {
    expect(paintSpines(TITLES, 1.4 / 0.5)).toBeNull();
    expect(paintSpines([], 2)).toBeNull();
  });
});
