import { describe, expect, it } from 'vitest';
import { gaussian, mulberry32 } from './rng';
import { SEED } from './constants';

describe('mulberry32', () => {
  it('returns values in [0, 1)', () => {
    const rand = mulberry32(SEED);
    for (let i = 0; i < 1000; i++) {
      const v = rand();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('is deterministic for a given seed', () => {
    const a = mulberry32(SEED);
    const b = mulberry32(SEED);
    const seqA = Array.from({ length: 50 }, () => a());
    const seqB = Array.from({ length: 50 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    expect(a()).not.toBe(b());
  });
});

describe('gaussian', () => {
  it('is deterministic for a given seed', () => {
    const a = mulberry32(SEED);
    const b = mulberry32(SEED);
    expect(gaussian(a)).toBe(gaussian(b));
  });

  it('has roughly zero mean and unit variance over many samples', () => {
    const rand = mulberry32(SEED);
    const n = 20000;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const v = gaussian(rand);
      sum += v;
      sumSq += v * v;
    }
    const mean = sum / n;
    expect(Math.abs(mean)).toBeLessThan(0.05);
    expect(Math.abs(sumSq / n - 1)).toBeLessThan(0.05);
  });
});
