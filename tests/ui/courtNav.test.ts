// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import { COURT_DIRECTIONS, HINT_TEXT } from '../../src/ui/courtNav';
import { mountUi } from '../../src/ui/index';
import type { HallMachine, HallState, Mode } from '../../src/types';
import { createFixtureContent, prerenderShell } from './fixtures';

const content = createFixtureContent();
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
};

interface Rig {
  machine: HallMachine;
  ui: ReturnType<typeof mountUi>;
  states: HallState[];
  stop: () => void;
}
let active: Rig | null = null;

async function setup(route: string, mode: Mode): Promise<Rig> {
  window.history.replaceState({}, '', route);
  document.documentElement.removeAttribute('data-mode');
  document.documentElement.removeAttribute('data-phase');
  prerenderShell(route);
  const bus = createBus();
  const machine = createMachine({ content, mode, path: route, bus });
  const states: HallState[] = [];
  machine.subscribe((s) => states.push(s));
  const ui = mountUi({ bus, machine, content, mode });
  const stop = startRouter({ machine, content });
  await flush();
  const rig = { machine, ui, states, stop: () => { stop(); ui.destroy(); } };
  active = rig;
  return rig;
}

const nav = () => document.querySelector('nav.jumbotron') as HTMLElement;
const key = (k: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
  const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
function touch(type: string, id: number, x: number, y: number, init: PointerEventInit = {}) {
  const e = new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, isPrimary: true, pointerType: 'touch', bubbles: true, ...init });
  (type === 'pointerdown' ? (document.querySelector('#hall-stage') as HTMLElement) : window).dispatchEvent(e);
}
const swipe = (x0: number, y0: number, x1: number, y1: number) => {
  touch('pointerdown', 1, x0, y0);
  touch('pointerup', 1, x1, y1);
};
const picks = (rig: Rig) => rig.states.filter((s) => s.name === 'walkIn');

beforeEach(() => {
  active?.stop();
  active = null;
  sessionStorage.clear();
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });
});

describe('court nav layout', () => {
  it('spreads the jumbotron own links on the court in motion mode, with no second nav', async () => {
    const rig = await setup('/court', 'motion');
    expect(document.querySelectorAll('nav.jumbotron')).toHaveLength(1);
    expect(nav().dataset['layout']).toBe('court');
    expect((document.querySelector('.jumbo-btn') as HTMLElement).hidden).toBe(true);
    const links = [...nav().querySelectorAll<HTMLAnchorElement>(':scope > a')];
    expect(links).toHaveLength(6);
    for (const dir of ['up', 'left', 'right', 'down'] as const) {
      const link = nav().querySelector(`a[data-room="${COURT_DIRECTIONS[dir]}"]`) as HTMLElement;
      expect(link.getAttribute('aria-keyshortcuts')).toBe({ up: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown' }[dir]);
      expect(link.querySelector('.court-arrow')?.getAttribute('aria-hidden')).toBe('true');
    }
    expect(nav().querySelector('a[data-room="press"]')?.hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(nav().querySelector('a[data-room="personal"] .court-arrow')?.textContent).toBe('\u25CF');
    rig.stop();
  });

  it('goes back to the collapsed menu in a room, and clears the arrows', async () => {
    const rig = await setup('/work', 'motion');
    expect(nav().dataset['layout']).toBeUndefined();
    expect((document.querySelector('.jumbo-btn') as HTMLElement).hidden).toBe(false);
    expect(document.querySelector('.court-arrow')).toBeNull();
    expect(document.querySelector('[aria-keyshortcuts]')).toBeNull();
    rig.stop();
  });

  it('leaves simple mode alone: a static list, no arrows, no hint', async () => {
    const rig = await setup('/court', 'simple');
    expect(nav().dataset['layout']).toBeUndefined();
    expect(document.querySelector('.court-arrow')).toBeNull();
    expect(document.querySelector('.court-hint')).toBeNull();
    rig.stop();
  });

  it('is not on the front door, and appears when the visitor skips to the court', async () => {
    const rig = await setup('/', 'motion');
    expect(nav().dataset['layout']).toBeUndefined();
    rig.machine.send({ type: 'SKIP' });
    await flush();
    expect(rig.machine.state().name).toBe('court');
    expect(nav().dataset['layout']).toBe('court');
    rig.stop();
  });

  it('follows the mode toggle', async () => {
    const rig = await setup('/court', 'motion');
    document.querySelector<HTMLElement>('.mode-toggle')?.click();
    await flush();
    expect(rig.ui.mode()).toBe('simple');
    expect(nav().dataset['layout']).toBeUndefined();
    document.querySelector<HTMLElement>('.mode-toggle')?.click();
    await flush();
    expect(nav().dataset['layout']).toBe('court');
    rig.stop();
  });

  it('has CSS with no room colour hex values for the court links', () => {
    const css = readFileSync('src/ui/hall.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const block = css.slice(css.indexOf("nav.jumbotron[data-layout='court'] {"), css.indexOf('@keyframes court-in'));
    expect(block).toContain('var(--room-field)');
    expect(block).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    expect(block).toMatch(/min-height:\s*56px/);
    expect(block).toMatch(/min-width:\s*44px/);
    expect(block).toMatch(/env\(safe-area-inset-bottom/);
  });
});

describe('court nav keys', () => {
  it.each([
    ['ArrowUp', 'education'],
    ['ArrowLeft', 'projects'],
    ['ArrowRight', 'work'],
    ['ArrowDown', 'research'],
  ])('%s goes to %s with exactly one PICK', async (k, room) => {
    const rig = await setup('/court', 'motion');
    const event = key(k);
    await flush();
    expect(event.defaultPrevented).toBe(true);
    expect(picks(rig)).toHaveLength(1);
    expect(rig.machine.state()).toMatchObject({ name: 'walkIn', room });
    expect(window.location.pathname).toBe(`/${room}`);
    rig.stop();
  });

  it('a button click picks its room, press and shoot-around included', async () => {
    for (const room of ['press', 'personal']) {
      const rig = await setup('/court', 'motion');
      (nav().querySelector(`a[data-room="${room}"]`) as HTMLElement).click();
      await flush();
      expect(picks(rig)).toHaveLength(1);
      expect(window.location.pathname).toBe(`/${room}`);
      rig.stop();
    }
  });

  it('does nothing with modifiers, in a text field, in simple mode, in a room or on the front door', async () => {
    let rig = await setup('/court', 'motion');
    for (const mod of ['metaKey', 'ctrlKey', 'altKey', 'shiftKey'] as const) {
      expect(key('ArrowUp', { [mod]: true }).defaultPrevented).toBe(false);
    }
    const input = document.createElement('input');
    document.body.append(input);
    expect(key('ArrowUp', {}, input).defaultPrevented).toBe(false);
    input.remove();
    expect(key('Enter').defaultPrevented).toBe(false);
    await flush();
    expect(picks(rig)).toHaveLength(0);
    rig.stop();

    for (const [route, mode] of [['/court', 'simple'], ['/work', 'motion'], ['/', 'motion']] as const) {
      rig = await setup(route, mode);
      const event = key('ArrowUp');
      await flush();
      expect(event.defaultPrevented, `${route} ${mode}`).toBe(false);
      expect(rig.states.filter((s) => s.name !== 'court' && s.name !== 'frontDoor'), `${route} ${mode}`).toHaveLength(0);
      rig.stop();
    }
  });

  it('ignores the keydown that skipped the reveal', async () => {
    const rig = await setup('/', 'motion');
    // The same press: its time stamp is before the court is entered, so it must not also travel.
    const press = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
    await new Promise((r) => setTimeout(r, 5));
    rig.machine.send({ type: 'SKIP' });
    document.body.dispatchEvent(press);
    await flush();
    expect(rig.machine.state().name).toBe('court');
    expect(press.defaultPrevented).toBe(false);
    // The next press travels.
    key('ArrowUp');
    await flush();
    expect(rig.machine.state()).toMatchObject({ name: 'walkIn', room: 'education' });
    rig.stop();
  });
});

describe('court nav swipes', () => {
  it.each([
    ['left', [300, 400, 200, 400], 'projects'],
    ['right', [100, 400, 200, 400], 'work'],
    ['up', [200, 600, 200, 500], 'education'],
    ['down', [200, 300, 200, 400], 'research'],
  ] as const)('a swipe %s goes to %s with one PICK', async (_dir, [x0, y0, x1, y1], room) => {
    const rig = await setup('/court', 'motion');
    await new Promise((r) => setTimeout(r, 5));
    swipe(x0, y0, x1, y1);
    await flush();
    expect(picks(rig)).toHaveLength(1);
    expect(rig.machine.state()).toMatchObject({ name: 'walkIn', room });
    rig.stop();
  });

  it('does nothing in simple mode, in a room, for a mouse, or for a short or diagonal flick', async () => {
    let rig = await setup('/court', 'motion');
    await new Promise((r) => setTimeout(r, 5));
    touch('pointerdown', 1, 300, 400, { pointerType: 'mouse' });
    touch('pointerup', 1, 200, 400, { pointerType: 'mouse' });
    swipe(300, 400, 280, 400);
    swipe(300, 400, 220, 330);
    await flush();
    expect(picks(rig)).toHaveLength(0);
    rig.stop();
    for (const [route, mode] of [['/court', 'simple'], ['/work', 'motion']] as const) {
      rig = await setup(route, mode);
      swipe(300, 400, 200, 400);
      await flush();
      expect(rig.machine.state().name, route).not.toBe('walkIn');
      rig.stop();
    }
  });
});

describe('court nav hint', () => {
  it('shows once on the court, goes after the first trip, and does not come back', async () => {
    const rig = await setup('/court', 'motion');
    expect(document.querySelector('.court-hint')?.textContent).toBe(HINT_TEXT);
    key('ArrowRight');
    await flush();
    expect(document.querySelector('.court-hint')).toBeNull();
    rig.machine.send({ type: 'NAVIGATE', path: '/court' });
    await flush();
    expect(rig.machine.state().name).toBe('court');
    expect(document.querySelector('.court-hint')).toBeNull();
    rig.stop();
  });
});
