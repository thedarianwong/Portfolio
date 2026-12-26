import { describe, expect, it } from 'vitest';
import { endGlow, isWalkLight, stripLit, TUNNEL_STRIPS_FULL, uniformWalkLevels, WALK_LIGHTS } from '../../src/scene/walk';
import { pickKey, screenRectOf } from '../../src/scene/screenRect';

describe('walk lights', () => {
  it('lists the eight WalkLights once, and defaults every level to 1', () => {
    expect(new Set(WALK_LIGHTS).size).toBe(8);
    expect(Object.values(uniformWalkLevels())).toEqual(Array(8).fill(1));
    expect(Object.values(uniformWalkLevels(7))).toEqual(Array(8).fill(1));
    expect(Object.values(uniformWalkLevels(Number.NaN))).toEqual(Array(8).fill(0));
  });
  it('tells walk lights from reveal lights', () => {
    expect(isWalkLight('room:spot:3')).toBe(true);
    expect(isWalkLight('tunnel')).toBe(true);
    expect(isWalkLight('crowd')).toBe(false);
  });
});

describe('tunnel strips', () => {
  // The corridor strips end at far 0.975 (z -7.8 of 8).
  const fars = Array.from({ length: 40 }, (_, i) => (i / 39) * 0.975);
  it('are dark everywhere at 0 and exactly lit everywhere at 1', () => {
    for (const f of fars) {
      expect(stripLit(f, 0)).toBe(0);
      expect(stripLit(f, 1)).toBe(1);
    }
  });
  it('light from the mouth inward: a nearer point is never darker than a farther one', () => {
    for (const level of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      for (let i = 1; i < fars.length; i++) expect(stripLit(fars[i - 1]!, level)).toBeGreaterThanOrEqual(stripLit(fars[i]!, level));
    }
  });
  it('grow with the level, and cover the whole corridor at 0.95', () => {
    for (const f of fars) {
      expect(stripLit(f, 0.6)).toBeGreaterThanOrEqual(stripLit(f, 0.3));
      expect(stripLit(f, TUNNEL_STRIPS_FULL)).toBe(1);
    }
    expect(stripLit(0.1, 0.3)).toBeGreaterThan(0);
    expect(stripLit(0.9, 0.3)).toBe(0);
  });
});

describe('tunnel far-end glow', () => {
  it('stays off up to 0.95 and is exactly 1 at 1', () => {
    for (const l of [0, 0.5, 0.9, 0.95]) expect(endGlow(l)).toBe(0);
    expect(endGlow(1)).toBe(1);
    expect(endGlow(0.975)).toBeGreaterThan(0);
    expect(endGlow(0.975)).toBeLessThan(1);
  });
});

describe('screen rect', () => {
  const view = { left: 10, top: 20, width: 200, height: 100 };
  it('maps NDC to CSS px with y flipped, offset by the canvas', () => {
    const r = screenRectOf([{ x: -1, y: 1, behind: false }, { x: 1, y: -1, behind: false }], view);
    expect(r).toEqual({ x: 10, y: 20, width: 200, height: 100 });
    const mid = screenRectOf([{ x: -0.5, y: 0.5, behind: false }, { x: 0, y: 0, behind: false }], view);
    expect(mid).toEqual({ x: 60, y: 45, width: 50, height: 25 });
  });
  it('is null with no points, a point behind the camera, or a box wholly off screen', () => {
    expect(screenRectOf([], view)).toBeNull();
    expect(screenRectOf([{ x: 0, y: 0, behind: true }, { x: 0.1, y: 0.1, behind: false }], view)).toBeNull();
    expect(screenRectOf([{ x: 1.5, y: 0, behind: false }, { x: 2, y: 0.2, behind: false }], view)).toBeNull();
    expect(screenRectOf([{ x: Number.NaN, y: 0, behind: false }], view)).toBeNull();
  });
  it('returns a box that is partly off screen whole', () => {
    const r = screenRectOf([{ x: 0.5, y: 0, behind: false }, { x: 1.5, y: 0.5, behind: false }], view)!;
    expect(r.x + r.width).toBeGreaterThan(view.left + view.width);
  });
  it('keys picks by kind and id', () => {
    expect(pickKey({ kind: 'category', category: 'data' })).toBe('category:data');
    expect(pickKey({ kind: 'room', room: 'press' })).not.toBe(pickKey({ kind: 'category', category: 'data' }));
    expect(pickKey({ kind: 'jersey', id: 'a' })).not.toBe(pickKey({ kind: 'spot', id: 'a' }));
  });
});
