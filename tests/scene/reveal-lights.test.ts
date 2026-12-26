import { describe, expect, it } from 'vitest';
import { clampLevel, HOUSE_LIGHTS, houseWeights, partLevel, REVEAL_LIGHTS, signLight, uniformLevels, type RevealPart } from '../../src/scene/reveal';

const HOUSE: RevealPart = { kind: 'house' };
const quadrant = { 'house:1': [-8, -5], 'house:2': [8, -5], 'house:3': [8, 5], 'house:4': [-8, 5] } as const;

describe('reveal lights: levels', () => {
  it('lists every RevealLight once', () => {
    expect(new Set(REVEAL_LIGHTS).size).toBe(11);
  });
  it('defaults every light to 1 (lit)', () => {
    expect(Object.values(uniformLevels())).toEqual(Array(11).fill(1));
  });
  it('clamps levels and reads NaN as dark', () => {
    expect([clampLevel(-1), clampLevel(0.4), clampLevel(3), clampLevel(Number.NaN)]).toEqual([0, 0.4, 1, 0]);
  });
  it('maps sign rooms to their lights', () => {
    expect(['projects', 'work', 'research', 'press'].map((r) => signLight(r as 'work'))).toEqual(['sign:projects', 'sign:work', 'sign:research', 'sign:press']);
  });
});

describe('reveal lights: house sections', () => {
  it('weights always sum to 1 across the court', () => {
    for (let x = -16; x <= 16; x += 0.5)
      for (let z = -9; z <= 9; z += 0.5) {
        const w = houseWeights(x, z);
        expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
        for (const v of w) expect(v).toBeGreaterThanOrEqual(0);
      }
  });
  it('each house light lights only its own section', () => {
    for (const light of HOUSE_LIGHTS) {
      const levels = uniformLevels(0);
      levels[light] = 1;
      for (const [other, [x, z]] of Object.entries(quadrant)) {
        expect(partLevel(HOUSE, levels, x, z)).toBe(other === light ? 1 : 0);
      }
      // Named parts stay dark.
      expect(partLevel({ kind: 'light', light: 'jumbotron' }, levels, 0, 0)).toBe(0);
    }
  });
  it('blends neighbouring sections across the centre lines', () => {
    const levels = uniformLevels(0);
    levels['house:1'] = 1;
    expect(partLevel(HOUSE, levels, 0, -5)).toBeCloseTo(0.5, 12);
    expect(partLevel(HOUSE, levels, 0, 0)).toBeCloseTo(0.25, 12);
  });
});

describe('reveal lights: named parts', () => {
  it('each named light drives only its own part', () => {
    const named = REVEAL_LIGHTS.filter((l) => !l.startsWith('house:')) as Array<Extract<RevealPart, { kind: 'light' }>['light']>;
    for (const light of named) {
      const levels = uniformLevels(0);
      levels[light] = 1;
      for (const other of named) expect(partLevel({ kind: 'light', light: other }, levels, 0, 0)).toBe(other === light ? 1 : 0);
      expect(partLevel(HOUSE, levels, -8, -5)).toBe(0);
    }
  });
  it('all at 0 is dark everywhere, all at 1 is untouched', () => {
    for (const [x, z] of Object.values(quadrant)) {
      expect(partLevel(HOUSE, uniformLevels(0), x, z)).toBe(0);
      expect(partLevel(HOUSE, uniformLevels(1), x, z)).toBe(1);
    }
  });
});
