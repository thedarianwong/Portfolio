import { describe, expect, it } from 'vitest';
import {
  SHOTS,
  absoluteTime,
  createHeroState,
  scrollPxFor,
  shotIndexAt,
  shotLocalTime,
} from './shots';
import {
  LAND_A,
  LAND_B,
  SCROLL_VH,
  SHOT_COUNT,
  SHOT_SECONDS,
  TOTAL_SECONDS,
} from './constants';

describe('SHOTS', () => {
  it('has exactly six shots', () => {
    expect(SHOTS).toHaveLength(SHOT_COUNT);
  });

  it('starts each shot on the 4-second grid, in order', () => {
    SHOTS.forEach((shot, i) => {
      expect(shot.index).toBe(i);
      expect(shot.start).toBe(i * SHOT_SECONDS);
    });
  });

  it('covers the full 24 seconds', () => {
    const last = SHOTS[SHOTS.length - 1];
    expect(last.start + SHOT_SECONDS).toBe(TOTAL_SECONDS);
  });

  it('gives every shot a unique id and a unique chapter', () => {
    expect(new Set(SHOTS.map((s) => s.id)).size).toBe(SHOT_COUNT);
    expect(new Set(SHOTS.map((s) => s.chapterId)).size).toBe(SHOT_COUNT);
  });

  it('has an emphasis phrase that actually occurs in lineB', () => {
    for (const shot of SHOTS) {
      expect(shot.lineB.toLowerCase()).toContain(shot.emphasis.toLowerCase());
    }
  });

  it('gives every shot non-empty copy and a title', () => {
    for (const shot of SHOTS) {
      expect(shot.title.trim().length).toBeGreaterThan(0);
      expect(shot.lineA.trim().length).toBeGreaterThan(0);
      expect(shot.lineB.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('shotIndexAt', () => {
  it('maps the start of each shot to that shot', () => {
    for (let i = 0; i < SHOT_COUNT; i++) {
      expect(shotIndexAt(i * SHOT_SECONDS)).toBe(i);
    }
  });

  it('maps a time just before a boundary to the earlier shot', () => {
    expect(shotIndexAt(SHOT_SECONDS - 0.001)).toBe(0);
    expect(shotIndexAt(2 * SHOT_SECONDS - 0.001)).toBe(1);
  });

  it('clamps out-of-range times into 0..5', () => {
    expect(shotIndexAt(-5)).toBe(0);
    expect(shotIndexAt(TOTAL_SECONDS)).toBe(SHOT_COUNT - 1);
    expect(shotIndexAt(999)).toBe(SHOT_COUNT - 1);
  });
});

describe('shotLocalTime', () => {
  it('is zero at each shot start', () => {
    for (let i = 0; i < SHOT_COUNT; i++) {
      expect(shotLocalTime(i * SHOT_SECONDS)).toBeCloseTo(0, 6);
    }
  });

  it('resolves the landing beats inside the right shot', () => {
    expect(shotLocalTime(3 * SHOT_SECONDS + LAND_A)).toBeCloseTo(LAND_A, 6);
    expect(shotIndexAt(3 * SHOT_SECONDS + LAND_A)).toBe(3);
    expect(shotLocalTime(5 * SHOT_SECONDS + LAND_B)).toBeCloseTo(LAND_B, 6);
  });

  it('stays within [0, SHOT_SECONDS)', () => {
    for (let t = 0; t < TOTAL_SECONDS; t += 0.137) {
      const local = shotLocalTime(t);
      expect(local).toBeGreaterThanOrEqual(0);
      expect(local).toBeLessThan(SHOT_SECONDS);
    }
  });
});

describe('absoluteTime', () => {
  it('round-trips with shotIndexAt and shotLocalTime', () => {
    const t = absoluteTime(4, LAND_B);
    expect(shotIndexAt(t)).toBe(4);
    expect(shotLocalTime(t)).toBeCloseTo(LAND_B, 6);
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
  it('starts on shot 0 with full weight on formation 0', () => {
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
