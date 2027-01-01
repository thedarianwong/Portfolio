// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import { mountUi } from '../../src/ui/index';
import { enhanceFacts } from '../../src/ui/facts';
import type { HallMachine, Mode } from '../../src/types';
import { createFixtureContent, prerenderShell } from './fixtures';

// The centre pop-up (M5-D): a true dialog over the room in motion mode, a plain page in simple mode.
const content = createFixtureContent();
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
};
const popupCss = readFileSync('src/ui/popup.css', 'utf8');

interface Rig {
  machine: HallMachine;
  bus: ReturnType<typeof createBus>;
  stop: () => void;
}
let active: Rig | null = null;

async function setup(route: string, mode: Mode, before?: string): Promise<Rig> {
  restoreHistory();
  original.replace({}, '', before ?? route);
  installHistory(before ?? route);
  if (before !== undefined) window.history.pushState({}, '', route);
  for (const a of ['data-mode', 'data-phase', 'data-pop']) document.documentElement.removeAttribute(a);
  prerenderShell(route);
  const bus = createBus();
  const machine = createMachine({ content, mode, path: route, bus });
  const ui = mountUi({ bus, machine, content, mode });
  const stopRouter = startRouter({ machine, content });
  await flush();
  const rig = { machine, bus, stop: () => { stopRouter(); ui.destroy(); } };
  active = rig;
  return rig;
}

const main = () => document.querySelector<HTMLElement>('main#simple') as HTMLElement;
const box = () => document.querySelector<HTMLElement>('.pop-box') as HTMLElement;
const wrap = () => document.querySelector<HTMLElement>('.hall-pop') as HTMLElement;
const closeBtn = () => document.querySelector<HTMLButtonElement>('.panel-close') as HTMLButtonElement;
const listBtn = () => document.querySelector<HTMLButtonElement>('.room-list-btn') as HTMLButtonElement;
const link = (href: string) => document.querySelector(`a[href="${href}"]`) as HTMLAnchorElement;
const click = (el: Element) => {
  const stop = (e: Event) => e.preventDefault();
  window.addEventListener('click', stop, { once: true });
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  window.removeEventListener('click', stop);
};
const key = (k: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  document.dispatchEvent(event);
  return event;
};
/**
 * A faithful session history: entries with a url and a state, and an index. pushState drops the entries ahead of the
 * index, replaceState rewrites the current one, back and forward move the index and fire popstate afterwards, as a
 * browser does. (happy-dom's own history does not do this.) `at()` is the current path.
 */
interface Entry { url: string; state: unknown }
let fake: { entries: Entry[]; index: number } | null = null;
const original = {
  push: window.history.pushState.bind(window.history),
  replace: window.history.replaceState.bind(window.history),
};
function installHistory(path: string): void {
  const h = fake = { entries: [{ url: path, state: null }] as Entry[], index: 0 };
  const sync = () => original.replace(null, '', h.entries[h.index]!.url);
  const go = (delta: number) => {
    const to = h.index + delta;
    if (to < 0 || to >= h.entries.length) return;
    setTimeout(() => {
      h.index = to;
      sync();
      window.dispatchEvent(new PopStateEvent('popstate', { state: h.entries[h.index]!.state }));
    }, 0);
  };
  Object.defineProperties(window.history, {
    state: { configurable: true, get: () => h.entries[h.index]!.state },
    length: { configurable: true, get: () => h.entries.length },
    pushState: { configurable: true, value: (state: unknown, _t: string, url?: string | URL | null) => {
      h.entries.splice(h.index + 1);
      h.entries.push({ url: String(url ?? h.entries[h.index]!.url), state });
      h.index++;
      sync();
    } },
    replaceState: { configurable: true, value: (state: unknown, _t: string, url?: string | URL | null) => {
      h.entries[h.index] = { url: String(url ?? h.entries[h.index]!.url), state };
      sync();
    } },
    back: { configurable: true, value: () => go(-1) },
    forward: { configurable: true, value: () => go(1) },
  });
}
function restoreHistory(): void {
  fake = null;
  for (const k of ['state', 'length', 'back', 'forward']) delete (window.history as unknown as Record<string, unknown>)[k];
  Object.defineProperties(window.history, {
    pushState: { configurable: true, value: original.push },
    replaceState: { configurable: true, value: original.replace },
  });
}
const back = async () => { window.history.back(); await flush(); };
const forward = async () => { window.history.forward(); await flush(); };
const at = () => window.location.pathname;
/** The entries up to and including the current one. */
const hist = () => fake!.entries.slice(0, fake!.index + 1).map((e) => e.url);

beforeEach(() => {
  active?.stop();
  active = null;
  sessionStorage.clear();
});

describe('the pop-up is a true dialog', () => {
  it('an exhibit opens as a modal dialog named by its title, with the DOM round it', async () => {
    await setup('/work/bci', 'motion');
    // The box round main carries the dialog (a <main> may not take the role); main is its scroller.
    expect(box().getAttribute('role')).toBe('dialog');
    expect(box().getAttribute('aria-modal')).toBe('true');
    expect(box().getAttribute('aria-label')).toBe('BCI');
    expect(box().contains(main())).toBe(true);
    expect(main().hasAttribute('role')).toBe(false);
    expect(main().dataset['panel']).toBe('open');
    expect(wrap().dataset['pop']).toBe('open');
    expect(document.documentElement.dataset['pop']).toBe('open');
    // main#simple is the scroller; the dimmed room is a sibling round it, not part of it (M6-B: no glowing frame any more).
    expect(main().parentElement).toBe(box());
    expect(box().className).toBe('pop-box');
    expect(box().querySelector('.pop-frame')).toBeNull();
    expect(wrap().querySelector('.pop-scrim')?.getAttribute('aria-hidden')).toBe('true');
    expect(box().firstElementChild?.className).toBe('panel-close');
  });

  it('a category list and "In this room" are dialogs too, with their own title', async () => {
    await setup('/projects/data', 'motion');
    expect(box().getAttribute('role')).toBe('dialog');
    expect(box().getAttribute('aria-label')).toBe('data'); // the fixture's own category title
    click(closeBtn());
    await flush();
    expect(box().hasAttribute('role')).toBe(false);
    click(listBtn());
    await flush();
    expect(box().getAttribute('role')).toBe('dialog');
    expect(box().getAttribute('aria-label')).toBe('Hall of Fame');
  });

  it('the close button is a 44 px X named Close, ahead of the text in Tab order', async () => {
    await setup('/work/bci', 'motion');
    expect(closeBtn().textContent).toBe('Close');
    expect(closeBtn().hidden).toBe(false);
    const order = [...(main().parentElement as HTMLElement).children];
    expect(order.indexOf(closeBtn())).toBeLessThan(order.indexOf(main()));
    expect(popupCss).toMatch(/\.pop-box > \.panel-close \{[^}]*width: 44px;[^}]*height: 44px/);
  });

  it('focus goes in on open, to the title', async () => {
    await setup('/work', 'motion');
    listBtn().focus();
    click(listBtn());
    await flush();
    expect(document.activeElement).toBe(main().querySelector('h1'));
    expect(main().contains(document.activeElement)).toBe(true);
  });

  it('a deep link opens with focus inside the dialog and no walk-in', async () => {
    const rig = await setup('/research/factor-research', 'motion');
    expect(rig.machine.state()).toEqual({ name: 'exhibit', room: 'research', id: 'factor-research' });
    expect(main().contains(document.activeElement)).toBe(true);
  });

  it('everything else is inert while it is open, and reachable again after', async () => {
    await setup('/work/bci', 'motion');
    expect(document.querySelector('#hall-bar')?.hasAttribute('inert')).toBe(true);
    expect(document.querySelector('#hall-stage')?.hasAttribute('inert')).toBe(true);
    expect(wrap().hasAttribute('inert')).toBe(false);
    click(closeBtn());
    await flush();
    expect(document.querySelector('#hall-bar')?.hasAttribute('inert')).toBe(false);
    expect(document.querySelector('#hall-stage')?.hasAttribute('inert')).toBe(false);
    expect(document.documentElement.dataset['pop']).toBeUndefined();
  });

  it('the top bar hides while it is open (the rule is in popup.css)', () => {
    expect(popupCss).toMatch(/\[data-pop='open'\] #hall-bar \{[^}]*visibility: hidden/);
  });

  it('Tab stays inside: it wraps from the last stop to the first and back', async () => {
    await setup('/projects/unified-quant-system', 'motion');
    const stops = [...(main().parentElement as HTMLElement).querySelectorAll<HTMLElement>('a[href], button')].filter((el) => !el.hidden);
    expect(stops[0]).toBe(closeBtn());
    expect(stops.length).toBeGreaterThan(2);
    stops[stops.length - 1]!.focus();
    const forward = key('Tab');
    expect(forward.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(closeBtn());
    const backward = key('Tab', { shiftKey: true });
    expect(backward.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(stops[stops.length - 1]);
    // From outside (it should not happen, with inert) Tab pulls focus in.
    (document.querySelector('.skip-link') as HTMLElement).focus();
    key('Tab');
    expect(main().parentElement?.contains(document.activeElement)).toBe(true);
  });

  it('a middle Tab is left to the browser', async () => {
    await setup('/projects/unified-quant-system', 'motion');
    closeBtn().focus();
    expect(key('Tab').defaultPrevented).toBe(false);
  });
});

describe('four ways to close, and focus comes back', () => {
  const opened = async () => {
    const rig = await setup('/work', 'motion');
    listBtn().focus();
    click(listBtn());
    await flush();
    click(link('/work/bci'));
    await flush();
    expect(rig.machine.state().name).toBe('exhibit');
    return rig;
  };

  it('X', async () => {
    const rig = await opened();
    click(closeBtn());
    await flush();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'work' });
    expect(main().hidden).toBe(true);
    expect(wrap().dataset['pop']).toBe('closed');
    expect(document.activeElement).toBe(listBtn());
  });

  it('Escape', async () => {
    const rig = await opened();
    key('Escape');
    await flush();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'work' });
    expect(document.activeElement).toBe(listBtn());
  });

  it('a tap on the room (the dimmed scrim)', async () => {
    const rig = await opened();
    click(wrap().querySelector('.pop-scrim') as HTMLElement);
    await flush();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'work' });
    expect(main().hidden).toBe(true);
    expect(document.activeElement).toBe(listBtn());
  });

  it('the browser back button', async () => {
    const rig = await opened();
    expect(window.location.pathname).toBe('/work/bci');
    await back();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'work' });
    expect(main().hidden).toBe(true);
  });

  it('back also closes "In this room", and closing it by X takes its history entry off again', async () => {
    await setup('/work', 'motion');
    const start = window.history.length;
    click(listBtn());
    await flush();
    expect(main().hidden).toBe(false);
    expect(window.history.length).toBe(start + 1);
    await back();
    expect(main().hidden).toBe(true);
    expect(document.activeElement).toBe(listBtn());
    // The other way: the X closes it at once.
    click(listBtn());
    await flush();
    click(closeBtn());
    await flush();
    expect(main().hidden).toBe(true);
  });

  it('the dialog keeps its place for a link to another page: focus moves to the new title', async () => {
    await setup('/projects/unified-quant-system', 'motion');
    click(link('/research/factor-research'));
    await flush();
    expect(box().getAttribute('aria-label')).toBe('Factor Research');
    expect(document.activeElement).toBe(main().querySelector('h1'));
  });
});

describe('what the pop-up must not break', () => {
  it('the Press Conference question stays docked: not a dialog, no scrim to tap, the bar stays', async () => {
    await setup('/press', 'motion');
    expect(main().dataset['panel']).toBe('dock');
    expect(box().hasAttribute('role')).toBe(false);
    expect(box().hasAttribute('aria-modal')).toBe(false);
    expect(wrap().dataset['pop']).toBe('dock');
    expect(document.documentElement.dataset['pop']).toBe('dock');
    expect(document.querySelector('#hall-bar')?.hasAttribute('inert')).toBe(false);
    expect(closeBtn().hidden).toBe(true);
    // The scrim only exists in the open state.
    expect(popupCss).toMatch(/\.hall-pop\[data-pop='open'\] \.pop-scrim \{[^}]*display: block/);
    expect(popupCss).not.toMatch(/\.hall-pop\[data-pop='dock'\] \.pop-scrim/);
    // Only the open state hides the bar.
    expect(popupCss).not.toMatch(/\[data-pop='dock'\] #hall-bar/);
  });

  it('the dock still answers 1 to 3', async () => {
    await setup('/press', 'motion');
    expect(main().querySelectorAll('.answers a[aria-keyshortcuts]')).toHaveLength(3);
  });

  it('the room, the court and a walk-in leave the pop-up shut', async () => {
    const rig = await setup('/court', 'motion');
    expect(wrap().dataset['pop']).toBe('closed');
    rig.machine.send({ type: 'PICK', target: { kind: 'room', room: 'work' } });
    await flush();
    expect(rig.machine.state().name).toBe('walkIn');
    expect(wrap().dataset['pop']).toBe('closed');
    expect(document.documentElement.dataset['pop']).toBeUndefined();
    expect(document.querySelector('#hall-bar')?.hasAttribute('inert')).toBe(false);
    rig.machine.send({ type: 'TIMELINE_END' });
    await flush();
    expect(wrap().dataset['pop']).toBe('closed');
    expect(listBtn().hidden).toBe(false);
  });

  it('no pop-up under the walk-in: Escape with it shut does nothing to the machine', async () => {
    const rig = await setup('/court', 'motion');
    key('Escape');
    expect(rig.machine.state().name).toBe('court');
  });

  it('switching to simple mode while open leaves a plain page: no dialog, no inert, no frame state', async () => {
    const rig = await setup('/work/bci', 'motion');
    expect(box().getAttribute('role')).toBe('dialog');
    document.querySelector<HTMLButtonElement>('.mode-toggle')?.click();
    await flush();
    expect(rig.machine.state().name).toBe('exhibit');
    expect(document.documentElement.dataset['mode']).toBe('simple');
    expect(box().hasAttribute('role')).toBe(false);
    expect(box().hasAttribute('aria-modal')).toBe(false);
    expect(document.documentElement.dataset['pop']).toBeUndefined();
    expect(document.querySelector('#hall-bar')?.hasAttribute('inert')).toBe(false);
    expect(wrap().dataset['pop']).toBe('closed');
    expect(closeBtn().hidden).toBe(true);
  });
});

describe('simple mode is a plain page', () => {
  it('has no dialog, no inert, no blur and no frame, and keeps the facts list', async () => {
    await setup('/projects/unified-quant-system', 'simple');
    expect(box().hasAttribute('role')).toBe(false);
    expect(main().hidden).toBe(false);
    expect(document.documentElement.dataset['pop']).toBeUndefined();
    expect(document.querySelector('[inert]')).toBeNull();
    expect(main().querySelector('dl.facts')).not.toBeNull();
    expect(document.querySelector('#hall-stage')?.hasAttribute('hidden')).toBe(true);
  });

  it('popup.css changes a simple page only by the display:contents wrappers, the facts list and 44 px Back links', () => {
    const rules = popupCss.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@media[^{]*\{/g, '');
    const selectors = [...rules.matchAll(/(?:^|[}{])\s*([^{}@][^{}]*)\{/g)].map((m) => m[1]!.trim());
    // Split a selector list on the commas that are not inside brackets.
    const split = (list: string): string[] => {
      const out: string[] = [];
      let depth = 0;
      let from = 0;
      for (let i = 0; i < list.length; i++) {
        if (list[i] === '(' || list[i] === '[') depth++;
        else if (list[i] === ')' || list[i] === ']') depth--;
        else if (list[i] === ',' && depth === 0) {
          out.push(list.slice(from, i).trim());
          from = i + 1;
        }
      }
      out.push(list.slice(from).trim());
      return out;
    };
    const loose = selectors.flatMap(split).filter((p) => !p.startsWith("html[data-mode='motion']"));
    for (const sel of loose) {
      expect(sel, sel).toMatch(/^(:root|body\[data-room[=\]]|\.hall-pop$|\.pop-box$|\.pop-scrim$|\.facts|main#simple( \.exhibit)? > p > a$|html:not\(\[data-mode='motion'\]\) \.facts)/);
    }
  });
});

describe('motion, reduced motion, and the room behind', () => {
  it('every animation in popup.css is inside prefers-reduced-motion: no-preference', () => {
    const outside = popupCss.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n/, '').replace(/@keyframes[\s\S]*$/, '');
    expect(outside).not.toMatch(/animation\s*:/);
    expect(popupCss).toMatch(/prefers-reduced-motion: no-preference/);
  });

  it('the blur is for a fine pointer and not the low tier; everything else only dims', () => {
    const blurs = popupCss.match(/backdrop-filter: blur/g) ?? [];
    // One rule, written with and without the -webkit- prefix.
    expect(blurs).toHaveLength(2);
    expect(popupCss).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{\s*html\[data-mode='motion'\]:not\(\[data-tier='low'\]\)/);
    expect(popupCss).toMatch(/\.pop-scrim \{[^}]*background: rgb\(0 0 0 \/ 0\.36\)/);
  });

  it('the tier the scene reports reaches the page', async () => {
    const rig = await setup('/work', 'motion');
    rig.bus.emit('quality:changed', { tier: 'low' });
    expect(document.documentElement.dataset['tier']).toBe('low');
  });

  it('long titles wrap, and nothing scrolls sideways', () => {
    expect(popupCss).toMatch(/overflow-wrap: anywhere/);
    expect(popupCss).toMatch(/overflow-x: hidden/);
    expect(popupCss).toMatch(/text-wrap: balance/);
  });

  it('it is the same panel in all six rooms: one token set, and only the thin line takes the room accent (M6-B)', () => {
    expect(popupCss.match(/--pop-deeper:/g)).toHaveLength(1);
    expect(popupCss).toMatch(/--pop-line:\s*var\(--room-accent\)/);
    expect(popupCss).not.toMatch(/body\[data-room='(projects|work|research|education|personal|press)'\]/);
    expect(popupCss).not.toMatch(/pop-frame|pop-glow|drop-shadow/);
  });
});

describe('facts (the contract in spec section 4)', () => {
  it('each fact gets an icon from data-fact, hidden from screen readers, and no new words', async () => {
    await setup('/projects/unified-quant-system', 'motion');
    const facts = [...main().querySelectorAll<HTMLElement>('.facts > [data-fact]')];
    expect(facts.map((f) => f.dataset['fact'])).toEqual(['year', 'status', 'kind', 'role', 'built-with', 'result']);
    for (const f of facts) {
      const svg = f.querySelector(':scope > svg');
      expect(svg, f.dataset['fact']).not.toBeNull();
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.textContent).toBe('');
      expect(f.querySelectorAll('svg')).toHaveLength(1);
    }
    expect(facts.map((f) => f.querySelector('dt')?.textContent)).toEqual(['Year', 'Status', 'Kind', 'My role', 'Built with', 'Result']);
    // The status keeps its chip, and its ADR-002 group.
    expect(facts[1]!.querySelector('.chip')?.getAttribute('data-group')).toBe('now');
  });

  it('a fact the page does not hold is not shown, and the locker room has its own labels', async () => {
    await setup('/work/bci', 'motion');
    const facts = [...main().querySelectorAll<HTMLElement>('.facts > [data-fact]')];
    expect(facts.map((f) => f.dataset['fact'])).toEqual(['year', 'status', 'role']);
    expect(facts.map((f) => f.querySelector('dt')?.textContent)).toEqual(['Dates', 'Status', 'Title']);
    expect(main().textContent).not.toMatch(/To be added/);
  });

  it('running it twice adds nothing, and an unknown fact keeps its words without an icon', () => {
    const root = document.createElement('div');
    root.innerHTML = '<dl class="facts"><div data-fact="year"><dt>Year</dt><dd>2026</dd></div><div data-fact="mystery"><dt>Mystery</dt><dd>x</dd></div></dl>';
    enhanceFacts(root);
    enhanceFacts(root);
    expect(root.querySelectorAll('svg')).toHaveLength(1);
    expect(root.querySelector('[data-fact=mystery] svg')).toBeNull();
  });
});

describe('names', () => {
  it('over a room with no pop-up the page keeps its one h1 for screen readers (a clipped copy)', async () => {
    await setup('/court', 'motion');
    expect(document.querySelectorAll('h1')).toHaveLength(2); // the clipped copy and the one inside the hidden main
    expect(document.querySelector('h1.sr-only')?.textContent).toBe('Darian Wong');
    expect(document.querySelector('.frame-heading')).toBeNull();
  });
  it('the fallback title is MyCareer, not the old site name', () => {
    expect(readFileSync('src/ui/panel.ts', 'utf8')).toMatch(/\|\| 'MyCareer'/);
  });

  it('no visible title is drawn over the room by the UI', () => {
    expect(readFileSync('src/ui/hall.css', 'utf8')).not.toMatch(/frame-heading/);
    expect(readFileSync('src/ui/frameLabels.ts', 'utf8')).not.toMatch(/frame-heading/);
  });

  it('no file in the UI layer still says Walk of Fame', () => {
    for (const f of ['src/ui/panel.ts', 'src/ui/index.ts', 'src/ui/skip.ts', 'src/ui/frameLabels.ts', 'src/ui/rooms/projects.css', 'src/ui/popup.css']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/Walk of Fame/);
    }
  });
});

describe('history is real: Back and Forward behave like pages', () => {
  afterEach(() => restoreHistory());
  const open = async () => {
    const rig = await setup('/work', 'motion', '/court');
    click(listBtn());
    await flush();
    return rig;
  };

  it('list, exhibit, Back, Back: the room, then the court (the list leaves no second /work)', async () => {
    const rig = await open();
    click(link('/work/bci'));
    await flush();
    expect(hist()).toEqual(['/court', '/work', '/work/bci']);
    await back();
    expect(at()).toBe('/work');
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'work' });
    expect(main().hidden).toBe(true);
    await back();
    expect(at()).toBe('/court');
    expect(rig.machine.state().name).toBe('court');
  });

  it('list, Escape, Back: straight to the court', async () => {
    const rig = await open();
    key('Escape');
    await flush();
    expect(main().hidden).toBe(true);
    expect(hist()).toEqual(['/court', '/work']);
    await back();
    expect(rig.machine.state().name).toBe('court');
  });

  it('list, X, Back: straight to the court', async () => {
    const rig = await open();
    click(closeBtn());
    await flush();
    await back();
    expect(rig.machine.state().name).toBe('court');
  });

  it('list, Back closes the list and stays in the room; the next Back is the court', async () => {
    const rig = await open();
    await back();
    expect(main().hidden).toBe(true);
    expect(at()).toBe('/work');
    await back();
    expect(rig.machine.state().name).toBe('court');
  });

  it('list, category, exhibit, then Back three times: category, room, court', async () => {
    const rig = await setup('/projects', 'motion', '/court');
    click(listBtn());
    await flush();
    click(link('/projects/data'));
    await flush();
    click(link('/projects/unified-quant-system'));
    await flush();
    expect(hist()).toEqual(['/court', '/projects', '/projects/data', '/projects/unified-quant-system']);
    await back();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'projects', category: 'data' });
    await back();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'projects' });
    await back();
    expect(rig.machine.state().name).toBe('court');
  });

  it('a deep-linked exhibit, closed, then Back: the exhibit opens again, and Forward closes it', async () => {
    const rig = await setup('/work/bci', 'motion');
    click(closeBtn());
    await flush();
    expect(hist()).toEqual(['/work/bci', '/work']);
    await back();
    expect(rig.machine.state()).toEqual({ name: 'exhibit', room: 'work', id: 'bci' });
    expect(main().hidden).toBe(false);
    await forward();
    expect(rig.machine.state()).toEqual({ name: 'room', room: 'work' });
    expect(main().hidden).toBe(true);
  });

  it('Forward after Back reopens the exhibit, with focus in', async () => {
    const rig = await open();
    click(link('/work/bci'));
    await flush();
    await back();
    expect(main().hidden).toBe(true);
    await forward();
    expect(rig.machine.state()).toEqual({ name: 'exhibit', room: 'work', id: 'bci' });
    expect(box().contains(document.activeElement)).toBe(true);
  });
});
