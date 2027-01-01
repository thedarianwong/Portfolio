import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Every text pair in src/ui/rooms/projects.css must reach WCAG AA (4.5). The hexes below are read back from
// the stylesheet, so changing a colour there without re-checking it here fails the test.
const css = readFileSync(new URL('../../src/ui/rooms/projects.css', import.meta.url), 'utf8');
const token = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css);
  if (m === null) throw new Error(`--${name} not found`);
  return m[1]!.toLowerCase();
};
const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
export const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

const pale = token('royal-pale');
const title = token('royal-title');
const gold = token('royal-gold');
const night = token('royal-night');
const ox = token('royal-ox');
const text2 = token('text-2');
const text3 = token('text-3');
// M6-B: the gilt plates and scooped corners are gone (buttons are buttons.css); what is left in the room is its page:
// the night base, the ox panel and the row that turns to the room's button colour on hover (#7a4632 darkened 22%).
const rowHover = '#5f3727';

describe('Hall of Fame text pairs (>= 4.5)', () => {
  const pairs: Array<[string, string, string]> = [
    ['pale on the night base', pale, night],
    ['pale on the ox panel', pale, ox],
    ['title on the night base', title, night],
    ['blue on the night base (year, rules)', gold, night],
    ['blue on the ox panel', gold, ox],
    ['secondary text on the night base', text2, night],
    ['secondary text on the ox panel', text2, ox],
    ['tertiary text on the night base', text3, night],
    ['pale on a hovered row', pale, rowHover],
    ['secondary text on a hovered row', text2, rowHover],
    ['pale text on black (simple)', pale, '#000000'],
  ];
  for (const [name, fg, bg] of pairs) {
    it(`${name}: ${fg} on ${bg}`, () => {
      expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('projects.css is scoped to the Hall of Fame', () => {
  it('every rule outside @font-face and @media starts at body[data-room=projects]', () => {
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\s*{[^}]*}/g, '').replace(/@media[^{]*{/g, '');
    const selectors = [...stripped.matchAll(/(?:^|[}{])\s*([^{}@][^{}]*)\{/g)].map((m) => m[1]!.trim());
    expect(selectors.length).toBeGreaterThan(30);
    for (const sel of selectors) {
      for (const part of sel.split(/,(?![^(]*\))/)) {
        expect(part.trim(), part).toMatch(/^(html(\[data-mode='motion'\]|:not\(\[data-mode='motion'\]\))\s+)?body\[data-room='projects'\]/);
      }
    }
  });
});

describe('the Hall of Fame frames after M5', () => {
  it('the icon and name are painted in 3D, so no HTML icon or plaque colours remain', () => {
    const hall = readFileSync(new URL('../../src/ui/hall.css', import.meta.url), 'utf8');
    expect(hall).not.toMatch(/\.frame-icon|\.frame-plaque|\.frame-face/);
    expect(css).not.toMatch(/\.frame-plaque/);
  });
  it('the button colours are not this file: pale text on the Hall of Fame button is in buttonColours.test.ts', () => {
    expect(ratio(pale, '#7a4632')).toBeGreaterThanOrEqual(4.5);
  });
});
