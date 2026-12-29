// @vitest-environment happy-dom
// M5 lane A3: room labels, the turning controls and the walk-in link names, checks 10, 11 (ui part) and 13.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, beforeAll } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import type { EventBus, HallMachine, Mode, RoomTurnView, RoomViewDeps } from '../../src/types';
import { mountUi } from '../../src/ui/index';
import { SWIPE_HINT, groupWords, labelText, layoutPlate, linkBoxes, overlaps } from '../../src/ui/roomLabels';
import { SWIPE_DRAGS_ROOM, canStep, stepForKey, stepForSwipe } from '../../src/ui/roomTurn';
import { createFixtureContent, prerenderShell } from './fixtures';
import { preloadLazyChunks } from './lazyChunks';

const content = createFixtureContent();
const css = readFileSync('src/ui/hall.css', 'utf8');
const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
};
// Fixture lockers, left to right: BCI, then three leadership roles.
const IDS = ['bci', 'club', 'surge', 'sfu-msc'];
const STOPS: Array<string | null> = ['bci', 'club', null, 'surge', 'sfu-msc'];
const view = (current: number, turning = false, stops = STOPS): RoomTurnView => ({ stops, current, turning });
// On a phone the rects only decide where the plate may not go; on a desktop they place the row.
const spots = IDS.map((id, i) => ({ id, rect: { x: 100 + i * 280, y: 200, width: 180, height: 330 } }));
function viewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true });
  Object.defineProperty(document.documentElement, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(document.documentElement, 'clientHeight', { value: height, configurable: true });
}

interface Rig {
  bus: EventBus;
  machine: HallMachine;
  ui: ReturnType<typeof mountUi>;
  turns: Array<Parameters<RoomViewDeps['onTurn']>[0]>;
  beats: Array<{ room: string; beat: string }>;
}
let rig: Rig | null = null;
let stopRouter: (() => void) | null = null;

async function setup(route: string, mode: Mode = 'motion', walkRooms?: RoomViewDeps['walkRooms']): Promise<Rig> {
  window.history.replaceState({}, '', route);
  document.documentElement.removeAttribute('data-mode');
  prerenderShell(route);
  const bus = createBus();
  const turns: Rig['turns'] = [];
  const beats: Rig['beats'] = [];
  bus.on('walkin:beat', (b) => beats.push({ room: b.room, beat: b.beat }));
  const machine = createMachine({ content, mode, path: route, bus });
  const ui = mountUi({ bus, machine, content, mode, ...(walkRooms === undefined ? {} : { walkRooms }), onTurn: (g) => turns.push(g) });
  stopRouter = startRouter({ machine, content });
  await flush();
  rig = { bus, machine, ui, turns, beats };
  return rig;
}

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });
  Object.defineProperty(document.documentElement, 'clientWidth', { value: 390, configurable: true });
  Object.defineProperty(document.documentElement, 'clientHeight', { value: 844, configurable: true });
  sessionStorage.clear();
});
afterEach(() => {
  stopRouter?.();
  rig?.ui.destroy();
  rig = null;
  stopRouter = null;
});

const look = (side: 'left' | 'right') => document.querySelector<HTMLButtonElement>(`.room-look[data-side="${side}"]`);
const key = (k: string, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(e);
  return e;
};
function touch(type: string, x: number, y: number, stamp?: number) {
  const e = new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, isPrimary: true, pointerType: 'touch', bubbles: true });
  if (stamp !== undefined) Object.defineProperty(e, 'timeStamp', { value: stamp });
  (type === 'pointerdown' ? (document.querySelector('#hall-stage') as HTMLElement) : window).dispatchEvent(e);
}
const swipe = (x0: number, y0: number, x1: number, y1: number) => {
  touch('pointerdown', x0, y0);
  touch('pointerup', x1, y1);
};

beforeAll(async () => {
  await preloadLazyChunks();
});

describe('turning: the steps', () => {
  it('one constant sets the swipe direction: the finger drags the room', () => {
    expect(SWIPE_DRAGS_ROOM).toBe(true);
    expect(stepForSwipe('left')).toBe(1);
    expect(stepForSwipe('right')).toBe(-1);
    expect(stepForSwipe('up')).toBeNull();
    expect(stepForSwipe('down')).toBeNull();
    expect(stepForKey('ArrowLeft')).toBe(-1);
    expect(stepForKey('ArrowRight')).toBe(1);
    expect(stepForKey('ArrowUp')).toBeNull();
  });
  it('never wraps, except a view that says it does (the round court)', () => {
    expect(canStep(view(0), -1)).toBe(false);
    expect(canStep(view(0), 1)).toBe(true);
    expect(canStep(view(4), 1)).toBe(false);
    expect(canStep({ ...view(0), wraps: true }, -1)).toBe(true);
    expect(canStep({ ...view(4), wraps: true }, 1)).toBe(true);
    expect(canStep({ ...view(4), wraps: false }, 1)).toBe(false);
  });
});

describe('check 10: swipe, buttons and arrow keys', () => {
  it('a swipe, both buttons and both arrow keys each ask for one step', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(2));
    await flush();
    swipe(300, 400, 120, 410);
    expect(r.turns.pop()).toEqual({ by: 1 });
    swipe(120, 400, 300, 390);
    expect(r.turns.pop()).toEqual({ by: -1 });
    look('left')?.click();
    expect(r.turns.pop()).toEqual({ by: -1 });
    look('right')?.click();
    expect(r.turns.pop()).toEqual({ by: 1 });
    expect(key('ArrowLeft').defaultPrevented).toBe(true);
    expect(r.turns.pop()).toEqual({ by: -1 });
    key('ArrowRight');
    expect(r.turns.pop()).toEqual({ by: 1 });
    expect(r.turns).toHaveLength(0);
  });
  it('up and down swipes, a short swipe and an edge swipe do nothing', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(2));
    await flush();
    swipe(200, 300, 205, 500);
    swipe(200, 500, 195, 300);
    swipe(200, 400, 170, 400);
    swipe(10, 400, 200, 400);
    swipe(380, 400, 100, 400);
    expect(r.turns).toHaveLength(0);
  });
  it('the buttons are named, 44 px, and aria-disabled at the ends while keeping focus', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(0));
    await flush();
    expect(look('left')?.textContent).toContain('Look left');
    expect(look('right')?.textContent).toContain('Look right');
    expect(look('left')?.getAttribute('aria-disabled')).toBe('true');
    expect(look('right')?.hasAttribute('aria-disabled')).toBe(false);
    look('left')?.focus();
    look('left')?.click();
    key('ArrowLeft');
    swipe(120, 400, 300, 400);
    expect(r.turns).toHaveLength(0);
    expect(document.activeElement).toBe(look('left'));
    r.ui.setRoomTurn(view(4));
    expect(look('right')?.getAttribute('aria-disabled')).toBe('true');
    expect(look('left')?.hasAttribute('aria-disabled')).toBe(false);
    const css = readFileSync('src/ui/hall.css', 'utf8');
    expect(css).toMatch(/\.room-look \{[^}]*width: 44px;[^}]*height: 44px;/);
  });
  it('is off while a panel is open, and back when it closes', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(2));
    await flush();
    r.machine.send({ type: 'OPEN', id: 'bci' });
    await flush();
    expect(document.querySelector<HTMLElement>('.room-turn')?.hidden).toBe(true);
    swipe(300, 400, 120, 400);
    look('right')?.click();
    key('ArrowRight');
    expect(r.turns).toHaveLength(0);
    r.machine.send({ type: 'CLOSE' });
    await flush();
    expect(document.querySelector<HTMLElement>('.room-turn')?.hidden).toBe(false);
    key('ArrowRight');
    expect(r.turns).toEqual([{ by: 1 }]);
  });
  it('is off in "In this room" too, in simple mode, and after setRoomTurn(null)', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(2));
    await flush();
    document.querySelector<HTMLButtonElement>('.room-list-btn')?.click();
    key('ArrowRight');
    expect(r.turns).toHaveLength(0);
    document.querySelector<HTMLButtonElement>('.panel-close')?.click();
    r.ui.setRoomTurn(null);
    key('ArrowRight');
    swipe(300, 400, 120, 400);
    expect(document.querySelector('.room-turn')).toBeNull();
    expect(r.turns).toHaveLength(0);
  });
  it('arrow keys in a text field and with modifiers do nothing', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(2));
    await flush();
    const input = document.body.appendChild(document.createElement('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    key('ArrowRight', { shiftKey: true });
    key('ArrowRight', { repeat: true });
    input.remove();
    expect(r.turns).toHaveLength(0);
  });
  it('the press that skipped a walk-in cannot also turn', async () => {
    const r = await setup('/court');
    r.machine.send({ type: 'PICK', target: { kind: 'room', room: 'work' } });
    await flush();
    const before = performance.now();
    r.ui.setRoomTurn(view(2));
    await flush();
    // A key press, a click and a touch that began before the controls were on.
    const early = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    Object.defineProperty(early, 'timeStamp', { value: before - 5 });
    document.body.dispatchEvent(early);
    const click = new MouseEvent('click', { bubbles: true });
    Object.defineProperty(click, 'timeStamp', { value: before - 5 });
    look('right')?.dispatchEvent(click);
    touch('pointerdown', 300, 400, before - 5);
    touch('pointerup', 100, 400);
    expect(r.turns.filter((t) => 'by' in t)).toHaveLength(0);
    key('ArrowRight');
    expect(r.turns).toHaveLength(1);
  });
  it('Tab on a phone: the links are in left to right order, and focusing one asks for its stop', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(2));
    r.ui.placeRoomLabels(spots);
    await flush();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.room-labels a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(IDS.map((id) => `/work/${id}`));
    for (const li of document.querySelectorAll<HTMLElement>('.room-label')) expect(li.hidden).toBe(false);
    links[3]!.focus();
    expect(r.turns).toEqual([{ id: 'sfu-msc' }]);
    r.ui.setRoomTurn(view(4));
    links[3]!.blur();
    links[3]!.focus();
    expect(r.turns).toHaveLength(1);
  });
});

describe('check 13: a link for every exhibit, at least 44 px, none over a neighbour', () => {
  const view390 = { width: 390, height: 844 };
  const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

  it('a plate or tape that is big enough keeps its own rect exactly', () => {
    const [b] = linkBoxes([rect(300, 200, 206, 55)], { width: 1280, height: 800 });
    expect(b).toEqual({ left: 300, top: 200, width: 206, height: 55 });
  });
  it('a small one grows around its centre to 44 px, kept on screen', () => {
    const [b, edge] = linkBoxes([rect(100, 300, 122, 33), rect(0, 0, 30, 20)], view390);
    expect(b!.height).toBe(44);
    expect(b!.top + b!.height / 2).toBeCloseTo(316.5);
    expect(b!.width).toBe(122);
    expect(edge!.left).toBe(0);
    expect(edge!.top).toBe(0);
    expect(edge!.width).toBeGreaterThanOrEqual(44);
  });
  it('growth stops half way to a neighbour, so tapes in two rows and two columns never overlap', () => {
    const tapes = [0, 1].flatMap((row) => [0, 1].map((col) => rect(40 + col * 142, 400 + row * 40, 122, 33)));
    const boxes = linkBoxes(tapes, view390);
    expect(boxes.some((a, i) => boxes.some((c, j) => i < j && overlaps(a, c)))).toBe(false);
    for (const [i, box] of boxes.entries()) {
      // Never smaller than the tape itself, and still centred on it.
      expect(box.width).toBeGreaterThanOrEqual(tapes[i]!.width);
      expect(box.top).toBeLessThanOrEqual(tapes[i]!.y + 0.01);
    }
  });
  it('each link is a real invisible link over its rect, with the exhibit words for screen readers', async () => {
    viewport(1280, 800);
    const r = await setup('/work');
    r.ui.placeRoomLabels(spots);
    await flush();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.room-labels a')];
    expect(links.map((a) => a.pathname)).toEqual(IDS.map((id) => `/work/${id}`));
    expect(links[0]!.textContent).toBe('BCI, Data and Analytics Engineer');
    expect(links[3]!.textContent).toBe('SFU, President');
    expect(links[2]!.textContent).toBe('Surge');
    const li = document.querySelectorAll<HTMLElement>('.room-label');
    expect(li[0]!.style.left).toBe('100px');
    expect(li[0]!.style.width).toBe('180px');
    expect(li[0]!.style.height).toBe('330px');
    expect(document.querySelector('.room-label-name')).toBeNull();
    for (const f of ['roomLabels.ts', 'roomTurn.ts']) {
      expect(readFileSync(`src/ui/${f}`, 'utf8')).not.toMatch(/locker room|film room|walk of fame/i);
    }
    expect(labelText({ title: 'T', org: undefined, role: undefined })).toEqual({ name: 'T', role: '' });
  });
  it('an exhibit with no rect on a wide view has no link, and with none at all no labels remain', async () => {
    viewport(1280, 800);
    const r = await setup('/work');
    r.ui.placeRoomLabels([{ id: 'bci', rect: null }, { id: 'club', rect: spots[1]!.rect }]);
    await flush();
    expect(document.querySelectorAll('.room-labels a')).toHaveLength(1);
    r.ui.placeRoomLabels([{ id: 'bci', rect: null }]);
    expect(document.querySelector('.room-labels')).toBeNull();
  });
  it('labels hide while a panel is open, and removing them leaves nothing to tab to', async () => {
    viewport(1280, 800);
    const r = await setup('/work');
    r.ui.placeRoomLabels(spots);
    await flush();
    r.machine.send({ type: 'OPEN', id: 'bci' });
    await flush();
    expect(document.querySelector<HTMLElement>('.room-labels')?.hidden).toBe(true);
    r.machine.send({ type: 'CLOSE' });
    await flush();
    expect(document.querySelector<HTMLElement>('.room-labels')?.hidden).toBe(false);
    r.ui.placeRoomLabels(null);
    expect(document.querySelector('.room-labels')).toBeNull();
  });
  it('phone: every link sits over the one plate; only the current one is pressable', async () => {
    const r = await setup('/work');
    const here = { x: 105, y: 232, width: 180, height: 380 };
    r.ui.setRoomTurn(view(3));
    r.ui.placeRoomLabels(IDS.map((id) => ({ id, rect: id === 'surge' ? here : null })));
    await flush();
    const items = [...document.querySelectorAll<HTMLElement>('.room-label')];
    expect(items).toHaveLength(4);
    for (const li of items) {
      expect([li.style.left, li.style.top, li.style.width, li.style.height]).toEqual(['105px', '232px', '180px', '380px']);
      expect(li.hidden).toBe(false);
    }
    expect(items.map((li) => li.dataset['current'])).toEqual(['false', 'false', 'true', 'false']);
    expect(css).toMatch(/\[data-layout='plate'\] \.room-label a \{\s*pointer-events: none/);
    expect(css).toMatch(/data-current='true'\] a \{\s*pointer-events: auto/);
    // A swipe may start on the plate link, which is marked for it.
    expect(items[2]!.querySelector('a')!.hasAttribute('data-swipe-through')).toBe(true);
  });
  it('a swipe that starts on the plate turns, and the click after it does not open the exhibit', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(3));
    r.ui.placeRoomLabels(IDS.map((id) => ({ id, rect: id === 'surge' ? { x: 105, y: 232, width: 180, height: 380 } : null })));
    await flush();
    const a = document.querySelector<HTMLAnchorElement>('.room-label[data-current="true"] a')!;
    const down = new PointerEvent('pointerdown', { pointerId: 1, clientX: 300, clientY: 400, isPrimary: true, pointerType: 'touch', bubbles: true });
    a.dispatchEvent(down);
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 120, clientY: 400, isPrimary: true, pointerType: 'touch' }));
    expect(r.turns).toEqual([{ by: 1 }]);
    let opened = false;
    r.bus.on('exhibit:opened', () => (opened = true));
    a.click();
    await flush();
    expect(opened).toBe(false);
    expect(window.location.pathname).toBe('/work');
  });
  it('a plain tap on the plate link still opens the exhibit', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(3));
    r.ui.placeRoomLabels(IDS.map((id) => ({ id, rect: id === 'surge' ? { x: 105, y: 232, width: 180, height: 380 } : null })));
    await flush();
    document.querySelector<HTMLAnchorElement>('.room-label[data-current="true"] a')!.click();
    await flush();
    expect(r.machine.state()).toEqual({ name: 'exhibit', room: 'work', id: 'surge' });
  });
  it('the phone shows the group words and the hint at the middle stop, the hint only until the first turn', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(2));
    r.ui.placeRoomLabels(spots.map((s) => ({ id: s.id, rect: null })));
    await flush();
    const words = () => [...document.querySelectorAll('.room-group')].map((p) => p.textContent);
    expect(words()).toEqual(['Work', 'Leadership']);
    expect(document.querySelector('.room-hint')?.textContent).toBe(SWIPE_HINT);
    r.ui.setRoomTurn(view(3, true));
    r.ui.setRoomTurn(view(3));
    expect(words()).toEqual([]);
    expect(document.querySelector('.room-label[data-current="true"]')?.getAttribute('data-id')).toBe('surge');
    r.ui.setRoomTurn(view(2));
    expect(words()).toEqual(['Work', 'Leadership']);
    expect(document.querySelector('.room-hint')).toBeNull();
    expect(document.querySelector('.room-label[data-current="true"]')).toBeNull();
    expect(document.querySelectorAll('.room-label')).toHaveLength(4);
  });
  it('links stay in the page, and the old plate stays, while a turn runs', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(3));
    r.ui.placeRoomLabels(IDS.map((id) => ({ id, rect: id === 'surge' ? { x: 105, y: 232, width: 180, height: 380 } : null })));
    await flush();
    r.ui.setRoomTurn(view(4, true));
    const root = document.querySelector<HTMLElement>('.room-labels')!;
    expect(root.dataset['turning']).toBe('true');
    expect(document.querySelectorAll('.room-label[hidden]')).toHaveLength(0);
    expect(document.querySelector<HTMLElement>('.room-label')!.style.left).toBe('105px');
    r.ui.setRoomTurn(view(4));
    expect(root.dataset['turning']).toBe('false');
  });
  it('group words come from the walls', () => {
    expect(groupWords([{ wall: 'work' }, { wall: 'captain' }, { wall: 'captain' }])).toEqual(['Work', 'Leadership']);
    expect(groupWords([{}, {}])).toEqual([]);
  });
  it('the layout band for the words is at least 44 px and above the room button', () => {
    const band = layoutPlate(view390, { obstacles: [{ left: 12, top: 784, width: 126, height: 44 }] });
    expect(band!.height).toBeGreaterThanOrEqual(44);
    expect(band!.top + band!.height).toBeLessThanOrEqual(784);
  });
});

describe('review fixes', () => {
  const rings = (sel: string) => {
    const m = new RegExp(`${sel.replace(/[.[\]]/g, '\\$&')}:focus-visible \\{([^}]*)\\}`).exec(css);
    return m?.[1] ?? '';
  };
  it('the invisible links have a two-tone ring: a light outline and a dark one outside it', () => {
    for (const sel of ['.room-label a', '.frame-label a']) {
      const body = rings(sel);
      expect(body, sel).toMatch(/outline:\s*3px solid #ffffff/);
      expect(body, sel).toMatch(/box-shadow:\s*0 0 0 6px #000000/);
    }
  });
  it('the swipe hint shows for touch only', () => {
    expect(css).toMatch(/\.room-hint \{\s*display: none;/);
    expect(css).toMatch(/@media \(pointer: coarse\) \{\s*\.room-hint \{\s*display: block;/);
  });
  it('after a walk-in focus goes to the exhibit whose status is Current, else the first, naming no room', async () => {
    viewport(1280, 800);
    const r = await setup('/court', 'motion', ['work']);
    r.machine.send({ type: 'PICK', target: { kind: 'room', room: 'work' } });
    await flush();
    r.machine.send({ type: 'SKIP' });
    await flush();
    // Fixture order: bci (Current), club, surge, sfu-msc. Put a Current one second by reordering the spots.
    r.ui.placeRoomLabels([spots[1]!, spots[0]!, spots[2]!, spots[3]!]);
    await flush();
    expect((document.activeElement as HTMLAnchorElement).pathname).toBe('/work/bci');
  });
  it('with none Current the first link takes focus', async () => {
    viewport(1280, 800);
    const r = await setup('/court', 'motion', ['work']);
    r.machine.send({ type: 'PICK', target: { kind: 'room', room: 'work' } });
    await flush();
    r.machine.send({ type: 'SKIP' });
    await flush();
    r.ui.placeRoomLabels([spots[1]!, spots[2]!, spots[3]!]);
    await flush();
    expect((document.activeElement as HTMLAnchorElement).pathname).toBe('/work/club');
  });
});

describe('walk-in names and interrupted', () => {
  it('Skip names each room, and its link goes to that room', async () => {
    for (const [room, text] of [['projects', 'Skip to Walk of Fame'], ['work', 'Skip to Locker Room'], ['research', 'Skip to Film Study']] as const) {
      const r = await setup('/court', 'motion', ['projects', 'work', 'research']);
      r.machine.send({ type: 'PICK', target: { kind: 'room', room } });
      await flush();
      const skip = document.querySelector<HTMLAnchorElement>('.skip-court')!;
      expect(skip.hidden).toBe(false);
      expect(skip.textContent).toBe(text);
      expect(skip.pathname).toBe(`/${room}`);
      expect(document.activeElement).toBe(skip);
      stopRouter?.();
      r.ui.destroy();
    }
  });
  it('interrupted names the room being left, and only rooms with a walk-in', async () => {
    const r = await setup('/court', 'motion', ['projects', 'work']);
    r.machine.send({ type: 'PICK', target: { kind: 'room', room: 'work' } });
    await flush();
    r.machine.send({ type: 'BACK' });
    await flush();
    expect(r.beats).toEqual([{ room: 'work', beat: 'interrupted' }]);
    r.machine.send({ type: 'PICK', target: { kind: 'room', room: 'research' } });
    await flush();
    r.machine.send({ type: 'BACK' });
    await flush();
    expect(r.beats).toHaveLength(1);
  });
  it('without walkRooms only the Walk of Fame has a walk-in, as before', async () => {
    const r = await setup('/court');
    r.machine.send({ type: 'PICK', target: { kind: 'room', room: 'work' } });
    await flush();
    expect(document.documentElement.dataset['walk']).toBeUndefined();
    r.machine.send({ type: 'BACK' });
    r.machine.send({ type: 'PICK', target: { kind: 'room', room: 'projects' } });
    await flush();
    expect(document.documentElement.dataset['walk']).toBe('on');
    r.machine.send({ type: 'BACK' });
    await flush();
    expect(r.beats).toEqual([{ room: 'projects', beat: 'interrupted' }]);
  });
  it('after a walk-in the phone focus goes to "Look right" and a desktop focus to the first label', async () => {
    const r = await setup('/court', 'motion', ['work']);
    r.machine.send({ type: 'PICK', target: { kind: 'room', room: 'work' } });
    await flush();
    r.machine.send({ type: 'SKIP' });
    await flush();
    r.ui.setRoomTurn(view(2));
    r.ui.placeRoomLabels(spots);
    await flush();
    expect(document.activeElement).toBe(look('right'));
  });
});

describe('The Retirement links', () => {
  it('start with the painted words, then the school', () => {
    const [sfu] = content.exhibits.filter((e) => e.id === 'sfu');
    expect(labelText(sfu!)).toEqual({ name: 'SFU 26, Simon Fraser University', role: '' });
  });

  it('are placed left to right, whatever order the data lists them in', async () => {
    const r = await setup('/education');
    r.ui.placeRoomLabels([
      { id: 'sfu', rect: { x: 540, y: 220, width: 178, height: 193 } },
      { id: 'maktab-duli', rect: { x: 800, y: 280, width: 165, height: 190 } },
      { id: 'chung-hwa-middle-school', rect: { x: 330, y: 280, width: 165, height: 190 } },
    ]);
    await flush();
    const links = [...document.querySelectorAll('.room-labels a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/education/chung-hwa-middle-school', '/education/sfu', '/education/maktab-duli']);
    expect(links[1]!.textContent).toBe('SFU 26, Simon Fraser University');
  });
});

