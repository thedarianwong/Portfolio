// M3-L pure look logic: levels, layouts, haze, post per tier.
import { describe, expect, it } from 'vitest';
import { bankLevel, clusterLayout, COURT_LOOK, grainFrame, grainIndex, hazeFactor, lampOffsets, MAX_CLUSTERS, phaseOf, postFor, ribbonLevel } from '../../src/scene/look';

describe('bank and ribbon levels', () => {
  it('a bank is off at the work light and full at 1', () => {
    expect(bankLevel(COURT_LOOK.workLight)).toBe(0);
    expect(bankLevel(0)).toBe(0);
    expect(bankLevel(1)).toBe(1);
    expect(bankLevel(0.55)).toBeCloseTo(0.5, 12);
  });
  it('ribbons follow the lowest house level after the last bank', () => {
    expect(ribbonLevel([1, 1, 1, 0.1])).toBe(0);
    expect(ribbonLevel([1, 1, 1, 0.9])).toBe(0);
    expect(ribbonLevel([1, 1, 1, 1])).toBe(1);
    expect(ribbonLevel([0.99, 1, 1, 1])).toBeGreaterThanOrEqual(0.9);
  });
  it('lamps, beams, streaks and ribbons are all off at the dark work light', () => {
    const dark = [0.1, 0.1, 0.1, 0.1];
    expect(dark.map(bankLevel)).toEqual([0, 0, 0, 0]);
    expect(ribbonLevel(dark)).toBe(0);
  });
  it('banks start in the order 1, 2, 3, 4: bank n is off while house:n is at the work light', () => {
    const levels = [1, 0.1, 0.1, 0.1];
    expect(levels.map(bankLevel)).toEqual([1, 0, 0, 0]);
  });
});

describe('cluster layout', () => {
  const all = clusterLayout();
  it('has 12 clusters, three per bank', () => {
    expect(all).toHaveLength(MAX_CLUSTERS);
    for (const b of [1, 2, 3, 4]) expect(all.filter((c) => c.bank === b)).toHaveLength(3);
  });
  it('a smaller tier is a prefix: 4 is one per bank, 8 is two per bank', () => {
    expect(all.slice(0, 4).map((c) => c.bank)).toEqual([1, 2, 3, 4]);
    for (const b of [1, 2, 3, 4]) expect(all.slice(0, 8).filter((c) => c.bank === b)).toHaveLength(2);
  });
  it('clusters sit on the truss ring, radius 14 at height 12; banks 1 and 2 are in front (north), 3 and 4 behind', () => {
    for (const c of all) {
      expect(Math.hypot(c.pos[0], c.pos[2])).toBeCloseTo(14, 9);
      expect(c.pos[1]).toBe(12);
      expect(c.bank <= 2 ? c.pos[2] < 0 : c.pos[2] > 0).toBe(true);
    }
  });
  it('banks sit in their house section by x: 1 front left, 2 front right, 3 back right, 4 back left', () => {
    for (const c of all) expect(c.bank === 1 || c.bank === 4 ? c.pos[0] < 0 : c.pos[0] > 0).toBe(true);
  });
  it('every beam points down and its dir is a unit vector', () => {
    for (const c of all) {
      expect(Math.hypot(...c.dir)).toBeCloseTo(1, 12);
      expect(c.dir[1]).toBeLessThan(-0.3);
    }
  });
  it('lamps per cluster: 8, 6, 4 fit a 4 x 2 grid', () => {
    for (const n of [8, 6, 4]) expect(lampOffsets(n)).toHaveLength(n);
  });
});

describe('tier caps', () => {
  it('match the spec table', () => {
    const t = COURT_LOOK.tiers;
    expect([t.high.clusters, t.medium.clusters, t.low.clusters]).toEqual([12, 8, 4]);
    expect([t.high.lamps, t.medium.lamps, t.low.lamps]).toEqual([8, 6, 4]);
    expect([t.high.haze, t.medium.haze, t.low.haze]).toEqual([true, true, false]);
    expect([t.high.phones, t.medium.phones, t.low.phones]).toEqual([1400, 900, 600]);
  });
  it('one beam peaks at or under 0.25 before tone mapping', () => {
    expect(COURT_LOOK.beam.peak * Math.max(...COURT_LOOK.beam.color)).toBeLessThanOrEqual(0.25);
  });
  // M6-B (ADR-005): the lamps and their beams are the late sun, warm; the ribbon is the sky, cool. Was: all between 200 and 230 degrees.
  const hueOf = ([r, g, b]: readonly number[]): number => {
    const max = Math.max(r!, g!, b!);
    const d = max - Math.min(r!, g!, b!);
    if (max === r) return (60 * ((g! - b!) / d) + 360) % 360;
    return max === g ? 60 * (2 + (b! - r!) / d) : 60 * (4 + (r! - g!) / d);
  };
  it('beam and lamp hues stay warm (25 to 50 degrees), the ribbon sky blue (190 to 215)', () => {
    for (const c of [COURT_LOOK.beam.color, COURT_LOOK.lamp.color]) {
      expect(hueOf(c)).toBeGreaterThanOrEqual(25);
      expect(hueOf(c)).toBeLessThanOrEqual(50);
    }
    expect(hueOf(COURT_LOOK.ribbon.color)).toBeGreaterThanOrEqual(190);
    expect(hueOf(COURT_LOOK.ribbon.color)).toBeLessThanOrEqual(215);
  });
});

describe('floor streak', () => {
  it('is a faint warm reflection of the late sun (red leads, gentle saturation), so the floor does not turn orange in the dark', () => {
    // M6-B: was cool-neutral (blue led, saturation at most 0.2).
    const [r, g, b] = COURT_LOOK.floorStreak.color;
    expect(r).toBe(Math.max(r, g, b));
    expect((r - Math.min(r, g, b)) / r).toBeLessThanOrEqual(0.4);
  });
});

describe('haze', () => {
  it('drifts by at most 10% and never rises above 1', () => {
    let lo = 1;
    let hi = 0;
    for (let t = 0; t < 120; t += 0.05) for (let i = 0; i < 12; i++) {
      const h = hazeFactor(t, i, true);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    expect(hi).toBeLessThanOrEqual(1);
    expect(hi - lo).toBeLessThanOrEqual(0.1 + 1e-9);
  });
  it('is off on low and is a pure function of time, so a held clock holds it', () => {
    expect(hazeFactor(33, 5, false)).toBe(1);
    expect(hazeFactor(12.5, 3, true)).toBe(hazeFactor(12.5, 3, true));
  });
});

describe('grain and vignette per tier', () => {
  it('high full grain, medium reduced, low none at all (no post pass on phones)', () => {
    const [h, m, l] = [postFor('high'), postFor('medium'), postFor('low')];
    expect(h.grain).toBeGreaterThan(m.grain);
    expect(m.grain).toBeGreaterThan(0);
    expect(l.grain).toBe(0);
    for (const p of [h, m]) expect(p.vignette).toBeGreaterThan(0);
    expect(l.vignette).toBe(0);
  });
});

describe('grain seed over a long session', () => {
  const pcg = (v: number): number => {
    const state = (Math.imul(v >>> 0, 747796405) + 2891336453) >>> 0;
    const word = Math.imul((state >>> ((state >>> 28) + 4)) ^ state, 277803737) >>> 0;
    return ((word >>> 22) ^ word) >>> 0;
  };
  // The previous formula: summed in float32 (the shader's float math), then hashed.
  const oldIndex = (x: number, y: number, t: number): number => Math.fround(Math.fround(x + Math.fround(y * 4099)) + Math.fround(Math.floor(Math.fround(t * 24)) * 7919));
  const ages = [0, 600, 3600, 86400];
  const sample = (idx: (x: number, y: number) => number): number => {
    let same = 0;
    let n = 0;
    for (const y of [0, 1, 400, 2047, 4093, 4096]) {
      for (let x = 100; x < 160; x++) {
        n++;
        if (pcg(idx(x, y)) === pcg(idx(x + 1, y))) same++;
      }
    }
    return same / n;
  };
  for (const age of ages) {
    it(`neighbouring pixels get different hashes at ${age} s`, () => {
      expect(sample((x, y) => grainIndex(x, y, grainFrame(age)))).toBe(0);
      // vertical neighbours too
      for (let x = 0; x < 50; x++) expect(pcg(grainIndex(x, 4093, grainFrame(age)))).not.toBe(pcg(grainIndex(x, 4094, grainFrame(age))));
    });
  }
  it('the old float32 formula collapsed neighbours (so this test would have failed on it)', () => {
    expect(sample((x, y) => oldIndex(x, y, 600))).toBeGreaterThan(0.3);
    expect(sample((x, y) => oldIndex(x, y, 86400))).toBeGreaterThan(0.9);
  });
  it('frame counter stays an exact integer and wraps', () => {
    expect(grainFrame(0)).toBe(0);
    expect(grainFrame(1)).toBe(24);
    expect(grainFrame(86400 * 365)).toBeLessThan(1 << 20);
    expect(Number.isInteger(grainFrame(123456.789))).toBe(true);
  });
  it('is unchanged in the first seconds: same index as the approved formula', () => {
    for (const t of [3, 9.5, 120]) expect(grainIndex(640, 400, grainFrame(t))).toBe(640 + 400 * 4099 + Math.floor(t * 24) * 7919);
  });
  it('periodic phases are exact for any age and continuous with the plain sine', () => {
    for (const t of [0.5, 100, 3600.25, 86400 * 3]) {
      expect(Math.sin(phaseOf(t, 0.35) + 1.7)).toBeCloseTo(Math.sin(t * 0.35 + 1.7), 6);
      expect(phaseOf(t, 1.1)).toBeGreaterThanOrEqual(0);
      expect(phaseOf(t, 1.1)).toBeLessThan(Math.PI * 2);
    }
  });
});
