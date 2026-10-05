import { describe, expect, it } from 'vitest';
import {
  BEATS,
  absoluteTime,
  beatIndexAt,
  beatLocalTime,
  createHeroState,
  scrollPxFor,
} from './beats';
import {
  LAND_A,
  LAND_B,
  SCROLL_VH,
  SHOT_COUNT,
  SHOT_SECONDS,
  TOTAL_SECONDS,
} from './constants';
import { BEAT_FIELDS, FIELDS } from './theme';

describe('BEATS', () => {
  it('has exactly six beats', () => {
    expect(BEATS).toHaveLength(SHOT_COUNT);
  });

  it('starts each beat on the 4-second grid, in order', () => {
    BEATS.forEach((beat, i) => {
      expect(beat.index).toBe(i);
      expect(beat.start).toBe(i * SHOT_SECONDS);
    });
  });

  it('covers the full 24 seconds', () => {
    const last = BEATS[BEATS.length - 1];
    expect(last.start + SHOT_SECONDS).toBe(TOTAL_SECONDS);
  });

  it('gives every beat a unique id', () => {
    expect(new Set(BEATS.map((b) => b.id)).size).toBe(SHOT_COUNT);
  });

  it('follows product-launch order: hook, problem, product, specs, proof, close', () => {
    expect(BEATS.map((b) => b.id)).toEqual([
      'hook',
      'problem',
      'product',
      'specs',
      'proof',
      'close',
    ]);
  });

  it('resolves every beat to a real field colour', () => {
    BEATS.forEach((beat, i) => {
      expect(FIELDS[beat.field]).toBeDefined();
      expect(beat.field).toBe(BEAT_FIELDS[i]);
    });
  });

  it('has an emphasis phrase that actually occurs in caption B', () => {
    for (const beat of BEATS) {
      expect(beat.caption.b.toLowerCase()).toContain(beat.caption.emphasis.toLowerCase());
    }
  });

  it('gives every beat non-empty copy and a title', () => {
    for (const beat of BEATS) {
      expect(beat.title.trim().length).toBeGreaterThan(0);
      expect(beat.caption.a.trim().length).toBeGreaterThan(0);
      expect(beat.caption.b.trim().length).toBeGreaterThan(0);
    }
  });

  it('alternates caption placement so no two consecutive beats sit on the same side', () => {
    for (let i = 1; i < BEATS.length; i++) {
      expect(BEATS[i].align).not.toBe(BEATS[i - 1].align);
    }
  });

  it('keeps captions short enough to read at poster scale', () => {
    // Long lines force small type, which is what makes an ad read as a
    // dashboard. Hard cap rather than a judgement call.
    for (const beat of BEATS) {
      expect(beat.caption.a.length).toBeLessThanOrEqual(64);
      expect(beat.caption.b.length).toBeLessThanOrEqual(64);
    }
  });

  it('names a formation for every beat', () => {
    for (const beat of BEATS) {
      expect(beat.formation.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('beatIndexAt', () => {
  it('maps the start of each beat to that beat', () => {
    for (let i = 0; i < SHOT_COUNT; i++) {
      expect(beatIndexAt(i * SHOT_SECONDS)).toBe(i);
    }
  });

  it('maps a time just before a boundary to the earlier beat', () => {
    expect(beatIndexAt(SHOT_SECONDS - 0.001)).toBe(0);
    expect(beatIndexAt(2 * SHOT_SECONDS - 0.001)).toBe(1);
  });

  it('clamps out-of-range times into 0..5', () => {
    expect(beatIndexAt(-5)).toBe(0);
    expect(beatIndexAt(TOTAL_SECONDS)).toBe(SHOT_COUNT - 1);
    expect(beatIndexAt(999)).toBe(SHOT_COUNT - 1);
  });
});

describe('beatLocalTime', () => {
  it('is zero at each beat start', () => {
    for (let i = 0; i < SHOT_COUNT; i++) {
      expect(beatLocalTime(i * SHOT_SECONDS)).toBeCloseTo(0, 6);
    }
  });

  it('resolves the landing beats inside the right beat', () => {
    expect(beatLocalTime(3 * SHOT_SECONDS + LAND_A)).toBeCloseTo(LAND_A, 6);
    expect(beatIndexAt(3 * SHOT_SECONDS + LAND_A)).toBe(3);
    expect(beatLocalTime(5 * SHOT_SECONDS + LAND_B)).toBeCloseTo(LAND_B, 6);
  });

  it('stays within [0, SHOT_SECONDS)', () => {
    for (let t = 0; t < TOTAL_SECONDS; t += 0.137) {
      const local = beatLocalTime(t);
      expect(local).toBeGreaterThanOrEqual(0);
      expect(local).toBeLessThan(SHOT_SECONDS);
    }
  });
});

describe('absoluteTime', () => {
  it('round-trips with beatIndexAt and beatLocalTime', () => {
    const t = absoluteTime(4, LAND_B);
    expect(beatIndexAt(t)).toBe(4);
    expect(beatLocalTime(t)).toBeCloseTo(LAND_B, 6);
  });
});

describe('scrollPxFor', () => {
  const H = 900;

  it('maps t=0 to the top of the scroll range', () => {
    expect(scrollPxFor(0, H)).toBe(0);
  });

  it('maps the end of the timeline to the full scroll distance', () => {
    const expected = ((SCROLL_VH - 100) / 100) * H;
    expect(scrollPxFor(TOTAL_SECONDS, H)).toBeCloseTo(expected, 6);
  });

  it('is monotonically increasing', () => {
    let prev = -1;
    for (let t = 0; t <= TOTAL_SECONDS; t += 0.5) {
      const px = scrollPxFor(t, H);
      expect(px).toBeGreaterThan(prev);
      prev = px;
    }
  });
});

describe('createHeroState', () => {
  it('starts on beat 0 with full weight on formation 0', () => {
    const state = createHeroState();
    expect(state.t).toBe(0);
    expect(state.shot).toBe(0);
    expect(state.w).toHaveLength(SHOT_COUNT);
    expect(state.w[0]).toBe(1);
    expect(Array.from(state.w.slice(1))).toEqual([0, 0, 0, 0, 0]);
  });

  it('returns an independent state each call', () => {
    const a = createHeroState();
    const b = createHeroState();
    a.w[3] = 0.5;
    expect(b.w[3]).toBe(0);
  });
});
