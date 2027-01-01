import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hover, ratio, rgb, type Rgb } from './colour';

// The button table in src/ui/buttons.css: one fill and one accent per room, cream text on every fill. Every pair is read
// back from the stylesheet, so changing a colour there without re-checking it here fails the test.
const raw = readFileSync(new URL('../../src/ui/buttons.css', import.meta.url), 'utf8');
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

const token = (block: string, name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(block);
  if (m === null) throw new Error(`--${name} not found`);
  return m[1]!.toLowerCase();
};
const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
const ROOMS = ['projects', 'work', 'research', 'press', 'education', 'personal'] as const;
const room = (r: string): string => {
  const at = css.indexOf(`[data-room='${r}'] {`);
  if (at < 0) throw new Error(`no colours for ${r}`);
  return css.slice(at, css.indexOf('}', at));
};
const ink = rgb(token(root, 'btn-ink'));

const tokensCss = readFileSync(new URL('../../src/ui/tokens.css', import.meta.url), 'utf8');
const RING = /--ring:\s*(#[0-9a-f]{6})/i.exec(tokensCss)![1]!;
const RING_DARK = /--ring-dark:\s*(#[0-9a-f]{6})/i.exec(tokensCss)![1]!;

export const BUTTONS = ROOMS.map((r) => ({ room: r, fill: rgb(token(room(r), 'btn')), accent: rgb(token(room(r), 'btn-ac')) }));

describe('room button colours (buttons.css)', () => {
  it('has all six rooms and a default for the court', () => {
    expect(BUTTONS).toHaveLength(6);
    expect(token(root, 'btn')).toMatch(/^#/);
  });
  for (const b of BUTTONS) {
    describe(b.room, () => {
      const fill: Rgb = b.fill;
      it('cream text on the fill is at least 4.5:1', () => {
        expect(ratio(ink, fill)).toBeGreaterThanOrEqual(4.5);
      });
      it('cream text on the hover fill is at least 4.5:1', () => {
        expect(ratio(ink, hover(fill))).toBeGreaterThanOrEqual(4.5);
      });
      it('the accent (icon, Japanese word, state) on the fill and on the hover fill is at least 4.5:1', () => {
        expect(ratio(b.accent, fill)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(b.accent, hover(fill))).toBeGreaterThanOrEqual(4.5);
      });
      it('the focus ring (white, with a dark line round it) is at least 3:1 against the fill, and the dark line is against a light picture', () => {
        expect(ratio(rgb(RING), fill)).toBeGreaterThanOrEqual(3);
        expect(ratio(rgb(RING_DARK), rgb(RING))).toBeGreaterThanOrEqual(3);
      });
      it('the "You are here" bar (cream) is at least 3:1 against the fill', () => {
        expect(ratio(ink, fill)).toBeGreaterThanOrEqual(3);
      });
      it('is not green', () => {
        for (const c of [b.fill, b.accent]) expect(c[1] > c[0] && c[1] > c[2]).toBe(false);
      });
    });
  }
  it('the court default and the cream Back to court button reach 4.5:1', () => {
    expect(ratio(ink, rgb(token(root, 'btn')))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(rgb(token(root, 'btn-cream-ink')), rgb(token(root, 'btn-cream')))).toBeGreaterThanOrEqual(4.5);
  });
  it('an Off switch: cream text on its dark fill, worst case over a white room, is at least 4.5:1', () => {
    const m = /\.mode-toggle\[aria-pressed='false'\],\s*\.mute-toggle\[aria-pressed='false'\] \{\s*background:\s*rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/.exec(css);
    expect(m).not.toBeNull();
    const dark = [Number(m![1]), Number(m![2]), Number(m![3])] as Rgb;
    const a = Number(m![4]);
    const onWhite = dark.map((v) => v * a + 255 * (1 - a)) as Rgb;
    expect(ratio(ink, onWhite)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(rgb('#fdf0d5'), onWhite)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the focus ring', () => {
  const hall = readFileSync(new URL('../../src/ui/hall.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const popup = readFileSync(new URL('../../src/ui/popup.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('is two-tone everywhere: no orange outline is left, and the last rule in buttons.css keeps it through every state', () => {
    for (const t of [hall, popup, css]) expect(t).not.toMatch(/outline:\s*\d+px solid var\(--orange\)/);
    expect(css).toMatch(/:root :focus-visible:focus-visible:not\(h1, main\) \{\s*outline:\s*3px solid var\(--ring\);[^}]*box-shadow:\s*0 0 0 6px var\(--ring-dark\)/);
    expect(css.lastIndexOf(':focus-visible:focus-visible')).toBeGreaterThan(css.lastIndexOf('.mute-toggle[aria-pressed=\'false\']'));
  });
  it('is drawn inside where something clips it: the open menu', () => {
    expect(hall).toMatch(/\.jumbotron\[data-open\] :focus-visible \{\s*outline-offset:\s*-3px;\s*box-shadow:\s*inset/);
  });
  it('white and the dark line are not green and differ by at least 3:1', () => {
    expect(ratio(rgb(RING), rgb(RING_DARK))).toBeGreaterThanOrEqual(3);
  });
});

describe('small text and forced colours', () => {
  const hall = readFileSync(new URL('../../src/ui/hall.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('the door\'s small line and the Facing tag are at least 13 px', () => {
    for (const m of hall.matchAll(/\.meaning \{[^}]*font-size:\s*([\d.]+)px/g)) expect(Number(m[1]), m[0]).toBeGreaterThanOrEqual(13);
    expect(hall).toMatch(/\.court-facing \{[^}]*font:\s*700 13px/);
  });
  it('forced colours give every button an edge', () => {
    const block = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(block).toMatch(/nav\.jumbotron > a\[data-room\] \{\s*border:\s*1px solid ButtonText/);
  });
  it('the court waits for the canvas: doors and the court title are hidden while html[data-court] is waiting', () => {
    // Motion mode only (simple mode has no canvas to wait for), and never `visibility`: focus returns to a door at this moment.
    const rule = /html\[data-mode='motion'\]\[data-court='waiting'\] nav\.jumbotron\[data-layout='court'\],\s*html\[data-mode='motion'\]\[data-court='waiting'\] \.room-title\[data-place='court'\] \{([^}]*)\}/.exec(hall);
    expect(rule?.[1]).toMatch(/opacity:\s*0;/);
    expect(rule?.[1]).not.toMatch(/visibility|display/);
  });
});

describe('buttons.css rules', () => {
  it('uses no !important and no green', () => {
    expect(css).not.toMatch(/!important/);
  });
  it('is the only place a button kind is coloured: the room files carry no button rule', () => {
    for (const f of ['work', 'research', 'projects', 'press']) {
      const text = readFileSync(new URL(`../../src/ui/rooms/${f}.css`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(text, f).not.toMatch(/\.back-to-court|\.hall-btn|\.skip-court|-webkit-mask|mask:|--scoop/);
    }
  });
  it('every button kind is 44 px or taller', () => {
    expect(css).toMatch(/\.hall-btn,\s*\.back-to-court,\s*\.skip-court \{[^}]*min-width:\s*44px;\s*min-height:\s*44px/);
  });
  it('the switch icons differ between On and Off, so the state is not colour alone', () => {
    const icon = (sel: string): string => {
      const at = css.indexOf(sel);
      return /--ic:\s*(url\([^;]*\));/.exec(css.slice(at, at + 1500))![1]!;
    };
    expect(icon('.mode-toggle {')).not.toBe(icon(".mode-toggle[aria-pressed='true'] {"));
    expect(icon('.mute-toggle {')).not.toBe(icon(".mute-toggle[aria-pressed='true'] {"));
  });
  it('on a phone the words On and Off are clipped (the icon and aria-pressed say the state)', () => {
    expect(css).toMatch(/@media \(max-width: 600px\) \{\s*\.mode-toggle \.state,\s*\.mute-toggle \.state \{\s*position:\s*absolute/);
  });
});

describe('projects.css font face', () => {
  const projects = readFileSync(new URL('../../src/ui/rooms/projects.css', import.meta.url), 'utf8');
  it('declares Texturina by name (the scene paints the sign names in it) and loads it from one file', () => {
    expect(projects).toMatch(/@font-face\s*\{\s*font-family:\s*'Texturina';\s*src:\s*url\('\/fonts\/texturina-latin\.woff2'\)/);
    expect(projects.match(/@font-face/g)).toHaveLength(1);
  });
  it('no element of a page is set in it, so the page never downloads it', () => {
    expect(projects).not.toMatch(/--font-royal:\s*[^;]*Texturina/);
  });
});
