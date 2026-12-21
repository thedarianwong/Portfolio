import { describe, expect, it } from 'vitest';
import { initialMode } from '../../src/state/mode';

const base = { search: '', reducedMotion: false, stored: null };

describe('initialMode (FR-17)', () => {
  it('defaults to motion', () => {
    expect(initialMode(base)).toBe('motion');
  });
  it('starts simple with reduced motion and no stored choice', () => {
    expect(initialMode({ ...base, reducedMotion: true })).toBe('simple');
  });
  it('lets a stored choice override reduced motion', () => {
    expect(initialMode({ ...base, reducedMotion: true, stored: 'motion' })).toBe('motion');
    expect(initialMode({ ...base, stored: 'simple' })).toBe('simple');
  });
  it('lets ?mode= override both', () => {
    expect(initialMode({ search: '?mode=motion', reducedMotion: true, stored: 'simple' })).toBe('motion');
    expect(initialMode({ search: '?mode=simple', reducedMotion: false, stored: 'motion' })).toBe('simple');
  });
  it('ignores junk values', () => {
    expect(initialMode({ search: '?mode=loud', reducedMotion: false, stored: 'quiet' })).toBe('motion');
  });
});
