import { describe, expect, it } from 'vitest';
import { decideShot, releaseError, SHOT_TUNING, windowScale } from '../../src/shot/outcome';
import { player, rng } from './shot-players';

const T = SHOT_TUNING;
/** A gesture at `d` base-window units out along the angle axis. */
const out = (d: number) => ({ angle: d * T.angleWindow, power: T.idealPower });

describe('decideShot: the window', () => {
  it('swishes a centred release', () => {
    expect(decideShot({ angle: 0, power: T.idealPower }, 0)).toEqual({ result: 'swish', assisted: false });
  });
  it('swishes anywhere inside the swish share', () => {
    expect(decideShot(out(T.swishShare * 0.99), 0).result).toBe('swish');
    expect(decideShot({ angle: 0, power: T.idealPower - T.powerWindow * T.swishShare * 0.99 }, 0).result).toBe('swish');
  });
  it('rims in at the edges of the window', () => {
    expect(decideShot(out(T.swishShare + 0.05), 0).result).toBe('rim-in');
    expect(decideShot(out(0.99), 0).result).toBe('rim-in');
    expect(decideShot(out(-0.99), 0).result).toBe('rim-in');
    expect(decideShot({ angle: 0, power: T.idealPower + T.powerWindow * 0.99 }, 0).result).toBe('rim-in');
  });
  it('misses outside the window', () => {
    expect(decideShot(out(1.01), 0)).toEqual({ result: 'miss', assisted: false });
    expect(decideShot({ angle: 0, power: 0 }, 0).result).toBe('miss');
    expect(decideShot({ angle: 1.2, power: T.idealPower }, 0).result).toBe('miss');
  });
  it('is forgiving: a good-looking release (within ~15 deg, sensible power) scores', () => {
    for (const angle of [-0.25, -0.12, 0, 0.12, 0.25])
      for (const power of [0.42, 0.5, 0.55, 0.62, 0.68]) {
        const e = releaseError({ angle, power });
        if (e.size <= 1) expect(decideShot({ angle, power }, 0).result).not.toBe('miss');
      }
    expect(decideShot({ angle: 0.2, power: 0.45 }, 0).result).not.toBe('miss');
  });
  it('clamps angle and power, and survives non-finite input', () => {
    expect(decideShot({ angle: 99, power: 0.55 }, 0)).toEqual(decideShot({ angle: Math.PI / 2, power: 0.55 }, 0));
    expect(decideShot({ angle: 0, power: 5 }, 0)).toEqual(decideShot({ angle: 0, power: 1 }, 0));
    expect(decideShot({ angle: Number.NaN, power: Number.NaN }, 0).result).toBe('miss');
    expect(decideShot({ angle: 0, power: T.idealPower }, Number.NaN).result).toBe('swish');
  });
});

describe('decideShot: widening (FR-4)', () => {
  it('does not widen before two misses', () => {
    expect(windowScale(0)).toBe(1);
    expect(windowScale(1)).toBe(1);
    expect(windowScale(2)).toBeGreaterThan(1);
  });
  it('turns a miss at misses=0 into an assisted make at misses=2', () => {
    const g = out(1.2);
    expect(decideShot(g, 0).result).toBe('miss');
    expect(decideShot(g, 1).result).toBe('miss');
    const widened = decideShot(g, 2);
    expect(widened.result).not.toBe('miss');
    expect(widened.assisted).toBe(true);
  });
  it('keeps growing with more misses, up to a cap', () => {
    for (let m = 1; m < 20; m++) expect(windowScale(m)).toBeGreaterThanOrEqual(windowScale(m - 1));
    expect(windowScale(1000)).toBe(T.widenMax);
  });
  it('never turns a make into a miss, nor a swish into a rim-in', () => {
    const rank = { miss: 0, 'rim-in': 1, swish: 2 } as const;
    for (let a = -1.6; a <= 1.6; a += 0.02)
      for (let p = 0; p <= 1; p += 0.02) {
        let prev = rank[decideShot({ angle: a, power: p }, 0).result];
        for (let m = 1; m <= 8; m++) {
          const now = rank[decideShot({ angle: a, power: p }, m).result];
          expect(now).toBeGreaterThanOrEqual(prev);
          prev = now;
        }
      }
  });
  it('marks a make as assisted only when the base window would have missed', () => {
    expect(decideShot({ angle: 0, power: T.idealPower }, 6).assisted).toBe(false);
    expect(decideShot(out(0.9), 6).assisted).toBe(false);
  });
});

describe('decideShot: determinism', () => {
  it('gives the same output for the same input, every time', () => {
    const next = rng(7);
    for (let i = 0; i < 500; i++) {
      const g = { angle: (next() - 0.5) * 2, power: next() };
      const m = Math.floor(next() * 7);
      const first = decideShot(g, m);
      for (let k = 0; k < 3; k++) expect(decideShot({ ...g }, m)).toEqual(first);
    }
  });
});

describe('make rate with human-like releases (Decision (c))', () => {
  it('is about 75% on the first try and at least 95% within three', () => {
    const sessions = 2000;
    const next = rng(20261224);
    const byTry = [0, 0, 0];
    let assisted = 0;
    for (let s = 0; s < sessions; s++) {
      const shoot = player(next);
      for (let misses = 0; misses < 3; misses++) {
        const o = decideShot(shoot(), misses);
        if (o.result === 'miss') continue;
        for (let k = misses; k < 3; k++) byTry[k] = (byTry[k] as number) + 1;
        if (o.assisted) assisted++;
        break;
      }
    }
    const [r1, r2, r3] = byTry.map((n) => n / sessions) as [number, number, number];
    console.info(
      `make rate over ${sessions} seeded sessions: try 1 ${(r1 * 100).toFixed(1)}%, ` +
        `by try 2 ${(r2 * 100).toFixed(1)}%, by try 3 ${(r3 * 100).toFixed(1)}%, assisted ${((assisted / sessions) * 100).toFixed(1)}%`,
    );
    expect(r1).toBeGreaterThanOrEqual(0.7);
    expect(r1).toBeLessThanOrEqual(0.8);
    expect(r3).toBeGreaterThanOrEqual(0.95);
  });
});
