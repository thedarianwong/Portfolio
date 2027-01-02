// @vitest-environment happy-dom
import { readFileSync, readdirSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import { mountUi } from '../../src/ui/index';
import type { HallMachine, Mode } from '../../src/types';
import { createFixtureContent, fixtureRoutes, prerenderShell } from './fixtures';

const content = createFixtureContent();
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
};

interface Rig {
  machine: HallMachine;
  ui: ReturnType<typeof mountUi>;
  modes: Mode[];
  stop: () => void;
}
let active: Rig | null = null;

async function setup(route: string, mode: Mode, onShell?: () => void): Promise<Rig> {
  window.history.replaceState({}, '', route);
  document.documentElement.removeAttribute('data-mode');
  document.documentElement.removeAttribute('data-phase');
  prerenderShell(route);
  onShell?.();
  const bus = createBus();
  const modes: Mode[] = [];
  bus.on('mode:changed', ({ mode: m }) => modes.push(m));
  const machine = createMachine({ content, mode, path: route, bus });
  const ui = mountUi({ bus, machine, content, mode });
  const stop = startRouter({ machine, content });
  await flush();
  const rig = { machine, ui, modes, stop: () => { stop(); ui.destroy(); } };
  active = rig;
  return rig;
}

const main = () => document.querySelector<HTMLElement>('main#simple') as HTMLElement;
const click = (el: Element, init: MouseEventInit = {}) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
  let prevented = false;
  // Last in line: records what the router decided, then stops happy-dom from really navigating.
  const last = (e: Event) => {
    prevented = e.defaultPrevented;
    e.preventDefault();
  };
  window.addEventListener('click', last, { once: true });
  el.dispatchEvent(event);
  window.removeEventListener('click', last);
  return { defaultPrevented: prevented };
};
const link = (href: string) => document.querySelector(`a[href="${href}"]`) as HTMLAnchorElement;
const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

beforeEach(() => {
  active?.stop();
  active = null;
  sessionStorage.clear();
  document.title = '';
});

describe('simple mode (no canvas, same content)', () => {
  it('keeps the prerendered DOM when the route matches', async () => {
    let before: Element | null = null;
    const rig = await setup('/work', 'simple', () => {
      before = main().firstElementChild;
    });
    expect(main().firstElementChild).toBe(before);
    expect(document.documentElement.dataset['mode']).toBe('simple');
    expect(document.querySelector<HTMLElement>('#hall-stage')?.hidden).toBe(true);
    expect(document.body.dataset['room']).toBe('work');
    expect(document.body.style.getPropertyValue('--room-field')).toBe('#3F97CC');
    expect((document.querySelector('.panel-close') as HTMLElement).hidden).toBe(true);
    rig.stop();
  });

  it('lands on the court at / without a re-render', async () => {
    const rig = await setup('/', 'simple');
    expect(rig.machine.state().name).toBe('court');
    expect(main().dataset['route']).toBe('/');
    expect(window.location.pathname).toBe('/');
    rig.stop();
  });

  it('client navigation swaps the page, sets the title and focuses the new h1', async () => {
    const rig = await setup('/court', 'simple');
    click(link('/work'));
    await flush();
    expect(window.location.pathname).toBe('/work');
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'work' });
    expect(document.title).toBe('Locker Room | MyCareer');
    expect(main().dataset['route']).toBe('/work');
    expect(document.activeElement?.tagName).toBe('H1');
    expect(document.body.dataset['room']).toBe('work');
    rig.stop();
  });

  it('shows no jumbotron button and a static nav', async () => {
    const rig = await setup('/projects', 'simple');
    expect(document.querySelector('.jumbo-btn')).toBeNull();
    expect(document.querySelectorAll('nav.jumbotron > a')).toHaveLength(6);
    rig.stop();
  });
});

describe('link interception (FR-8)', () => {
  it('skips modifier clicks, other buttons, targets, external links and in-page anchors', async () => {
    const rig = await setup('/court', 'simple');
    const a = link('/work');
    expect(click(a, { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(click(a, { metaKey: true }).defaultPrevented).toBe(false);
    expect(click(a, { button: 1 }).defaultPrevented).toBe(false);
    a.target = '_blank';
    expect(click(a).defaultPrevented).toBe(false);
    a.target = '';
    const external = document.createElement('a');
    external.href = 'https://example.com/work';
    document.body.append(external);
    expect(click(external).defaultPrevented).toBe(false);
    const skip = document.querySelector('.skip-link') as HTMLAnchorElement;
    expect(click(skip).defaultPrevented).toBe(false);
    const unknown = document.createElement('a');
    unknown.href = '/nowhere';
    document.body.append(unknown);
    expect(click(unknown).defaultPrevented).toBe(false);
    expect(rig.machine.state().name).toBe('court');
    rig.stop();
  });

  it('popstate navigates without a walk-in and without pushing history', async () => {
    const rig = await setup('/court', 'motion');
    // Motion mode: a room link from the court becomes a PICK, which plays the walk-in every time.
    click(link('/work'));
    await flush();
    expect(rig.machine.state().name).toBe('walkIn');
    expect(window.location.pathname).toBe('/work');
    rig.machine.send({ type: 'TIMELINE_END' });
    const length = window.history.length;
    window.history.replaceState({}, '', '/press');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await flush();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'press' });
    expect(window.history.length).toBe(length);
    rig.stop();
  });
});

describe('panel (FR-13, FR-14)', () => {
  it('opens an exhibit as the panel, shows the body unchanged and focuses its h1', async () => {
    const rig = await setup('/work', 'motion');
    click(link('/work/bci'));
    await flush();
    expect(rig.machine.state()).toEqual({ name: 'exhibit', room: 'work', id: 'bci' });
    const page = await content.page('/work/bci');
    // Chips gain data-group, the h1 gains tabindex and each fact gains its icon (hidden from screen readers); the content
    // itself is unchanged.
    expect(
      main()
        .innerHTML.replace(/ data-group="\w+"| tabindex="-1"/g, '')
        .replace(/<svg [^>]*aria-hidden="true"[^>]*>.*?<\/svg>/g, ''),
    ).toBe(page?.body);
    expect(main().hidden).toBe(false);
    expect(main().dataset['panel']).toBe('open');
    expect(document.activeElement?.tagName).toBe('H1');
    // happy-dom has no computed styles, so check the stylesheet: nothing may switch selection off.
    expect(readFileSync('src/ui/hall.css', 'utf8')).not.toMatch(/user-select\s*:\s*none/);
    expect(main().style.userSelect).not.toBe('none');
    rig.stop();
  });

  it('Escape sends CLOSE and focus returns to the room button', async () => {
    const rig = await setup('/work', 'motion');
    const listBtn = document.querySelector('.room-list-btn') as HTMLButtonElement;
    expect(listBtn.hidden).toBe(false);
    listBtn.focus();
    click(listBtn);
    await flush();
    expect(main().dataset['panel']).toBe('open');
    click(link('/work/bci'));
    await flush();
    expect(rig.machine.state().name).toBe('exhibit');
    press('Escape');
    await flush();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'work' });
    expect(main().hidden).toBe(true);
    expect(document.activeElement).toBe(listBtn);
    rig.stop();
  });

  it('In this room opens the list and the close button closes it without leaving the room', async () => {
    const rig = await setup('/research', 'motion');
    const listBtn = document.querySelector('.room-list-btn') as HTMLButtonElement;
    expect(main().hidden).toBe(true);
    click(listBtn);
    await flush();
    expect(main().hidden).toBe(false);
    expect(main().querySelectorAll('.plaque')).toHaveLength(4);
    click(document.querySelector('.panel-close') as HTMLElement);
    await flush();
    expect(main().hidden).toBe(true);
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'research' });
    rig.stop();
  });

  it('category states open the panel; the close button sends CLOSE', async () => {
    const rig = await setup('/projects/data', 'motion');
    expect(main().dataset['panel']).toBe('open');
    click(document.querySelector('.panel-close') as HTMLElement);
    await flush();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'projects' });
    rig.stop();
  });

  it('press and personal show their place first: no panel, no list button gap', async () => {
    const press$ = await setup('/press', 'motion');
    expect(main().dataset['panel']).toBe('dock');
    press$.stop();
    const personal = await setup('/personal', 'motion');
    expect(main().hidden).toBe(true);
    expect((document.querySelector('.room-list-btn') as HTMLElement).hidden).toBe(false);
    personal.stop();
  });
});

describe('jumbotron (FR-9)', () => {
  it('collapses to a button with the current place, expands, and Escape returns focus', async () => {
    const rig = await setup('/research', 'motion');
    const btn = document.querySelector('.jumbo-btn') as HTMLButtonElement;
    expect(btn.textContent).toContain('Film Study');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('nav.jumbotron')?.hasAttribute('data-open')).toBe(true);
    expect(document.querySelector('a[aria-current="page"] .here')?.textContent).toBe('You are here');
    expect(document.querySelectorAll('.here')).toHaveLength(1);
    link('/work').focus();
    press('Escape');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(btn);
    rig.stop();
  });

  it('gives each sign its room colour from the palettes', async () => {
    const rig = await setup('/court', 'simple');
    expect(link('/projects').style.getPropertyValue('--room-field')).toBe('#E9B85C');
    rig.stop();
  });

  it('is present with Back to court in every route, and tab order follows the contract', async () => {
    for (const route of fixtureRoutes().filter((r) => r !== '/' && r !== '/court')) {
      const rig = await setup(route, 'simple');
      const order = [...document.querySelectorAll('a[href], button')]
        .filter((el) => !(el as HTMLElement).hidden)
        .map((el) => el.className || el.tagName);
      expect(order[0], route).toBe('skip-link');
      expect(order[1], route).toBe('back-to-court');
      const toggleAt = order.indexOf('hall-btn mode-toggle');
      const navLastAt = document.querySelectorAll('nav.jumbotron > a').length + 1;
      expect(toggleAt, route).toBeGreaterThan(navLastAt);
      const firstContent = [...document.querySelectorAll('a[href], button')].findIndex((el) => main().contains(el));
      expect(firstContent === -1 || firstContent > toggleAt, route).toBe(true);
      rig.stop();
    }
  });
});

describe('focus and skip link in motion mode', () => {
  it('keeps focus off the body after a jumbotron link click', async () => {
    const rig = await setup('/court', 'motion');
    const btn = document.querySelector('.jumbo-btn') as HTMLButtonElement;
    click(btn);
    const target = link('/work');
    target.focus();
    click(target);
    await flush();
    expect(rig.machine.state().name).toBe('walkIn');
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.isConnected).toBe(true);
    expect(document.querySelector('nav.jumbotron > a[aria-current]')?.getAttribute('data-room')).toBe('work');
    expect(document.querySelector('.back-to-court')).not.toBeNull();
    rig.stop();
  });

  it('hides the skip link while main is hidden and shows it when the panel opens', async () => {
    const rig = await setup('/work', 'motion');
    const skip = document.querySelector('.skip-link') as HTMLElement;
    expect(main().hidden).toBe(true);
    expect(skip.hidden).toBe(true);
    click(link('/work/bci'));
    await flush();
    expect(skip.hidden).toBe(false);
    rig.stop();
  });

  it('destroy removes the nodes mountUi added', async () => {
    const rig = await setup('/work', 'motion');
    rig.stop();
    for (const sel of ['.skip-court', '.mode-toggle', '.mute-toggle', '.door-layer', '.panel-close', '.room-list-btn', '.hall-note']) {
      expect(document.querySelector(sel), sel).toBeNull();
    }
  });
});

describe('tab order in motion mode (FR-9)', () => {
  it('runs Back to court, Hall menu, Motion toggle, Sound toggle, In this room (the skip link is hidden with main)', async () => {
    const rig = await setup('/work', 'motion');
    const order = [...document.querySelectorAll<HTMLElement>('a[href], button')]
      .filter((el) => !el.hidden && !el.closest('[hidden]'))
      // Collapsed jumbotron links are display:none in CSS, so they are not in the tab order.
      .filter((el) => !(el.parentElement?.matches('nav.jumbotron') && el.tagName === 'A'))
      .map((el) => el.className || el.tagName);
    expect(order.slice(0, 5)).toEqual(['back-to-court', 'hall-btn jumbo-btn', 'hall-btn mode-toggle', 'hall-btn mute-toggle', 'hall-btn room-list-btn']);
    rig.stop();
  });
});

describe('early Tab (no await after mountUi)', () => {
  const tabOrder = () =>
    [...document.querySelectorAll<HTMLElement>('a[href], button')]
      .filter((el) => !el.hidden && !el.closest('[hidden]'))
      .filter((el) => !(el.parentElement?.matches('nav.jumbotron') && el.tagName === 'A' && document.querySelector('nav.jumbotron:not([data-open])') !== null && document.documentElement.dataset['mode'] === 'motion'))
      .map((el) => el.className || el.tagName);

  it('motion mode: Back to court, Hall menu, Motion toggle, Sound toggle, In this room exist synchronously, in order', () => {
    window.history.replaceState({}, '', '/work');
    document.documentElement.removeAttribute('data-mode');
    prerenderShell('/work');
    const bus = createBus();
    const machine = createMachine({ content, mode: 'motion', path: '/work', bus });
    const ui = mountUi({ bus, machine, content, mode: 'motion' });
    // No await here: this is what the first Tab after load sees.
    expect(tabOrder().slice(0, 5)).toEqual(['back-to-court', 'hall-btn jumbo-btn', 'hall-btn mode-toggle', 'hall-btn mute-toggle', 'hall-btn room-list-btn']);
    ui.destroy();
  });

  it('simple mode: Skip, Back to court, the signs, then the Motion toggle exist synchronously', () => {
    window.history.replaceState({}, '', '/work');
    document.documentElement.removeAttribute('data-mode');
    prerenderShell('/work');
    const bus = createBus();
    const machine = createMachine({ content, mode: 'simple', path: '/work', bus });
    const ui = mountUi({ bus, machine, content, mode: 'simple' });
    const order = tabOrder();
    expect(order.slice(0, 2)).toEqual(['skip-link', 'back-to-court']);
    expect(order.indexOf('hall-btn mode-toggle')).toBe(2 + document.querySelectorAll('nav.jumbotron > a').length);
    ui.destroy();
  });
});

describe('motion toggle (FR-16) and fallback (FR-19)', () => {
  it('is present in both modes, with aria-pressed', async () => {
    const rig = await setup('/', 'motion');
    const toggle = document.querySelector('.mode-toggle') as HTMLButtonElement;
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.hidden).toBe(false);
    rig.stop();
    const simple = await setup('/court', 'simple');
    expect((document.querySelector('.mode-toggle') as HTMLElement).getAttribute('aria-pressed')).toBe('false');
    simple.stop();
  });

  it('switching off hides the stage, emits mode:changed, stores the choice and leaves the front door', async () => {
    const rig = await setup('/', 'motion');
    expect(rig.machine.state().name).toBe('frontDoor');
    expect(document.querySelector<HTMLElement>('#hall-stage')?.hidden).toBe(false);
    click(document.querySelector('.mode-toggle') as HTMLElement);
    await flush();
    expect(rig.modes).toEqual(['simple']);
    expect(rig.ui.mode()).toBe('simple');
    expect(rig.machine.state().name).toBe('court');
    expect(document.querySelector<HTMLElement>('#hall-stage')?.hidden).toBe(true);
    expect(sessionStorage.getItem('hall:mode')).toBe('simple');
    expect(document.documentElement.dataset['mode']).toBe('simple');
    click(document.querySelector('.mode-toggle') as HTMLElement);
    await flush();
    expect(rig.modes).toEqual(['simple', 'motion']);
    expect(rig.machine.state().name).toBe('court');
    rig.stop();
  });

  it('turns a walk-in into its room', async () => {
    const rig = await setup('/court', 'motion');
    rig.machine.send({ type: 'PICK', target: { kind: 'room', room: 'research' } });
    expect(rig.machine.state().name).toBe('walkIn');
    click(document.querySelector('.mode-toggle') as HTMLElement);
    await flush();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'research' });
    rig.stop();
  });

  it('fallbackToSimple shows the note in a status region and switches to simple mode', async () => {
    const rig = await setup('/', 'motion');
    rig.ui.fallbackToSimple('3D is not available on this device, so you are seeing the simple version.');
    await flush();
    const note = document.querySelector('[role="status"]') as HTMLElement;
    expect(note.textContent).toContain('simple version');
    expect(rig.ui.mode()).toBe('simple');
    expect(rig.machine.state().name).toBe('court');
    expect(sessionStorage.getItem('hall:mode')).toBeNull();
    rig.stop();
  });
});

describe('placeholder front door', () => {
  it('shows only Skip to the court on / in motion mode, and SKIP reaches the court', async () => {
    const rig = await setup('/', 'motion');
    const skip = document.querySelector('.skip-court') as HTMLButtonElement;
    expect(skip.hidden).toBe(false);
    expect(skip.textContent).toBe('Skip to the court');
    expect(document.documentElement.dataset['phase']).toBe('intro');
    click(skip);
    await flush();
    expect(rig.machine.state().name).toBe('court');
    expect(window.location.pathname).toBe('/court');
    expect(skip.hidden).toBe(true);
    expect(document.documentElement.dataset['phase']).toBe('hall');
    rig.stop();
  });

  it('does not show the skip button in simple mode', async () => {
    const rig = await setup('/', 'simple');
    expect((document.querySelector('.skip-court') as HTMLElement).hidden).toBe(true);
    rig.stop();
  });
});

describe('front door controls (M3-C)', () => {
  const tabbable = () =>
    [...document.querySelectorAll<HTMLElement>('a[href], button')]
      .filter((el) => !el.hidden && !el.closest('[hidden]'))
      .map((el) => el.className || el.tagName);

  it('Tab goes skip link, shoot control, then the other controls (FR-5, FR-9)', async () => {
    const rig = await setup('/', 'motion');
    const order = tabbable();
    expect(order.slice(0, 2)).toEqual(['skip-court', 'hall-btn door-shoot']);
    expect(order).toContain('hall-btn mode-toggle');
    expect(order).toContain('hall-btn mute-toggle');
    expect(order.indexOf('hall-btn mute-toggle')).toBeGreaterThan(1);
    rig.stop();
  });

  it('the sound toggle is visible in every state and in both modes, and starts muted', async () => {
    sessionStorage.clear();
    for (const [route, mode] of [['/', 'motion'], ['/court', 'motion'], ['/work', 'simple'], ['/court', 'simple']] as const) {
      const rig = await setup(route, mode);
      const mute = document.querySelector<HTMLElement>('.mute-toggle');
      expect(mute, `${route} ${mode}`).not.toBeNull();
      expect(mute?.hidden).toBe(false);
      expect(mute?.getAttribute('aria-pressed')).toBe('false');
      rig.stop();
    }
  });

  it('the shoot panel exists only on the front door in motion mode', async () => {
    const door = await setup('/', 'motion');
    expect(document.querySelector('.door-shoot')).not.toBeNull();
    door.machine.send({ type: 'SKIP' });
    await flush();
    expect(document.querySelector('.door-shoot')).toBeNull();
    door.stop();
    const simple = await setup('/', 'simple');
    expect(document.querySelector('.door-shoot')).toBeNull();
    expect(document.querySelector('canvas')).toBeNull();
    simple.stop();
  });

  it('turning simple on during the front door goes to the court and removes the panel', async () => {
    const rig = await setup('/', 'motion');
    click(document.querySelector('.mode-toggle') as HTMLElement);
    await flush();
    expect(rig.machine.state().name).toBe('court');
    expect(document.querySelector('.door-shoot')).toBeNull();
    rig.stop();
  });

  it('Decision (a): after the skip, back to / stays on the court', async () => {
    const rig = await setup('/', 'motion');
    click(document.querySelector('.skip-court') as HTMLElement);
    await flush();
    expect(window.location.pathname).toBe('/court');
    window.history.back();
    window.history.replaceState({}, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await flush();
    expect(rig.machine.state().name).toBe('court');
    rig.stop();
  });
});

describe('imports (spec check 12)', () => {
  const offending = (dir: string) => {
    const bad: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'harness.ts')) {
      const text = readFileSync(`${dir}/${file}`, 'utf8');
      for (const m of text.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)) {
        const spec = m[1] ?? '';
        const ok = spec.startsWith('./') || spec.endsWith('.css') || spec === '../types' || spec.startsWith('../state/') || spec.startsWith('../ui/') || spec === '../input/courtSwipe'; // M3-N: the court nav reads swipes from src/input
        if (!ok) bad.push(`${dir}/${file}: ${spec}`);
      }
    }
    return bad;
  };
  it('src/state and src/ui import only src/types and each other (and the court swipe, M3-N)', () => {
    expect([...offending('src/state'), ...offending('src/ui')]).toEqual([]);
  });
  it('src/input/courtSwipe.ts has no imports (it only reports a direction)', () => {
    const text = readFileSync('src/input/courtSwipe.ts', 'utf8');
    expect(text).not.toMatch(/^\s*import\s/m);
    expect(text).not.toMatch(/\bfrom\s+['"]/);
  });
  it('never references window.__hall or draws text in a canvas', () => {
    for (const dir of ['src/state', 'src/ui']) {
      for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
        const text = readFileSync(`${dir}/${file}`, 'utf8');
        expect(text, file).not.toContain('__hall');
        expect(text, file).not.toMatch(/fillText|strokeText/);
      }
    }
  });
});


describe('target size (WCAG 2.2 AA 2.5.8, at least 24 px; the CSS asks for 44)', () => {
  // The buttons' own sizes are in buttons.css (M6-B), the bar and the signs in hall.css.
  const css = (readFileSync('src/ui/buttons.css', 'utf8') + readFileSync('src/ui/hall.css', 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const minHeight = (selector: string): number => {
    const block = css.split('}').find((b) => b.split('{')[0]?.split(',').some((s) => s.trim() === selector));
    const m = /min-height:\s*(\d+)px/.exec(block ?? '');
    return m === null ? 0 : Number(m[1]);
  };
  it.each(['.skip-link', '.back-to-court', '.hall-btn', '.jumbotron > a', '.skip-court'])('%s has min-height of at least 24px', (selector) => {
    expect(minHeight(selector), selector).toBeGreaterThanOrEqual(24);
  });
  it('the phone sign board keeps at least 44px rows', () => {
    const phone = css.slice(css.indexOf('@media (max-width: 640px)'));
    const row = /\.jumbotron > a \{[^}]*min-height:\s*(\d+)px/.exec(phone);
    expect(Number(row?.[1])).toBeGreaterThanOrEqual(44);
  });
});

describe('one h1 on every page (accessibility tree)', () => {
  const visibleH1s = () =>
    [...document.querySelectorAll('h1')].filter((h) => !h.closest('[hidden]')).map((h) => h.textContent);

  it('motion / has one clipped h1 "Darian Wong" that is not display:none or focusable', async () => {
    const rig = await setup('/', 'motion');
    expect(visibleH1s()).toEqual(['Darian Wong']);
    const h1 = document.querySelector('h1.sr-only') as HTMLElement;
    expect(h1.hidden).toBe(false);
    expect(h1.hasAttribute('tabindex')).toBe(false);
    rig.stop();
  });

  it('motion /work has one h1 "Locker Room"', async () => {
    const rig = await setup('/work', 'motion');
    expect(visibleH1s()).toEqual(['Locker Room']);
    rig.stop();
  });

  it('opening a panel swaps to the panel h1, still exactly one', async () => {
    const rig = await setup('/work', 'motion');
    click(link('/work/bci'));
    await flush();
    expect(visibleH1s()).toEqual(['BCI']);
    rig.stop();
  });

  it('simple mode has exactly one h1', async () => {
    for (const route of ['/', '/court', '/work', '/work/bci']) {
      const rig = await setup(route, 'simple');
      expect(visibleH1s(), route).toHaveLength(1);
      rig.stop();
    }
  });
});
