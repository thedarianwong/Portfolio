import { describe, expect, it } from 'vitest';
import {
  FIELDS,
  THEME_KEY,
  fieldHex,
  inkHex,
  onFieldHex,
  paperHex,
  resolveTheme,
} from './theme';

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
