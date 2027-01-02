import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hover, over, ratio, rgb, type Rgb } from './colour';

// The pop-up panel is nearly opaque, so the text must reach WCAG AA (4.5:1) over the brightest room there
// could be. Worst case here is a pure white canvas under the panel: the panel's two gradient stops are composited over white
// and every text colour is read back from src/ui/popup.css, so changing a colour or an opacity there without re-checking
// it here fails the test. Since M6-B all six rooms share one token set; only the thin line takes the room's accent, and a
// hovered button or row takes the room's button fill (buttons.css) darkened the way buttons.css darkens it.
const strip = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, '');
const css = strip(readFileSync(new URL('../../src/ui/popup.css', import.meta.url), 'utf8'));
const buttons = strip(readFileSync(new URL('../../src/ui/buttons.css', import.meta.url), 'utf8'));
const palettes = readFileSync(new URL('../../src/data/palettes.ts', import.meta.url), 'utf8');

const tokens = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
const hex = (name: string): Rgb => {
  const m = new RegExp(`--pop-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens);
  if (m === null) throw new Error(`--pop-${name} not found`);
  return rgb(m[1]!);
};
const triple = (name: string): Rgb => {
  const m = new RegExp(`--pop-${name}:\\s*(\\d+) (\\d+) (\\d+)`).exec(tokens);
  if (m === null) throw new Error(`--pop-${name} not found`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};
const fill = (room: string): Rgb => {
  const at = buttons.indexOf(`[data-room='${room}'] {`);
  return rgb(/--btn:\s*(#[0-9a-f]{6})/i.exec(buttons.slice(at, buttons.indexOf('}', at)))![1]!);
};
const accent = (room: string): Rgb => {
  const at = palettes.indexOf(`${room}:`);
  return rgb(/accent:\s*'(#[0-9a-f]{6})'/i.exec(palettes.slice(at))![1]!);
};
const WHITE: Rgb = [255, 255, 255];
const ROOMS = ['projects', 'work', 'research', 'education', 'personal', 'press'] as const;

// The opacities are read from the panel's own gradient, so changing them in popup.css re-runs this check with the new values.
const grad = /background:\s*linear-gradient\(rgb\(var\(--pop-deep\) \/ ([\d.]+)\),\s*rgb\(var\(--pop-deeper\) \/ ([\d.]+)\)\)/.exec(css);
if (grad === null) throw new Error('the panel gradient was not found in popup.css');
const deep = over(triple('deep'), Number(grad[1]), WHITE);
const deeper = over(triple('deeper'), Number(grad[2]), WHITE);
const text = hex('text');
const soft = hex('soft');
const hot = hex('hot');

describe('pop-up text contrast over the brightest room', () => {
  const pairs: Array<[string, Rgb, Rgb]> = [
    ['text on the top of the panel', text, deep],
    ['text on the bottom of the panel', text, deeper],
    ['soft text (labels) on the top of the panel', soft, deep],
    ['soft text (labels) on the bottom of the panel', soft, deeper],
    ['the title colour on the top of the panel', hot, deep],
    ['the title colour on the bottom of the panel', hot, deeper],
  ];
  it.each(pairs)('%s is at least 4.5:1', (_name, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  for (const room of ROOMS) {
    describe(room, () => {
      const btn = fill(room);
      const row = hover(btn);
      it('text, the title colour and soft text on a hovered row are at least 4.5:1', () => {
        expect(ratio(text, row)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(hot, row)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(soft, row)).toBeGreaterThanOrEqual(4.5);
      });
      it('text on a link button is at least 4.5:1', () => {
        expect(ratio(rgb('#fffaf0'), btn)).toBeGreaterThanOrEqual(4.5);
      });
      it('the accent line is at least 3:1 against the panel (it draws the edge)', () => {
        expect(ratio(accent(room), deep)).toBeGreaterThanOrEqual(3);
      });
      it('uses no green', () => {
        for (const c of [accent(room), hot, text, soft, btn]) expect(c[1] > c[0] && c[1] > c[2], String(c)).toBe(false);
      });
    });
  }

  it('chips keep their ADR-002 colours inside the pop-up (no chip rule in popup.css)', () => {
    expect(css).not.toMatch(/\.chip/);
  });
});
