import { describe, expect, it } from 'vitest';
import {
  beatTimes,
  isPlaceholderBullet,
  isPlaceholderCompany,
  skillBars,
  workHistory,
} from './content';
import { LAND_A, LAND_B } from './constants';

describe('isPlaceholderCompany', () => {
  it('matches the known placeholder pattern, case-insensitively', () => {
    expect(isPlaceholderCompany('Company Name 5')).toBe(true);
    expect(isPlaceholderCompany('company name 12')).toBe(true);
  });

  it('does not match real employers', () => {
    for (const real of ['TransLink', 'WorkSafeBC', 'Vancity', 'BCI']) {
      expect(isPlaceholderCompany(real)).toBe(false);
    }
  });
});

describe('isPlaceholderBullet', () => {
  it('matches filler bullet text', () => {
    expect(isPlaceholderBullet('Details to be refined.')).toBe(true);
    expect(isPlaceholderBullet('Placeholder bullet for internship five')).toBe(true);
  });

  it('keeps real bullets', () => {
    expect(
      isPlaceholderBullet('Tested and validated data pipelines and reporting systems.'),
    ).toBe(false);
  });
});

describe('workHistory', () => {
  it('drops placeholder employers', () => {
    for (const w of workHistory()) {
      expect(isPlaceholderCompany(w.company)).toBe(false);
    }
  });

  it('returns only work entries, never leadership', () => {
    for (const w of workHistory()) {
      expect(w.id.startsWith('work-')).toBe(true);
    }
  });

  it('is ordered oldest-first by start date', () => {
    const keys = workHistory().map((w) => w.sortKey);
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });

  it('shortens parenthesised legal names for on-screen use', () => {
    const bci = workHistory().find((w) => w.company.startsWith('BCI'));
    expect(bci).toBeDefined();
    expect(bci!.short).toBe('BCI');
    expect(bci!.short.length).toBeLessThan(bci!.company.length);
  });

  it('keeps every short name short enough to render on a mobile node', () => {
    for (const w of workHistory()) {
      expect(w.short.length).toBeLessThanOrEqual(14);
    }
  });

  it('flags a role with no concrete end date as ongoing', () => {
    const ongoing = workHistory().filter((w) => w.ongoing);
    expect(ongoing.length).toBeGreaterThanOrEqual(1);
    for (const w of ongoing) {
      expect(/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(w.endDate)).toBe(
        false,
      );
    }
  });

  it('treats concrete end dates as finished', () => {
    const translink = workHistory().find((w) => w.short === 'TransLink');
    expect(translink).toBeDefined();
    expect(translink!.ongoing).toBe(false);
  });

  it('returns an array without assuming a minimum length', () => {
    // Shot 5 reads .length, so this must never throw on sparse data.
    expect(Array.isArray(workHistory())).toBe(true);
  });
});

describe('skillBars', () => {
  it('returns one bar per skill category', () => {
    expect(skillBars().length).toBeGreaterThanOrEqual(1);
  });

  it('counts real items rather than hardcoded numbers', () => {
    const byCategory = Object.fromEntries(skillBars().map((b) => [b.category, b.count]));
    expect(byCategory['Languages']).toBe(6);
    expect(byCategory['Data & ML']).toBe(10);
    expect(byCategory['Backend']).toBe(3);
  });

  it('normalises ratio against the largest category', () => {
    const bars = skillBars();
    const max = Math.max(...bars.map((b) => b.count));
    for (const b of bars) {
      expect(b.ratio).toBeCloseTo(b.count / max, 6);
      expect(b.ratio).toBeGreaterThan(0);
      expect(b.ratio).toBeLessThanOrEqual(1);
    }
    expect(bars.some((b) => b.ratio === 1)).toBe(true);
  });
});

describe('beatTimes', () => {
  it('spreads n beats evenly from LAND_A to LAND_B', () => {
    const t = beatTimes(5);
    expect(t).toHaveLength(5);
    expect(t[0]).toBeCloseTo(LAND_A, 6);
    expect(t[4]).toBeCloseTo(LAND_B, 6);
  });

  it('keeps every beat inside the landing window for any count', () => {
    for (let n = 1; n <= 12; n++) {
      for (const t of beatTimes(n)) {
        expect(t).toBeGreaterThanOrEqual(LAND_A);
        expect(t).toBeLessThanOrEqual(LAND_B);
      }
    }
  });

  it('is strictly increasing', () => {
    const t = beatTimes(7);
    for (let i = 1; i < t.length; i++) {
      expect(t[i]).toBeGreaterThan(t[i - 1]);
    }
  });

  it('puts a single beat on LAND_B', () => {
    expect(beatTimes(1)).toEqual([LAND_B]);
  });

  it('returns nothing for a count of zero or less', () => {
    expect(beatTimes(0)).toEqual([]);
    expect(beatTimes(-3)).toEqual([]);
  });
});
