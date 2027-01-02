// A flag's title keeps clear of the gold border: "moodscapist" sat too near the edge (M6-B).
import { describe, expect, it } from 'vitest';
import { FLAG_TEXT_W, fitTitle } from '../../src/scene/rooms/projectsPaint';

const INNER_BORDER = 44; // the inner gold line's distance from the flag's side, in the 512-wide design space
const W = 512;

describe('flag title margin', () => {
  // A wide font, so the test does not depend on the page's: 0.62 em a letter.
  const measure = (size: number, text: string): number => text.length * size * 0.62;
  it('leaves at least 40 units clear between the text and the inner border on each side', () => {
    expect((W - FLAG_TEXT_W) / 2 - INNER_BORDER).toBeGreaterThanOrEqual(40);
  });
  it('no line of a long one-word title is wider than the allowed width', () => {
    for (const title of ['moodscapist', 'Hall of Fame portfolio', 'A very long project title that wraps over many lines']) {
      const fit = fitTitle(measure, title, FLAG_TEXT_W, 200, 118, 40);
      for (const l of fit.lines) expect(measure(fit.size, l), title).toBeLessThanOrEqual(FLAG_TEXT_W);
    }
  });
});
