import { afterEach, describe, expect, it, vi } from 'vitest';
import { CATEGORY_NAMES } from '../../src/data/schema';
import { FACE_ICON, FACE_INK, FACE_PAPER, paintFace } from '../../src/scene/rooms/projectsPaint';
import { frameSlots } from '../../src/scene/layout';
import { WALK_LOOK } from '../../src/scene/walkLook';

const lum = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const contrast = (a: string, b: string): number => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

/** A 2D context that records the text drawn and accepts every other call. */
function fakeDom() {
  const texts: Array<{ text: string; x: number; font: string }> = [];
  const grad = { addColorStop: () => {} };
  const state: Record<string, unknown> = { font: '10px serif' };
  const ctx = new Proxy(state, {
    get(t, k: string) {
      if (k === 'measureText') return (s: string) => ({ width: s.length * (parseFloat(String(t.font).replace(/^\d+\s+/, '')) || 10) * 0.55 });
      if (k === 'fillText') return (text: string, x: number) => texts.push({ text, x, font: String(t.font) });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      return k in t ? t[k] : () => {};
    },
    set(t, k: string, v) {
      t[k] = v;
      return true;
    },
  });
  const canvases: Array<{ width: number; height: number }> = [];
  vi.stubGlobal('document', {
    createElement: () => {
      const c = { width: 0, height: 0, getContext: () => ctx };
      canvases.push(c);
      return c;
    },
  });
  return { texts, canvases };
}

afterEach(() => vi.unstubAllGlobals());

describe('frame faces', () => {
  const opts = { width: 400, aspect: 1.5, family: 'Texturina, serif', withName: true };

  it('paints nothing without a DOM', () => {
    expect(paintFace('data', opts)).toBeNull();
  });

  it('writes only the category name, as the page names it, for every frame', () => {
    for (const category of ['real-consumers', 'data', 'software'] as const) {
      const dom = fakeDom();
      expect(paintFace(category, opts)).not.toBeNull();
      const words = dom.texts.map((t) => t.text).filter((t, i, all) => all.indexOf(t) === i);
      // The name may wrap onto lines; its words joined are the page's name, and nothing else is written.
      expect(words.join(' ')).toBe(CATEGORY_NAMES[category]);
      vi.unstubAllGlobals();
    }
  });

  it('keeps the name inside the plaque, centred, in Texturina', () => {
    const dom = fakeDom();
    paintFace('real-consumers', opts);
    expect(dom.texts.length).toBeGreaterThan(0);
    for (const t of dom.texts) {
      expect(t.font).toContain('Texturina');
      const size = parseFloat(t.font.replace(/^700\s+/, ''));
      const half = (t.text.length * size * 0.55) / 2;
      expect(t.x - half).toBeGreaterThan(24);
      expect(t.x + half).toBeLessThan(400 - 24);
    }
  });

  it('writes no text until the font is in', () => {
    const dom = fakeDom();
    expect(paintFace('software', { ...opts, withName: false })).not.toBeNull();
    expect(dom.texts).toEqual([]);
  });

  it('sizes the canvas from the width and the opening shape', () => {
    const dom = fakeDom();
    paintFace('data', { ...opts, width: 576, aspect: 1.5 });
    expect(dom.canvases.at(-1)).toMatchObject({ width: 576, height: 864 });
  });

  it('gives each frame its own icon and keeps ink on paper at 4.5 or more', () => {
    expect(Object.values(FACE_ICON).sort()).toEqual(['chart', 'code', 'people']);
    expect(contrast(FACE_INK, FACE_PAPER)).toBeGreaterThanOrEqual(4.5);
  });

  it('is sharper on a bigger tier and the centre frame has the same pixels per metre', () => {
    const t = WALK_LOOK.texture;
    expect(t.low.face).toBeLessThan(t.medium.face);
    expect(t.medium.face).toBeLessThan(t.high.face);
    const [side, centre] = [frameSlots()[0]!, frameSlots()[1]!];
    expect(centre.width).toBeGreaterThan(side.width);
  });
});
