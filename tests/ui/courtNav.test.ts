// @vitest-environment happy-dom
// M5-C: the court's controls around the turn: the menu and the desktop row, the faced tunnel, Tab to turn, the status,
// the hint and the mini map. The turning itself (swipe, drag, arrows, look buttons) is also checked here, through mountUi.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi, beforeAll } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import { HINT_MOUSE, HINT_MS, HINT_TOUCH, createCourtNav } from '../../src/ui/courtNav';
import { TUNNEL_MOUTHS, bearingOf } from '../../src/ui/courtMap';
import { mountUi } from '../../src/ui/index';
import type { HallMachine, HallState, Mode, RoomTurnView, RoomViewDeps } from '../../src/types';
import { createFixtureContent, prerenderShell } from './fixtures';
import { preloadLazyChunks, controlsReady } from './lazyChunks';

const content = createFixtureContent();
const css = readFileSync('src/ui/hall.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
};

/** Ring order, left to right: Press, Hall of Fame, the hoop, Locker Room, Film Study. */
const STOPS: Array<string | null> = ['press', 'projects', null, 'work', 'research'];
const view = (current: number, turning = false): RoomTurnView => ({ stops: STOPS, current, turning, wraps: true });

interface Rig {
  machine: HallMachine;
  ui: ReturnType<typeof mountUi>;
  states: HallState[];
  turns: Array<Parameters<RoomViewDeps['onTurn']>[0]>;
  stop: () => void;
}
let active: Rig | null = null;

async function setup(route: string, mode: Mode): Promise<Rig> {
  window.history.replaceState({}, '', route);
  document.documentElement.removeAttribute('data-mode');
  document.documentElement.removeAttribute('data-phase');
  document.documentElement.removeAttribute('data-input');
  prerenderShell(route);
  const bus = createBus();
  const machine = createMachine({ content, mode, path: route, bus });
  const states: HallState[] = [];
  const turns: Rig['turns'] = [];
  machine.subscribe((s) => states.push(s));
  const ui = mountUi({ bus, machine, content, mode, onTurn: (g) => turns.push(g) });
  const stop = startRouter({ machine, content });
  await flush();
  const rig = { machine, ui, states, turns, stop: () => { stop(); ui.destroy(); } };
  active = rig;
  return rig;
}

/** The court as main.ts shows it: the hoop faced, and the view sent. */
async function court(mode: Mode = 'motion'): Promise<Rig> {
  const rig = await setup('/court', mode);
  rig.ui.setRoomTurn(view(2));
  await controlsReady();
  await flush();
  return rig;
}

const nav = () => document.querySelector('nav.jumbotron') as HTMLElement;
const link = (room: string) => nav().querySelector(`a[data-room="${room}"]`) as HTMLAnchorElement;
const stage = () => document.querySelector('#hall-stage') as HTMLElement;
const map = () => document.querySelector('.court-map') as HTMLElement;
const status = () => document.querySelector('.sr-only[role="status"]') as HTMLElement | null;
const key = (k: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
  const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
  const e = new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, isPrimary: true, pointerType: 'touch', bubbles: true, ...init });
  (type === 'pointerdown' ? stage() : window).dispatchEvent(e);
}
const drag = (x0: number, y0: number, x1: number, y1: number, init: PointerEventInit = {}) => {
  pointer('pointerdown', x0, y0, init);
  pointer('pointerup', x1, y1, init);
};
const walkIns = (rig: Rig) => rig.states.filter((s) => s.name === 'walkIn');
const later = (ms = 5) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  active?.stop();
  active = null;
  sessionStorage.clear();
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });
});
afterEach(() => {
  active?.stop();
  active = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

beforeAll(async () => {
  await preloadLazyChunks();
});

describe('court layout', () => {
  it('keeps the one nav: a menu button reading Rooms, and all six links', async () => {
    await court();
    expect(document.querySelectorAll('nav.jumbotron')).toHaveLength(1);
    expect(nav().dataset['layout']).toBe('court');
    const button = document.querySelector('.jumbo-btn') as HTMLButtonElement;
    expect(button.hidden).toBe(false);
    expect(button.textContent).toBe('Hall menu: Rooms');
    expect(nav().querySelectorAll(':scope > a')).toHaveLength(6);
    expect(document.querySelector('.court-arrow')).toBeNull();
    expect(nav().querySelector('[aria-keyshortcuts]')).toBeNull();
  });

  it('goes back to the room menu in a room', async () => {
    await setup('/work', 'motion');
    expect(nav().dataset['layout']).toBeUndefined();
    expect(document.querySelector('.jumbo-btn')?.textContent).toBe('Hall menu: Locker Room');
    expect(document.querySelector('.court-facing')).toBeNull();
  });

  it('leaves simple mode alone: a static list, no mark, no hint, no map shown', async () => {
    const rig = await setup('/court', 'simple');
    rig.ui.setRoomTurn(view(3));
    rig.ui.setHeading(40);
    await flush();
    expect(nav().dataset['layout']).toBeUndefined();
    expect(document.querySelector('.court-facing')).toBeNull();
    expect(document.querySelector('.court-hint')).toBeNull();
    expect(map().hidden).toBe(true);
  });

  it('appears when the visitor skips to the court, and follows the mode toggle', async () => {
    const rig = await setup('/', 'motion');
    expect(nav().dataset['layout']).toBeUndefined();
    rig.machine.send({ type: 'SKIP' });
    await flush();
    expect(nav().dataset['layout']).toBe('court');
    document.querySelector<HTMLElement>('.mode-toggle')?.click();
    await flush();
    expect(nav().dataset['layout']).toBeUndefined();
    document.querySelector<HTMLElement>('.mode-toggle')?.click();
    await flush();
    expect(nav().dataset['layout']).toBe('court');
  });

  it('the CSS: a bottom row from 1024 x 600, no room colour hex values, 44 px targets, the menu button hidden there', () => {
    const start = css.indexOf('@media (min-width: 1024px) and (min-height: 600px) {\n  html[data-mode=\'motion\'] nav.jumbotron[data-layout=\'court\']');
    const block = css.slice(start, css.indexOf('.court-hint {'));
    // M6-B: the doors take their colour from buttons.css, and the row's order is the DOM order, never a CSS `order`.
    expect(block).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    expect(block).not.toMatch(/\border:\s*\d/);
    expect(block).toMatch(/min-height:\s*var\(--court-row-h\)/);
    expect(block).toMatch(/--court-row-h:\s*80px/);
    expect(block).toMatch(/--court-row-h:\s*58px/);
    expect(block).toMatch(/min-width:\s*44px/);
    expect(block).toMatch(/\.jumbo-btn \{\s*display:\s*none/);
    // Nothing is fixed to the bottom on a phone any more: the placement rules are all inside the desktop query.
    const outside = css.replace(block, '');
    expect(outside).not.toMatch(/nav\.jumbotron\[data-layout='court'\] > a\[data-room='press'\]/);
  });

  it('the CSS: the look buttons sit at half the screen height, and the map is top left, 72 px, then 96 px', () => {
    expect(css).toMatch(/\.room-look \{[^}]*top:\s*50%/);
    expect(css).not.toMatch(/\.room-turn\[data-wraps='true'\] \.room-look/);
    expect(css).toMatch(/\.court-map \{[^}]*top:\s*var\(--s-2\);\s*left:\s*var\(--s-3\)/);
    expect(css).toMatch(/html:has\(nav\.jumbotron\[data-open\]\) \.court-map \{\s*visibility:\s*hidden/);
    expect(css).toMatch(/\.court-map \{[^}]*width:\s*72px;[^}]*height:\s*72px/);
    expect(css).toMatch(/\.court-map \{\s*width:\s*96px;\s*height:\s*96px/);
    expect(css).toMatch(/\.court-map \{[^}]*pointer-events:\s*none/);
    const view = css.slice(css.indexOf('.court-map__view {'), css.indexOf('.court-map__wedge'));
    expect(view).not.toMatch(/transition/);
  });
});

describe('turning on the court', () => {
  it('a swipe left looks right and a swipe right looks left, and swiping never travels', async () => {
    const rig = await court();
    await later();
    drag(300, 400, 150, 410);
    drag(100, 400, 250, 395);
    expect(rig.turns).toEqual([{ by: 1 }, { by: -1 }]);
    drag(200, 600, 200, 400);
    drag(200, 300, 200, 500);
    await flush();
    expect(rig.turns).toHaveLength(2);
    expect(walkIns(rig)).toHaveLength(0);
    expect(rig.machine.state().name).toBe('court');
  });

  it('a mouse drag of 48 px or more turns, in any time, and a short one does not', async () => {
    const rig = await court();
    await later();
    drag(300, 400, 240, 400, { pointerType: 'mouse' });
    drag(100, 400, 160, 400, { pointerType: 'mouse' });
    expect(rig.turns).toEqual([{ by: 1 }, { by: -1 }]);
    // Slow, and in the edge zone: still a drag.
    pointer('pointerdown', 8, 400, { pointerType: 'mouse' });
    await later(700);
    pointer('pointerup', 120, 400, { pointerType: 'mouse' });
    expect(rig.turns).toHaveLength(3);
    drag(300, 400, 260, 400, { pointerType: 'mouse' });
    drag(300, 400, 300, 400, { pointerType: 'mouse' });
    expect(rig.turns).toHaveLength(3);
  });

  it('a mouse drag does nothing in a room, where the view does not wrap', async () => {
    const rig = await setup('/work', 'motion');
    rig.ui.setRoomTurn({ stops: ['bci', 'club', null, 'surge', 'sfu-msc'], current: 2, turning: false });
    await flush();
    await later();
    drag(300, 400, 200, 400, { pointerType: 'mouse' });
    expect(rig.turns).toHaveLength(0);
    drag(300, 400, 200, 400);
    expect(rig.turns).toEqual([{ by: 1 }]);
  });

  it('ArrowLeft and ArrowRight turn one stop; ArrowUp and ArrowDown do nothing', async () => {
    const rig = await court();
    expect(key('ArrowLeft').defaultPrevented).toBe(true);
    key('ArrowRight');
    expect(rig.turns).toEqual([{ by: -1 }, { by: 1 }]);
    expect(key('ArrowUp').defaultPrevented).toBe(false);
    expect(key('ArrowDown').defaultPrevented).toBe(false);
    await flush();
    expect(rig.turns).toHaveLength(2);
    expect(walkIns(rig)).toHaveLength(0);
  });

  it('the look buttons wrap: neither is ever disabled, at the first or the last stop', async () => {
    const rig = await court();
    for (const current of [0, 4]) {
      rig.ui.setRoomTurn(view(current));
      await flush();
      for (const side of ['left', 'right']) {
        const b = document.querySelector(`.room-look[data-side="${side}"]`) as HTMLElement;
        expect(b.hasAttribute('aria-disabled'), `${side} at ${current}`).toBe(false);
        b.click();
      }
    }
    expect(rig.turns).toEqual([{ by: -1 }, { by: 1 }, { by: -1 }, { by: 1 }]);
    expect((document.querySelector('.room-turn') as HTMLElement).dataset['wraps']).toBe('true');
  });

  it('a button click picks its room, the press room and shoot-around included', async () => {
    for (const room of ['press', 'personal', 'work']) {
      const rig = await court();
      link(room).click();
      await flush();
      expect(walkIns(rig)).toHaveLength(1);
      expect(window.location.pathname).toBe(`/${room}`);
      rig.stop();
    }
  });

  it('does nothing with modifiers or in a text field', async () => {
    const rig = await court();
    for (const mod of ['metaKey', 'ctrlKey', 'altKey', 'shiftKey'] as const) {
      expect(key('ArrowLeft', { [mod]: true }).defaultPrevented).toBe(false);
    }
    const input = document.createElement('input');
    document.body.append(input);
    expect(key('ArrowLeft', {}, input).defaultPrevented).toBe(false);
    input.remove();
    expect(rig.turns).toHaveLength(0);
  });
});

describe('the faced tunnel', () => {
  it('is marked in the links, once, and the mark follows the view', async () => {
    const rig = await court();
    expect(document.querySelectorAll('[data-facing="true"]:not(.court-map__tunnel)')).toHaveLength(0);
    rig.ui.setRoomTurn(view(3));
    await flush();
    expect(link('work').dataset['facing']).toBe('true');
    expect(link('work').querySelector('.court-facing')?.textContent).toBe('Facing');
    expect(link('work').querySelector('.court-facing')?.getAttribute('aria-hidden')).toBe('true');
    expect(document.querySelectorAll('.court-facing')).toHaveLength(1);
    rig.ui.setRoomTurn(view(0, true));
    await flush();
    expect(link('work').dataset['facing']).toBeUndefined();
    expect(link('press').dataset['facing']).toBe('true');
    expect(document.querySelectorAll('.court-facing')).toHaveLength(1);
  });

  it('survives the bar being rendered again, and is gone off the court', async () => {
    const rig = await court();
    rig.ui.setRoomTurn(view(1));
    await flush();
    rig.machine.send({ type: 'NAVIGATE', path: '/court' });
    await flush();
    expect(link('projects').dataset['facing']).toBe('true');
    rig.machine.send({ type: 'NAVIGATE', path: '/work' });
    await flush();
    expect(document.querySelector('.court-facing')).toBeNull();
  });
});

describe('the status', () => {
  it('says where the visitor faces on arriving at a tunnel (Back to court), but not at the hoop', async () => {
    const rig = await setup('/work', 'motion');
    rig.machine.send({ type: 'NAVIGATE', path: '/court' });
    await flush();
    rig.ui.setRoomTurn(view(3));
    await flush();
    expect(status()?.textContent).toBe('Facing Locker Room');
  });

  it('says "Facing Locker Room" only once a turn settles', async () => {
    const rig = await court();
    expect(status()).toBeNull();
    rig.ui.setRoomTurn(view(3, true));
    await flush();
    expect(status()).toBeNull();
    rig.ui.setRoomTurn(view(3, false));
    await flush();
    expect(status()?.textContent).toBe('Facing Locker Room');
    expect(status()?.getAttribute('role')).toBe('status');
    rig.ui.setRoomTurn(view(2, true));
    await flush();
    expect(status()?.textContent).toBe('Facing Locker Room');
    rig.ui.setRoomTurn(view(2, false));
    await flush();
    expect(status()?.textContent).toBe('Facing the hoop');
  });

  it('a turn that comes back to where it started says nothing new', async () => {
    const rig = await court();
    rig.ui.setRoomTurn(view(3));
    await flush();
    const text = status()?.textContent;
    rig.ui.setRoomTurn(view(2, true));
    rig.ui.setRoomTurn(view(3, true));
    rig.ui.setRoomTurn(view(3));
    await flush();
    expect(status()?.textContent).toBe(text);
  });
});

describe('Tab onto a desktop button', () => {
  const tab = (to: HTMLElement) => {
    key('Tab');
    to.focus();
  };

  it('a tunnel button turns to its room, and the Retirement and Shoot Around turn to the hoop', async () => {
    const rig = await court();
    tab(link('work'));
    expect(rig.turns).toEqual([{ id: 'work' }]);
    rig.ui.setRoomTurn(view(3));
    tab(link('education'));
    tab(link('personal'));
    expect(rig.turns).toEqual([{ id: 'work' }, { id: 'education' }, { id: 'personal' }]);
  });

  it('asks for nothing when that stop is already faced', async () => {
    const rig = await court();
    rig.ui.setRoomTurn(view(3));
    await flush();
    tab(link('work'));
    rig.ui.setRoomTurn(view(2));
    await flush();
    tab(link('education'));
    expect(rig.turns).toHaveLength(0);
  });

  it('focus from a press or from a script does not turn', async () => {
    const rig = await court();
    pointer('pointerdown', 10, 10);
    link('work').focus();
    link('press').blur();
    key('ArrowLeft');
    rig.turns.length = 0;
    link('research').focus();
    expect(rig.turns).toHaveLength(0);
  });

  it('in the phone menu a Tab only moves', async () => {
    const rig = await court();
    nav().dataset['open'] = '';
    tab(link('work'));
    expect(rig.turns).toHaveLength(0);
  });
});

describe('the hint', () => {
  function pointerKind(coarse: boolean) {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: coarse && q.includes('coarse'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  }

  it('says what the touch visitor does, or what the mouse visitor does', async () => {
    pointerKind(true);
    await court();
    expect(document.querySelector('.court-hint')?.textContent).toBe(HINT_TOUCH);
    expect(HINT_TOUCH).toBe('Swipe to look around');
    active?.stop();
    pointerKind(false);
    await court();
    expect(document.querySelector('.court-hint')?.textContent).toBe(HINT_MOUSE);
    expect(HINT_MOUSE).toBe('Drag or use the arrow keys to look around');
  });

  it('stays through the arrival of the first view, goes at the first turn, and does not come back', async () => {
    const rig = await court();
    expect(document.querySelector('.court-hint')).not.toBeNull();
    rig.ui.setRoomTurn(view(2));
    expect(document.querySelector('.court-hint')).not.toBeNull();
    rig.ui.setRoomTurn(view(3, true));
    expect(document.querySelector('.court-hint')).toBeNull();
    rig.ui.setRoomTurn(view(2));
    rig.machine.send({ type: 'NAVIGATE', path: '/court' });
    await flush();
    expect(document.querySelector('.court-hint')).toBeNull();
  });

  it('goes with the first trip', async () => {
    const rig = await court();
    link('work').click();
    await flush();
    expect(rig.machine.state().name).toBe('walkIn');
    expect(document.querySelector('.court-hint')).toBeNull();
  });

  it('goes after 5 seconds', async () => {
    const real = globalThis.setTimeout;
    let fire: (() => void) | null = null;
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number, ...rest: unknown[]) => {
      if (ms === HINT_MS) {
        fire = fn;
        return 0 as unknown as ReturnType<typeof setTimeout>;
      }
      return real(fn, ms, ...rest);
    }) as typeof setTimeout);
    await court();
    expect(HINT_MS).toBe(5000);
    expect(document.querySelector('.court-hint')).not.toBeNull();
    expect(fire).not.toBeNull();
    (fire as unknown as () => void)();
    expect(document.querySelector('.court-hint')).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('the mini map', () => {
  it('is round markup with the arena, two hoops and a dot per tunnel in its room colour; display only', async () => {
    await court();
    expect(map().getAttribute('aria-hidden')).toBe('true');
    expect(map().querySelectorAll('.court-map__hoop')).toHaveLength(2);
    const dots = [...map().querySelectorAll<SVGElement>('.court-map__tunnel')];
    expect(dots).toHaveLength(4);
    expect(map().querySelector('.court-map__arrow')).not.toBeNull();
    for (const [room] of TUNNEL_MOUTHS) {
      expect(dots.some((d) => d.style.fill === PALETTES[room].field), room).toBe(true);
    }
    expect(map().querySelector('a, button, [tabindex]')).toBeNull();
    expect(map().parentElement).toBe(stage());
  });

  it('puts the dots at the corner mouths, and the arrow at the visitor so it points straight at the faced dot', () => {
    expect(TUNNEL_MOUTHS.map(([room, x, z]) => [room, x, z])).toEqual([
      ['projects', -9.6, -17.9],
      ['work', 9.6, -17.9],
      ['research', 9.6, 17.9],
      ['press', -9.6, 17.9],
    ]);
    const bearings = Object.fromEntries(TUNNEL_MOUTHS.map(([room, x, z]) => [room, Math.round(bearingOf(x, z) * 10) / 10]));
    expect(bearings).toEqual({ projects: -25.8, work: 25.8, research: 148.9, press: -148.9 });
  });

  it('shows the real heading, mid-turn included, by transform alone', async () => {
    const rig = await court();
    const turned = () => (map().querySelector('.court-map__view') as HTMLElement).style.transform;
    expect(map().hidden).toBe(true);
    rig.ui.setHeading(0);
    expect(map().hidden).toBe(false);
    expect(turned()).toBe('rotate(0deg)');
    for (const deg of [12.34, 45, 100.04, 271, -90]) {
      rig.ui.setHeading(deg);
      expect(Math.abs(Number(/rotate\((-?[\d.]+)deg\)/.exec(turned())?.[1]) - deg)).toBeLessThan(0.1);
    }
    rig.ui.setHeading(null);
    expect(map().hidden).toBe(true);
  });

  it('is hidden in a walk-in, off the court, and in simple mode, and comes back on the court', async () => {
    const rig = await court();
    rig.ui.setHeading(90);
    expect(map().hidden).toBe(false);
    link('work').click();
    await flush();
    expect(map().hidden).toBe(true);
    rig.machine.send({ type: 'NAVIGATE', path: '/court' });
    await flush();
    expect(map().hidden).toBe(false);
    document.querySelector<HTMLElement>('.mode-toggle')?.click();
    await flush();
    expect(map().hidden).toBe(true);
  });

  it('is hidden under a panel and back when it closes', () => {
    document.body.innerHTML = '<header id="hall-bar"><nav class="jumbotron"></nav></header><div id="hall-stage"></div>';
    const nav2 = createCourtNav({
      stage: document.querySelector('#hall-stage') as HTMLElement,
      header: document.querySelector('#hall-bar') as HTMLElement,
      palettes: PALETTES,
      onTurn: () => undefined,
      setCourt: () => undefined,
    });
    nav2.sync({ name: 'court' } as HallState, 'motion');
    nav2.setHeading(10);
    expect((document.querySelector('.court-map') as HTMLElement).hidden).toBe(false);
    nav2.setCovered(true);
    expect((document.querySelector('.court-map') as HTMLElement).hidden).toBe(true);
    nav2.setCovered(false);
    expect((document.querySelector('.court-map') as HTMLElement).hidden).toBe(false);
    nav2.destroy();
  });
});
