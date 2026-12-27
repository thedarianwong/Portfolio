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
const red = token('royal-red');
const hi = token('royal-hi');
const night = token('royal-night');
const text2 = token('text-2');
const panelLight = '#5e0b16'; // the lightest stop of the panel and plaque gradients
const rowDark = '#680a15';
const rowHover = '#8c1424';
const rowHoverLight = '#c02238';

describe('Royal text pairs (>= 4.5)', () => {
  const pairs: Array<[string, string, string]> = [
    ['pale on panel', pale, panelLight],
    ['title on panel', title, panelLight],
    ['gold on panel', gold, panelLight],
    ['pale on panel base', pale, night],
    ['pale on button red', pale, red],
    ['pale on row dark', pale, rowDark],
    ['gold year on row', gold, red],
    ['pale on row hover', pale, hi],
    ['pale on row hover dark', pale, rowHover],
    ['pale on label hover', pale, rowHoverLight],
    ['pale on button enamel', pale, '#2a070b'],
    ['title on heading plate', title, '#2d0509'],
    ['secondary text on panel', text2, panelLight],
    ['secondary text on row', text2, red],
    ['concept chip text on row hover', text2, hi],
    ['gold links on black (simple)', title, '#000000'],
    ['pale text on black (simple)', pale, '#000000'],
  ];
  for (const [name, fg, bg] of pairs) {
    it(`${name}: ${fg} on ${bg}`, () => {
      expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('the spec table values hold', () => {
    expect(ratio(pale, '#3a050b')).toBeGreaterThan(14);
    expect(ratio(gold, red)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('projects.css is scoped to the Walk of Fame', () => {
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

describe('frame icons on the 3D faces', () => {
  const hall = readFileSync(new URL('../../src/ui/hall.css', import.meta.url), 'utf8');
  const crimson = /\.frame-icon \{[^}]*stroke:\s*(#[0-9a-f]{6})/i.exec(hall)?.[1]?.toLowerCase();
  const gold = /\.frame-icon \.gold \{[^}]*stroke:\s*(#[0-9a-f]{6})/i.exec(hall)?.[1]?.toLowerCase();
  const sheets = [...hall.matchAll(/--(?:sheet|sheet-hover|sheet-press):\s*(#[0-9a-f]{6})/gi)].map((m) => m[1]!.toLowerCase());
  it('reads the colours from the stylesheet', () => {
    expect(crimson).toBe('#4a0a12');
    expect(gold).toBeDefined();
    expect(sheets.length).toBeGreaterThanOrEqual(4);
  });
  it('the icons keep their contrast on every opaque parchment state, whatever the 3D light does', () => {
    for (const sheet of sheets) {
      expect(ratio(crimson!, sheet), sheet).toBeGreaterThanOrEqual(7);
      expect(ratio(gold!, sheet), `gold on ${sheet}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('the plaque name is pale gold on red, at least 4.5:1 in every state', () => {
    for (const bg of [red, hi, '#c02238']) expect(ratio(pale, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
