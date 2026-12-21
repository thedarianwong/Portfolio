import { describe, expect, it } from 'vitest';
import { frameSlots, groupOf, jerseySlots, lockerSlots, tapeSlots } from '../../src/scene/layout';
import { FIXTURE_EXHIBITS } from './fixtures';

describe('layout', () => {
  it('one jersey per education exhibit', () => {
    const s = jerseySlots(FIXTURE_EXHIBITS);
    expect(s.map((x) => x.id)).toEqual(['e-1', 'e-2', 'e-3']);
  });
  it('one locker per work exhibit, split by wall', () => {
    const s = lockerSlots(FIXTURE_EXHIBITS);
    expect(s.work.map((x) => x.id)).toEqual(['w-1', 'w-2', 'w-3']);
    expect(s.captain.map((x) => x.id)).toEqual(['c-1', 'c-2']);
    expect(s.work[0]!.x).toBeLessThan(0);
    expect(s.captain[0]!.x).toBeGreaterThan(0);
    for (const l of [...s.work, ...s.captain]) {
      expect(l.z).toBeLessThanOrEqual(2);
      expect(l.z).toBeGreaterThanOrEqual(-6);
    }
  });
  it('keeps many lockers inside z 2 to -6', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...FIXTURE_EXHIBITS.find((x) => x.id === 'w-1')!, id: `m${i}` }));
    for (const l of lockerSlots(many).work) expect(l.z).toBeGreaterThanOrEqual(-6);
  });
  it('lockers without a wall go on the work wall', () => {
    const e = { ...FIXTURE_EXHIBITS.find((x) => x.id === 'w-1')!, wall: undefined };
    expect(lockerSlots([e]).work).toHaveLength(1);
  });
  it('one tape per research exhibit, wrapping into rows', () => {
    const s = tapeSlots(FIXTURE_EXHIBITS);
    expect(s).toHaveLength(4);
    const many = Array.from({ length: 6 }, (_, i) => ({ ...FIXTURE_EXHIBITS.find((x) => x.room === 'research')!, id: `t${i}` }));
    const ys = new Set(tapeSlots(many).map((x) => x.y));
    expect(ys.size).toBe(2);
  });
  it('slots never overlap', () => {
    for (const s of [jerseySlots(FIXTURE_EXHIBITS), tapeSlots(FIXTURE_EXHIBITS)]) {
      const keys = s.map((x) => `${x.x},${x.y},${x.z}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('always three frames, one per category', () =>
    expect(frameSlots().map((f) => f.category)).toEqual(['real-consumers', 'data', 'software']));
  it('empty exhibits give empty slots', () => {
    expect(jerseySlots([])).toEqual([]);
    expect(tapeSlots([])).toEqual([]);
    expect(lockerSlots([])).toEqual({ work: [], captain: [] });
  });
  it('education and personal share the court group', () => {
    expect(groupOf('education')).toBe('court');
    expect(groupOf('personal')).toBe('court');
    expect(groupOf('press')).toBe('press');
  });
});
