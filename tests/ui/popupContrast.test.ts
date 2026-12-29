import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The pop-up is only slightly see-through (the mockup's values), so the text must reach WCAG AA (4.5:1) over the
// brightest room there could be. Worst case here is a pure white canvas under the panel: the panel's two gradient stops
// (86 % and 90 % of the room's dark colours) are composited over white, and every text colour of the room is read back
// from src/ui/popup.css, so changing a colour or an opacity there without re-checking it here fails the test.
const css = readFileSync(new URL('../../src/ui/popup.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const ROOMS = ['projects', 'work', 'research', 'education', 'personal', 'press'] as const;

function block(room: string): string {
  const head = room === 'personal' ? ":root,\nbody[data-room='court'],\nbody[data-room='personal']" : `body[data-room='${room}']`;
  const start = css.indexOf(head);
  if (start < 0) throw new Error(`no token block for ${room}`);
  return css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
}
function hex(room: string, name: string): string {
  const m = new RegExp(`--pop-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(block(room));
  if (m === null) throw new Error(`--pop-${name} not found for ${room}`);
  return m[1]!.toLowerCase();
}
function triple(room: string, name: string): [number, number, number] {
  const m = new RegExp(`--pop-${name}:\\s*(\\d+) (\\d+) (\\d+)`).exec(block(room));
  if (m === null) throw new Error(`--pop-${name} not found for ${room}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}
const rgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lin = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]: number[]) => 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** `over` at `alpha`, on `under`. */
const over = (c: number[], alpha: number, under: number[]) => c.map((v, i) => v * alpha + under[i]! * (1 - alpha));
const WHITE = [255, 255, 255];

describe('pop-up text contrast over the brightest room', () => {
  for (const room of ROOMS) {
    describe(room, () => {
      const deep = over(triple(room, 'deep'), 0.86, WHITE);
      const deeper = over(triple(room, 'deeper'), 0.9, WHITE);
      const button = over(triple(room, 'deeper'), 0.92, WHITE);
      const text = rgb(hex(room, 'text'));
      const soft = rgb(hex(room, 'soft'));
      const hot = rgb(hex(room, 'hot'));
      const hover = rgb(hex(room, 'btn'));
      const pairs: Array<[string, number[], number[]]> = [
        ['text on the top of the panel', text, deep],
        ['text on the bottom of the panel', text, deeper],
        ['soft text (labels) on the top of the panel', soft, deep],
        ['soft text (labels) on the bottom of the panel', soft, deeper],
        ['the title colour on the top of the panel', hot, deep],
        ['the title colour on the bottom of the panel', hot, deeper],
        ['text on a link button', text, button],
        ['text on a hovered link button', text, hover],
        ['the title colour on a hovered row', hot, hover],
        ['soft text on a hovered row', soft, hover],
      ];
      it.each(pairs)('%s is at least 4.5:1', (_name, fg, bg) => {
        expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
      });
      it('the frame line is at least 3:1 against the panel (it draws the edge)', () => {
        expect(ratio(rgb(hex(room, 'line')), deep)).toBeGreaterThanOrEqual(3);
      });
      it('uses no green', () => {
        for (const h of [hex(room, 'line'), hex(room, 'hot'), hex(room, 'text'), hex(room, 'soft'), hex(room, 'btn')]) {
          const [r, g, b] = rgb(h);
          expect(g! > r! && g! > b!, `${h} is green`).toBe(false);
        }
        const [r, g, b] = triple(room, 'glow');
        expect(g > r && g > b).toBe(false);
      });
    });
  }

  it('chips keep their ADR-002 colours inside the pop-up (no chip rule in popup.css)', () => {
    expect(css).not.toMatch(/\.chip/);
  });
});
