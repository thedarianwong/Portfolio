import { describe, expect, it } from 'vitest';
import { frameSlots, groupOf, HALL_SIZE, jerseySlots, ROOM_SIZE, tapeSlots } from '../../src/scene/layout';
import { BAY_ANGLE, bayPoint, LOCKER_RING, lockerBays, lockerOverflow, plateExhibit } from '../../src/scene/lockerLayout';
import { FIXTURE_EXHIBITS } from './fixtures';

describe('layout', () => {
  it('one jersey per education exhibit', () => {
    const s = jerseySlots(FIXTURE_EXHIBITS);
    expect(s.map((x) => x.id)).toEqual(['e-1', 'e-2', 'e-3']);
  });
  it('one locker per work exhibit: work on the left, leadership on the right, the first of each side nearest the middle', () => {
    const s = lockerBays(FIXTURE_EXHIBITS);
    expect(s.map((x) => [x.id, x.bay])).toEqual([['w-3', -3], ['w-2', -2], ['w-1', -1], ['c-1', 1], ['c-2', 2]]);
    expect(s.map((x) => x.side)).toEqual(['work', 'work', 'work', 'leadership', 'leadership']);
    for (const l of s) expect(Math.hypot(l.x, l.z)).toBeCloseTo(LOCKER_RING.radius, 6);
  });
  it('bay 0 is straight ahead (-z), negative bays are left, 28 bays of 12.86 degrees, 1.04 m apart at the face', () => {
    expect(bayPoint(0)).toMatchObject({ x: 0, z: -4.6 });
    expect(bayPoint(-1).x).toBeLessThan(0);
    expect(bayPoint(7).x).toBeCloseTo(4.6, 6);
    expect((BAY_ANGLE * 180) / Math.PI).toBeCloseTo(12.857, 3);
    const a = bayPoint(1);
    const b = bayPoint(2);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(LOCKER_RING.bayWidth, 1);
    // The door's flat wall at z = 4.34 meets the ring where bay 12 ends.
    expect(-4.6 * Math.cos((13 - 0.5) * BAY_ANGLE)).toBeCloseTo(4.34, 1);
  });
  it('the plate exhibit takes bay -1: the first work exhibit with status Current, otherwise the first', () => {
    const w = FIXTURE_EXHIBITS.filter((e) => e.id.startsWith('w-'));
    expect(plateExhibit(FIXTURE_EXHIBITS)!.id).toBe('w-1');
    const current = FIXTURE_EXHIBITS.map((e) => (e.id === 'w-3' ? { ...e, status: 'Current' as const } : e));
    expect(plateExhibit(current)!.id).toBe('w-3');
    const bays = lockerBays(current);
    expect(bays.find((b) => b.bay === -1)!.id).toBe('w-3');
    expect(bays.filter((b) => b.plate)).toHaveLength(1);
    expect(bays.filter((b) => b.side === 'work').map((b) => b.id)).toEqual(['w-2', 'w-1', 'w-3']);
    expect(w).toHaveLength(3);
  });
  it('holds up to ten a side and leaves the rest to the page list', () => {
    const many = (wall: 'work' | 'captain', n: number) => Array.from({ length: n }, (_, i) => ({ ...FIXTURE_EXHIBITS.find((x) => x.id === 'w-1')!, id: `${wall}${i}`, wall }));
    const list = [...many('work', 12), ...many('captain', 3)];
    const bays = lockerBays(list);
    expect(bays.filter((b) => b.side === 'work')).toHaveLength(10);
    expect(Math.min(...bays.map((b) => b.bay))).toBe(-10);
    expect(lockerOverflow(list)).toEqual(['work10', 'work11']);
  });
  it('lockers without a wall go on the work side', () => {
    const e = { ...FIXTURE_EXHIBITS.find((x) => x.id === 'w-1')!, wall: undefined };
    expect(lockerBays([e]).map((b) => b.bay)).toEqual([-1]);
  });
  it('one tape per research exhibit on the shelf at z = -4.8: two rows, spines 1.4 x 0.49, a column per two', () => {
    const s = tapeSlots(FIXTURE_EXHIBITS);
    expect(s).toHaveLength(4);
    expect(new Set(s.map((x) => x.y))).toEqual(new Set([0.5, 1.03]));
    expect(new Set(s.map((x) => x.x)).size).toBe(2);
    for (const t of s) expect(t.z).toBe(-4.8);
    const many = Array.from({ length: 5 }, (_, i) => ({ ...FIXTURE_EXHIBITS.find((x) => x.room === 'research')!, id: `t${i}` }));
    expect(new Set(tapeSlots(many).map((x) => x.x)).size).toBe(3);
  });
  it('slots never overlap', () => {
    for (const s of [jerseySlots(FIXTURE_EXHIBITS), tapeSlots(FIXTURE_EXHIBITS), lockerBays(FIXTURE_EXHIBITS)]) {
      const keys = s.map((x) => `${x.x},${x.y},${x.z}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('always three frames, one per category', () =>
    expect(frameSlots().map((f) => f.category)).toEqual(['real-consumers', 'data', 'software']));
  it('puts Data in the centre frame, 3.3 m apart on the hall wall, with the spots 1 left, 2 right, 3 centre', () => {
    const f = frameSlots();
    expect(f.map((x) => x.x)).toEqual([-3.3, 0, 3.3]);
    expect(f.map((x) => [x.width, x.height])).toEqual([[2.4, 3.4], [2.8, 4], [2.4, 3.4]]);
    expect(f.map((x) => x.spot)).toEqual([1, 3, 2]);
    for (const x of f) expect(x.z).toBe(-17.4);
    expect(-17.4 - 0.1).toBeGreaterThan(-HALL_SIZE.depth / 2);
  });
  it('the hall has its own size and ROOM_SIZE stays for the other rooms', () => {
    expect(HALL_SIZE).toEqual({ width: 14, depth: 36, height: 12 });
    expect(ROOM_SIZE).toEqual({ width: 10, depth: 16, height: 4.2 });
  });
  it('empty exhibits give empty slots', () => {
    expect(jerseySlots([])).toEqual([]);
    expect(tapeSlots([])).toEqual([]);
    expect(lockerBays([])).toEqual([]);
  });
  it('education and personal share the court group', () => {
    expect(groupOf('education')).toBe('court');
    expect(groupOf('personal')).toBe('court');
    expect(groupOf('press')).toBe('press');
  });
});
