// @vitest-environment happy-dom
// The Press Conference's question and answers (M5-B2): the page's own block, restyled as a dock along the bottom.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import type { HallContent, HallMachine, Mode } from '../../src/types';
import { mountUi } from '../../src/ui/index';
import { FIXTURE_ANSWERS, createFixtureContent, prerenderShell } from './fixtures';

const css = readFileSync('src/ui/rooms/press.css', 'utf8');
const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
};
const main = () => document.querySelector<HTMLElement>('main#simple') as HTMLElement;
const answers = () => [...document.querySelectorAll<HTMLAnchorElement>('.press-question .answers a')];
const key = (k: string, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(e);
  return e;
};

let stop: (() => void) | null = null;
async function setup(route: string, mode: Mode = 'motion', content: HallContent = createFixtureContent()): Promise<HallMachine> {
  window.history.replaceState({}, '', route);
  document.documentElement.removeAttribute('data-mode');
  prerenderShell(route);
  const bus = createBus();
  const machine = createMachine({ content, mode, path: route, bus });
  const ui = mountUi({ bus, machine, content, mode });
  const router = startRouter({ machine, content });
  stop = () => {
    router();
    ui.destroy();
  };
  await flush();
  return machine;
}

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  stop?.();
  stop = null;
  vi.restoreAllMocks();
});

describe('the dock', () => {
  it('a direct link lands in the room with the question and the answers along the bottom, and moves no focus', async () => {
    await setup('/press');
    expect(main().hidden).toBe(false);
    expect(main().dataset['panel']).toBe('dock');
    expect(main().querySelector('.press-question h2')?.textContent).toBe('How can people reach you?');
    expect(answers().map((a) => a.textContent?.replace(/\d|\(opens in a new tab\)/g, '').trim())).toEqual(FIXTURE_ANSWERS.map((a) => a.label));
    expect(document.activeElement === document.body || !main().contains(document.activeElement)).toBe(true);
    expect((document.querySelector('.panel-close') as HTMLElement).hidden).toBe(true);
  });

  it('shows nothing during the walk-in, then the dock at `end`, with focus on the first answer', async () => {
    const machine = await setup('/court');
    machine.send({ type: 'PICK', target: { kind: 'room', room: 'press' } });
    await flush();
    expect(machine.state()).toEqual({ name: 'walkIn', room: 'press' });
    expect(main().hidden).toBe(true);
    machine.send({ type: 'TIMELINE_END' });
    await flush();
    expect(main().dataset['panel']).toBe('dock');
    expect(document.activeElement).toBe(answers()[0]);
  });

  it('on a return visit by link it is the same: focus on the first answer', async () => {
    const machine = await setup('/court');
    machine.send({ type: 'NAVIGATE', path: '/press' });
    await flush();
    expect(document.activeElement).toBe(answers()[0]);
  });

  it('the answers are real links: mail opens the mail app, the others a new tab', async () => {
    await setup('/press');
    const [mail, linkedin, github] = answers();
    expect(mail?.getAttribute('href')).toBe(FIXTURE_ANSWERS[0].href);
    expect(mail?.hasAttribute('target')).toBe(false);
    for (const a of [linkedin, github]) {
      expect(a?.target).toBe('_blank');
      expect(a?.rel).toContain('noopener');
      expect(a?.querySelector('.sr-only')?.textContent).toContain('new tab');
    }
  });

  it('keys 1 to 3 follow the answers, and nothing else does', async () => {
    await setup('/press');
    const clicked: string[] = [];
    for (const a of answers()) a.addEventListener('click', (e) => {
      e.preventDefault();
      clicked.push(a.getAttribute('href') ?? '');
    });
    for (const k of ['1', '2', '3', '4', '0']) key(k);
    key('1', { ctrlKey: true });
    key('1', { metaKey: true });
    expect(clicked).toEqual(FIXTURE_ANSWERS.map((a) => a.href));
    expect(answers().map((a) => a.getAttribute('aria-keyshortcuts'))).toEqual(['1', '2', '3']);
    expect([...document.querySelectorAll('.press-question .key')].every((k) => k.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('keys do nothing during the walk-in or in simple mode', async () => {
    const machine = await setup('/court');
    machine.send({ type: 'PICK', target: { kind: 'room', room: 'press' } });
    await flush();
    const spy = vi.fn((e: Event) => e.preventDefault());
    document.addEventListener('click', spy);
    key('1');
    expect(spy).not.toHaveBeenCalled();
    stop?.();
    await setup('/press', 'simple');
    key('1');
    expect(spy).not.toHaveBeenCalled();
    document.removeEventListener('click', spy);
  });

  it('simple mode: the same list, no dock', async () => {
    await setup('/press', 'simple');
    expect(main().hidden).toBe(false);
    expect(main().dataset['panel']).toBeUndefined();
    expect(answers()).toHaveLength(3);
  });

  it('Escape leaves for the court', async () => {
    const machine = await setup('/press');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flush();
    expect(machine.state()).toEqual({ name: 'court' });
  });

  it('with no answer it says so and takes no key; focus goes to the heading', async () => {
    const base = createFixtureContent();
    const empty: HallContent = {
      ...base,
      page: async (route) => {
        const page = await base.page(route);
        return page === null || route !== '/press'
          ? page
          : { ...page, body: '<h1>Press Conference</h1><section class="press-question"><h2>How can people reach you?</h2><p class="empty">Contact links are coming.</p></section>' };
      },
    };
    const machine = await setup('/court', 'motion', empty);
    machine.send({ type: 'PICK', target: { kind: 'room', room: 'press' } });
    machine.send({ type: 'TIMELINE_END' });
    await flush();
    expect(main().querySelector('.empty')?.textContent).toBe('Contact links are coming.');
    expect(document.activeElement?.tagName).toBe('H1');
    expect(() => key('1')).not.toThrow();
  });

  it('prints nothing to the console, and never an address', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => undefined));
    const machine = await setup('/court');
    machine.send({ type: 'PICK', target: { kind: 'room', room: 'press' } });
    machine.send({ type: 'TIMELINE_END' });
    await flush();
    key('1');
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    const src = readFileSync('src/ui/pressQuestion.ts', 'utf8');
    expect(src).not.toMatch(/console\./);
    expect(src).not.toMatch(/@[a-z]+\.[a-z]/i);
  });
});

describe('the painted words on the Press page (wall and name plate)', () => {
  it('are in the page for screen readers in the dock, clipped and never display:none, and do not count in the dock', () => {
    expect(css).toMatch(/\[data-panel='dock'\] > :is\(h1, \.painted\) \{[^}]*clip-path: inset\(50%\)/);
    expect(css).toMatch(/> :not\(h1, \.painted, \.press-question\) \{\s*display: none/);
    // pressQuestion only looks at its own block, so the line cannot change what it measures or focuses.
    expect(readFileSync('src/ui/pressQuestion.ts', 'utf8')).not.toMatch(/painted/);
  });
  it('the dock keeps the question first and the line is a plain paragraph in the page (simple mode shows it under the h1)', async () => {
    const popup = readFileSync('src/ui/popup.css', 'utf8');
    expect(popup).not.toMatch(/\.painted[^{]*\{[^}]*display:\s*none/);
    const page = await createFixtureContent().page('/press');
    expect(page?.body).toMatch(/<h1>[^<]*<\/h1><p class="painted">Darian Wong, MyCareer<\/p><section class="press-question">/);
  });
});

describe('press.css', () => {
  it('has 44 px targets, the lower 45% at most, and no green', () => {
    expect(css).toMatch(/\.press-question \.answers a \{[^}]*min-height: 44px/);
    // The dock's height cap lives with the shared pop-up frame (popup.css).
    const popup = readFileSync('src/ui/popup.css', 'utf8');
    expect(popup).toMatch(/max-height: min\(45dvh, 420px\)/);
    expect(popup).toMatch(/max-height: min\(45vh, 420px\)/);
    expect(css).toMatch(/grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/grid-template-columns: minmax\(0, 1fr\)/);
    for (const hex of css.match(/#[0-9a-fA-F]{6}\b/g) ?? []) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      expect(g! > r! && g! > b!, `${hex} is green`).toBe(false);
    }
  });

  it('keeps the numerals readable on their caps (4.5:1)', () => {
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    };
    const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    const tokens = readFileSync('src/ui/tokens.css', 'utf8');
    const token = (name: string) => tokens.match(new RegExp(`--${name}: (#[0-9a-fA-F]{6})`))![1]!;
    expect(ratio('#ffffff', token('blue'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio('#000000', token('gold'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio('#000000', token('orange'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token('text-1'), '#000000')).toBeGreaterThanOrEqual(4.5);
  });
});
