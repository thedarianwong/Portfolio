import { describe, expect, it } from 'vitest';
import { activeWeights, atmosphereFor } from './engine';
import { SHOTS } from './shots';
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

describe('atmosphereFor', () => {
  it('returns a hex bg and an rgba glow for every shot', () => {
    for (let i = 0; i < SHOT_COUNT; i++) {
      const a = atmosphereFor(i);
      expect(a.bg).toMatch(/^#[0-9a-f]{6}$/i);
      expect(a.glow).toMatch(/^rgba\(/);
    }
  });

  it('maps each shot to its storyboard chapter colour', () => {
    expect(atmosphereFor(0).bg).toBe('#0d0a1a'); // prologue
    expect(atmosphereFor(1).bg).toBe('#0a141c'); // origins
    expect(atmosphereFor(5).bg).toBe('#0a1a14'); // present-day
  });

  it('clamps out-of-range indices', () => {
    expect(atmosphereFor(-1).bg).toBe(atmosphereFor(0).bg);
    expect(atmosphereFor(99).bg).toBe(atmosphereFor(SHOT_COUNT - 1).bg);
  });

  it('has an atmosphere for every configured shot', () => {
    expect(SHOTS.every((s) => atmosphereFor(s.index).bg.length === 7)).toBe(true);
  });

  it('resolves the second chapter for the shot that spans two', () => {
    // Shot 5 covers Side Quests -> Boss Battles, so it fades orange to red.
    const spanning = SHOTS.find((s) => s.chapterIdEnd !== undefined);
    expect(spanning).toBeDefined();
    const a = atmosphereFor(spanning!.index);
    expect(a.bgEnd).toBe('#1a0a0a'); // boss-battles
    expect(a.bgEnd).not.toBe(a.bg);
  });

  it('leaves bgEnd undefined for single-chapter shots', () => {
    expect(atmosphereFor(0).bgEnd).toBeUndefined();
  });
});
