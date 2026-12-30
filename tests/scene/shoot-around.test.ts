// Shoot Around's scene half: the signs come from the data, the icons from their ids, and everything rests at 0.
import { describe, expect, it } from 'vitest';
import { SIGNS } from '../../src/paths/roomSets';
import { fitName, interestsOf } from '../../src/scene/shootAround';
import { hasIcon, iconMove } from '../../src/scene/shootIcons';
import { isShootLevel, SHOOT_LEVELS } from '../../src/scene/shootLevels';

const ex = (id: string, room = 'personal'): { id: string; title: string; room: string } => ({ id, title: id, room });

describe('interests', () => {
  it('are the personal exhibits in order, at most as many as the arc takes', () => {
    const list = [ex('a'), ex('x', 'work'), ...Array.from({ length: 9 }, (_, i) => ex(`i${i}`))];
    const got = interestsOf(list).map((e) => e.id);
    expect(got).toHaveLength(SIGNS.most);
    expect(got.slice(0, 3)).toEqual(['a', 'i0', 'i1']);
  });
});

describe('icons', () => {
  it('the seven interests have a drawing, and an unknown id does not (it gets the plain outline)', () => {
    for (const id of ['basketball', 'badminton', 'volleyball', 'photography-videography', 'building-projects', 'stock-market', 'shows-and-anime']) expect(hasIcon(id), id).toBe(true);
    expect(hasIcon('interest-1')).toBe(false);
  });
  it('each move starts and ends at rest, and an unknown id never moves', () => {
    for (const id of ['basketball', 'badminton', 'volleyball', 'photography-videography', 'building-projects', 'stock-market', 'shows-and-anime', 'nope']) {
      expect(iconMove(id, 0)).toEqual({ rot: 0, dy: 0, sx: 1, blink: 1, mask: 1 });
      expect(iconMove(id, 1)).toEqual({ rot: 0, dy: 0, sx: 1, blink: 1, mask: 1 });
    }
    expect(iconMove('nope', 0.5)).toEqual({ rot: 0, dy: 0, sx: 1, blink: 1, mask: 1 });
    expect(iconMove('stock-market', 0.3).mask).toBeLessThan(1);
    expect(iconMove('basketball', 0.3).rot).not.toBe(0);
  });
});

describe('names', () => {
  const measure = (t: string, px: number): number => t.length * px * 0.55;
  it('stay on one line when they fit, split in two when they do not, and shrink last', () => {
    expect(fitName(measure, 'Stock Market', 200, 30, 12).lines).toHaveLength(1);
    const long = fitName(measure, 'Photography & Videography', 200, 30, 12);
    expect(long.lines).toHaveLength(2);
    expect(Math.max(...long.lines.map((l) => measure(l, long.px)))).toBeLessThanOrEqual(200);
  });
});

describe('levels', () => {
  it('are the three of the contract', () => {
    expect([...SHOOT_LEVELS]).toEqual(['shoot:key', 'shoot:play', 'shoot:flight']);
    expect(isShootLevel('shoot:key')).toBe(true);
    expect(isShootLevel('room:key')).toBe(false);
  });
});
