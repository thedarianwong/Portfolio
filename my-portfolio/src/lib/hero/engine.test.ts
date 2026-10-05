import { describe, expect, it } from 'vitest';
import { activeWeights } from './engine';
import { SHOT_COUNT } from './constants';

describe('activeWeights', () => {
  it('returns only non-zero weights', () => {
    const w = new Float32Array([0, 0.25, 0, 0.75, 0, 0]);
    expect(activeWeights(w)).toEqual([
      { index: 1, weight: 0.25 },
      { index: 3, weight: 0.75 },
    ]);
  });

  it('returns a single entry when one formation holds full weight', () => {
    const w = new Float32Array([1, 0, 0, 0, 0, 0]);
    expect(activeWeights(w)).toEqual([{ index: 0, weight: 1 }]);
  });

  it('ignores negligible weights so a dying formation stops costing work', () => {
    const w = new Float32Array([0.0001, 0.9999, 0, 0, 0, 0]);
    const active = activeWeights(w);
    expect(active).toHaveLength(1);
    expect(active[0].index).toBe(1);
  });

  it('returns at most two entries for any crossfade the timeline produces', () => {
    for (let i = 0; i < SHOT_COUNT - 1; i++) {
      const w = new Float32Array(SHOT_COUNT);
      w[i] = 0.4;
      w[i + 1] = 0.6;
      expect(activeWeights(w).length).toBeLessThanOrEqual(2);
    }
  });

  it('returns an empty list when nothing is active', () => {
    expect(activeWeights(new Float32Array(SHOT_COUNT))).toEqual([]);
  });
});

// Field colour moved out of the engine entirely: it is a pure lookup from the
// beat index via theme.ts, covered by theme.test.ts and beats.test.ts. The
// engine no longer imports src/data/story.ts at all.
