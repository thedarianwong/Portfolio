import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';

// Every text pair in the Locker room's and Film room's stylesheets must reach WCAG AA (4.5). The hexes are read
// back from the stylesheets, so changing a colour there without re-checking it here fails the test. The pair lists
// follow the rules: panel, buttons and headings.
const read = (name: string) => readFileSync(new URL(`../../src/ui/rooms/${name}.css`, import.meta.url), 'utf8');
const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** color-mix(in srgb, over share%, under), as a hex. */
const mix = (over: string, share: number, under: string) => {
  const a = rgb(over);
  const b = rgb(under);
  const m = a.map((v, i) => Math.round(v * share + b[i]! * (1 - share)));
  return `#${m.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

function tokens(css: string) {
  return (name: string): string => {
    const m = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css);
    if (m === null) throw new Error(`--${name} not found`);
    return m[1]!.toLowerCase();
  };
}

function scoped(css: string, room: string): void {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = [...stripped.matchAll(/(?:^|[}{])\s*([^{}@][^{}]*)\{/g)].map((m) => m[1]!.trim());
  expect(selectors.length).toBeGreaterThan(8);
  for (const sel of selectors) {
    for (const part of sel.split(/,(?![^(]*\))/)) {
      expect(part.trim(), part).toMatch(new RegExp(`^(html\\[data-mode='motion'\\]\\s+)?body\\[data-room='${room}'\\]`));
    }
  }
}

describe('Locker room theme', () => {
  const css = read('work');
  const t = tokens(css);
  const [wood1, wood2, woodHi, violet, cream] = [t('wood-1'), t('wood-2'), t('wood-hi'), t('violet-hi'), t('cream')];
  const text2 = t('text-2');
  const text3 = t('text-3');
  const panelTop = mix(PALETTES.work.field.toLowerCase(), 0.22, wood1);
  const pairs: Array<[string, string, string]> = [
    ['cream on wood', cream, wood1],
    ['cream on wood 2', cream, wood2],
    ['cream on the panel top', cream, panelTop],
    ['secondary on the panel', text2, panelTop],
    ['tertiary on the panel', text3, wood1],
    ['cream on button top', cream, woodHi],
    ['cream on button hover', cream, '#5d3b21'],
    ['violet heading on the panel top', violet, panelTop],
    ['violet links on wood', violet, wood1],
    ['violet on button', violet, wood2],
  ];
  it.each(pairs)('%s is at least 4.5', (_name, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('touches only the Locker room, and stays small', () => {
    scoped(css, 'work');
    expect(css.length).toBeLessThan(4500);
  });
});

describe('Film room theme', () => {
  const css = read('research');
  const t = tokens(css);
  const [n1, n2, nHi, beam] = [t('night-1'), t('night-2'), t('night-hi'), t('beam')];
  const [text1, text2, text3, link] = [t('text-1'), t('text-2'), t('text-3'), t('blue-bright')];
  const panelTop = mix(beam, 0.09, n1);
  const pairs: Array<[string, string, string]> = [
    ['primary on night', text1, n1],
    ['primary on the panel top', text1, panelTop],
    ['secondary on the panel top', text2, panelTop],
    ['tertiary on night', text3, n1],
    ['primary on button top', text1, nHi],
    ['primary on button bottom', text1, n2],
    ['primary on button hover', text1, '#1f3a68'],
    ['beam headings on the panel top', beam, panelTop],
    ['links on night', link, n1],
    ['links on the panel top', link, panelTop],
  ];
  it.each(pairs)('%s is at least 4.5', (_name, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('touches only the Film room, and stays small', () => {
    scoped(css, 'research');
    expect(css.length).toBeLessThan(4500);
  });
});
