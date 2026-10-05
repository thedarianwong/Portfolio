import { describe, expect, it } from 'vitest';
import {
  BEAT_FIELDS,
  FIELDS,
  THEME_KEY,
  fieldHex,
  inkHex,
  onFieldHex,
  paperHex,
  resolveTheme,
} from './theme';
import { SHOT_COUNT } from './constants';

const HEX = /^#[0-9a-f]{6}$/i;

describe('FIELDS', () => {
  it('gives every field a hex value in both themes', () => {
    for (const [id, field] of Object.entries(FIELDS)) {
      expect(field.id).toBe(id);
      expect(field.light).toMatch(HEX);
      expect(field.dark).toMatch(HEX);
      expect(field.cssVar).toMatch(/^var\(--ad-[a-z]+\)$/);
    }
  });
});

describe('BEAT_FIELDS', () => {
  it('assigns one field to every beat', () => {
    expect(BEAT_FIELDS).toHaveLength(SHOT_COUNT);
    for (const id of BEAT_FIELDS) {
      expect(FIELDS[id]).toBeDefined();
    }
  });

  it('bookends the film on paper so the loud colour lives in the middle', () => {
    expect(BEAT_FIELDS[0]).toBe('paper');
    expect(BEAT_FIELDS[BEAT_FIELDS.length - 1]).toBe('paper');
  });

  it('never repeats a field on consecutive beats, so every cut is visible', () => {
    for (let i = 1; i < BEAT_FIELDS.length; i++) {
      expect(BEAT_FIELDS[i]).not.toBe(BEAT_FIELDS[i - 1]);
    }
  });
});

describe('fieldHex', () => {
  it('returns the theme-appropriate value', () => {
    expect(fieldHex('red', 'light')).toBe(FIELDS.red.light);
    expect(fieldHex('red', 'dark')).toBe(FIELDS.red.dark);
  });

  it('falls back to paper for an unknown field rather than throwing', () => {
    expect(fieldHex('nonexistent', 'light')).toBe(FIELDS.paper.light);
  });
});

describe('paper / ink / onField', () => {
  it('inverts paper and ink between themes', () => {
    expect(paperHex('light')).toBe(inkHex('dark'));
    expect(paperHex('dark')).toBe(inkHex('light'));
  });

  it('keeps type on a saturated field light in both themes', () => {
    // Text over red/blue/amber/green is always paper-coloured, never ink,
    // or it disappears in light mode.
    expect(onFieldHex()).toMatch(HEX);
    expect(onFieldHex()).toBe(FIELDS.paper.light);
  });
});

describe('resolveTheme', () => {
  it('honours a stored choice over the system preference', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('falls back to the system preference when nothing is stored', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });

  it('ignores a corrupt stored value', () => {
    expect(resolveTheme('banana', true)).toBe('dark');
    expect(resolveTheme('', false)).toBe('light');
  });

  it('exposes a stable storage key', () => {
    expect(THEME_KEY).toBe('dw-hero-theme');
  });
});
