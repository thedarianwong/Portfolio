import { describe, expect, it } from 'vitest';
import { isTap, pickTargetOf } from '../../src/scene/picking';

describe('pickTargetOf', () => {
  it('maps each kind', () => {
    expect(pickTargetOf({ pick: { kind: 'room', room: 'press' } })).toEqual({ kind: 'room', room: 'press' });
    expect(pickTargetOf({ pick: { kind: 'category', category: 'data' } })).toEqual({ kind: 'category', category: 'data' });
    expect(pickTargetOf({ pick: { kind: 'exhibit', id: 'x' } })).toEqual({ kind: 'exhibit', id: 'x' });
    expect(pickTargetOf({ pick: { kind: 'jersey', id: 'j' } })).toEqual({ kind: 'jersey', id: 'j' });
    expect(pickTargetOf({ pick: { kind: 'spot', id: 's' } })).toEqual({ kind: 'spot', id: 's' });
  });
  it('returns null for missing or malformed data', () => {
    for (const bad of [undefined, null, {}, { pick: null }, { pick: { kind: 'room', room: 'nope' } }, { pick: { kind: 'exhibit', id: '' } }, { pick: { kind: 'category', category: 'x' } }, { pick: { kind: 'wat' } }]) {
      expect(pickTargetOf(bad)).toBeNull();
    }
  });
  it('returns a copy', () => {
    const src = { pick: { kind: 'exhibit', id: 'a', extra: 1 } };
    expect(pickTargetOf(src)).toEqual({ kind: 'exhibit', id: 'a' });
  });
});

describe('isTap', () => {
  const down = { x: 100, y: 100, t: 0 };
  it('accepts a short still press', () => expect(isTap(down, { x: 103, y: 104, t: 200 })).toBe(true));
  it('ignores drags past 8 px', () => expect(isTap(down, { x: 120, y: 100, t: 100 })).toBe(false));
  it('ignores long presses', () => expect(isTap(down, { x: 100, y: 100, t: 401 })).toBe(false));
  it('accepts the exact limits', () => expect(isTap(down, { x: 108, y: 100, t: 400 })).toBe(true));
});
