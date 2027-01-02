// The Press Conference's painted surfaces: one tile per surface, smaller on lower tiers, repeatable, and the same every time.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { paintCarpet, paintPlaster, paintWood, shade, TILE_PX } from '../../src/scene/rooms/pressSurface';

function fakeDom(): { log: string[] } {
  const log: string[] = [];
  const ctx = new Proxy(
    {},
    {
      get: (_t, k) => {
        if (k === 'createRadialGradient') return () => ({ addColorStop: (o: number, c: string) => log.push(`stop ${o} ${c}`) });
        return (...a: unknown[]) => log.push(`${String(k)} ${a.map((v) => (typeof v === 'number' ? v.toFixed(3) : String(v))).join(',')}`);
      },
      set: (_t, k, v) => {
        log.push(`${String(k)}=${String(v)}`);
        return true;
      },
    },
  );
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
  return { log };
}

afterEach(() => vi.unstubAllGlobals());

describe('press surfaces', () => {
  it('without a DOM every painter gives null, so the room keeps its plain colours', () => {
    expect(paintWood('high', 0xa87850)).toBeNull();
    expect(paintCarpet('high', 0x3a5f80)).toBeNull();
    expect(paintPlaster('high', 0x557da0)).toBeNull();
  });
  it('the tile is smaller on lower tiers and square', () => {
    expect(TILE_PX.low).toBeLessThan(TILE_PX.medium);
    expect(TILE_PX.medium).toBeLessThan(TILE_PX.high);
    fakeDom();
    for (const tier of ['high', 'medium', 'low'] as const) {
      for (const paint of [paintWood, paintCarpet, paintPlaster]) {
        const c = paint(tier, 0x808080)!;
        expect(c.width).toBe(TILE_PX[tier]);
        expect(c.height).toBe(TILE_PX[tier]);
      }
    }
  });
  it('a painter gives the same drawing every time (no shimmer when a tier changes back), and a seed changes it', () => {
    const a = fakeDom();
    paintWood('medium', 0xa87850, 5, 7);
    const first = [...a.log];
    a.log.length = 0;
    paintWood('medium', 0xa87850, 5, 7);
    expect(a.log).toEqual(first);
    a.log.length = 0;
    paintWood('medium', 0xa87850, 5, 8);
    expect(a.log).not.toEqual(first);
  });
  it('lower tiers draw less detail', () => {
    const a = fakeDom();
    paintCarpet('high', 0x3a5f80);
    const high = a.log.length;
    a.log.length = 0;
    paintCarpet('low', 0x3a5f80);
    expect(a.log.length).toBeLessThan(high);
  });
  it('shade moves toward black or white and leaves a colour alone at 0', () => {
    expect(shade(0x808080, 0)).toBe('rgb(128,128,128)');
    expect(shade(0x808080, -1)).toBe('rgb(0,0,0)');
    expect(shade(0x808080, 1)).toBe('rgb(255,255,255)');
  });
});
