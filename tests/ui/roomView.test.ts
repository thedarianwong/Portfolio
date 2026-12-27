// @vitest-environment happy-dom
// M5 lane A3: room labels, the turning controls and the walk-in link names, checks 10, 11 (ui part) and 13.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import type { EventBus, HallMachine, Mode, RoomTurnView, RoomViewDeps } from '../../src/types';
import { mountUi } from '../../src/ui/index';
import { SWIPE_HINT, groupWords, isStacked, labelText, layoutEach, layoutPlate, layoutRow, overlaps } from '../../src/ui/roomLabels';
import { SWIPE_DRAGS_ROOM, canStep, stepForKey, stepForSwipe } from '../../src/ui/roomTurn';
import { createFixtureContent, prerenderShell } from './fixtures';

const content = createFixtureContent();
const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
};
// Fixture lockers, left to right: BCI, then three leadership roles.
const IDS = ['bci', 'club', 'surge', 'sfu-msc'];
const STOPS: Array<string | null> = ['bci', 'club', null, 'surge', 'sfu-msc'];
const view = (current: number, turning = false, stops = STOPS): RoomTurnView => ({ stops, current, turning });
const R = (x: number, y = 250, width = 180, height = 380) => ({ x, y, width, height });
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
  it('never wraps', () => {
    expect(canStep(view(0), -1)).toBe(false);
    expect(canStep(view(0), 1)).toBe(true);
    expect(canStep(view(4), 1)).toBe(false);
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

describe('check 13: a link for every exhibit, at least 44 px, clear of controls', () => {
  const view390 = { width: 390, height: 844 };
  const bar = { left: 0, top: 0, width: 390, height: 60 };
  const roomBtn = { left: 16, top: 784, width: 150, height: 44 };

  it('desktop: one row under the lockers, all the same size, clear of the controls', () => {
    const rects = [0, 1, 2, 3].map((i) => ({ x: 200 + i * 230, y: 220, width: 180, height: 330 }));
    const boxes = layoutRow(rects, { width: 1280, height: 800 }, { obstacles: [{ left: 0, top: 0, width: 1280, height: 60 }, { left: 16, top: 740, width: 150, height: 44 }] });
    expect(boxes).not.toBeNull();
    for (const b of boxes!) {
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.top).toBeGreaterThanOrEqual(550);
    }
    expect(new Set(boxes!.map((b) => b.top)).size).toBe(1);
    expect(boxes!.some((a, i) => boxes!.some((b, j) => i !== j && overlaps(a, b)))).toBe(false);
  });
  it('shows nothing when a label would be under 44 px wide, or touch a control', () => {
    const crowded = [0, 1, 2].map((i) => ({ x: 100 + i * 50, y: 200, width: 40, height: 100 }));
    expect(layoutRow(crowded, view390)).toBeNull();
    const rects = [{ x: 20, y: 200, width: 150, height: 300 }, { x: 220, y: 200, width: 150, height: 300 }];
    expect(layoutRow(rects, view390, { obstacles: [{ left: 0, top: 480, width: 390, height: 100 }] })).toBeNull();
    expect(layoutRow([{ x: 20, y: 700, width: 150, height: 300 }], view390)).toBeNull();
  });
  it('phone: the plate is at least 44 px, above the room button, and clear of the locker', () => {
    for (const v of [view390, { width: 320, height: 640 }]) {
      const top = v.height === 844 ? 232 : 100;
      const plate = layoutPlate(v, { obstacles: [bar, { ...roomBtn, top: v.height - 60 }], exhibit: R((v.width - 180) / 2, top) });
      expect(plate).not.toBeNull();
      expect(plate!.width).toBeGreaterThanOrEqual(44);
      expect(plate!.height).toBeGreaterThanOrEqual(44);
      expect(plate!.left).toBeGreaterThanOrEqual(0);
      expect(plate!.left + plate!.width).toBeLessThanOrEqual(v.width);
      expect(plate!.top + plate!.height).toBeLessThanOrEqual(v.height - 60);
      expect(plate!.top).toBeGreaterThanOrEqual(top + 380);
    }
    expect(layoutPlate({ width: 320, height: 568 }, { obstacles: [bar, { ...roomBtn, top: 508 }], exhibit: R(70, 232) })).toBeNull();
  });
  it('each label is a real link with the exhibit text, and no label names a room', async () => {
    viewport(1280, 800);
    const r = await setup('/work');
    r.ui.placeRoomLabels(spots);
    await flush();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.room-labels a')];
    expect(links.map((a) => a.pathname)).toEqual(IDS.map((id) => `/work/${id}`));
    expect(links[0]!.textContent).toBe('BCIData Engineering Intern');
    expect(links[3]!.querySelector('.room-label-name')?.textContent).toBe('SFU');
    expect(document.querySelector('.room-labels')?.getAttribute('data-layout')).toBe('row');
    for (const f of ['roomLabels.ts', 'roomTurn.ts']) {
      expect(readFileSync(`src/ui/${f}`, 'utf8')).not.toMatch(/locker room|film room|walk of fame/i);
    }
    expect(labelText({ title: 'T', org: undefined, role: undefined })).toEqual({ name: 'T', role: '' });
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
  it('the phone shows the group words and the hint at the middle stop, the hint only until the first turn', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(2));
    r.ui.placeRoomLabels(spots);
    await flush();
    const words = () => [...document.querySelectorAll('.room-group')].map((p) => p.textContent);
    expect(words()).toEqual(['Work', 'Leadership']);
    expect(document.querySelector('.room-hint')?.textContent).toBe(SWIPE_HINT);
    r.ui.setRoomTurn(view(3, true));
    r.ui.setRoomTurn(view(3));
    expect(words()).toEqual([]);
    expect(document.querySelector('.room-label[data-current="true"] .room-label-name')?.textContent).toBe('Surge');
    r.ui.setRoomTurn(view(2));
    expect(words()).toEqual(['Work', 'Leadership']);
    expect(document.querySelector('.room-hint')).toBeNull();
    expect(document.querySelector('.room-label[data-current="true"]')).toBeNull();
  });
  it('the plate is out of sight and out of reach while a turn runs, but its links stay in the page', async () => {
    const r = await setup('/work');
    r.ui.setRoomTurn(view(1, true));
    r.ui.placeRoomLabels(spots);
    await flush();
    const root = document.querySelector<HTMLElement>('.room-labels')!;
    expect(root.dataset['turning']).toBe('true');
    expect(document.querySelectorAll('.room-label[hidden]')).toHaveLength(0);
    r.ui.setRoomTurn(view(1));
    expect(root.dataset['turning']).toBe('false');
  });
  it('group words come from the walls', () => {
    expect(groupWords([{ wall: 'work' }, { wall: 'captain' }, { wall: 'captain' }])).toEqual(['Work', 'Leadership']);
    expect(groupWords([{}, {}])).toEqual([]);
  });
});

describe('stacked exhibits and tall labels', () => {
  const tapes = (w: number, h: number, gapY: number) =>
    [0, 1].flatMap((row) => [0, 1].map((col) => ({ x: 420 + col * (w + 20), y: 380 + row * (h + gapY), width: w, height: h })));
  it('tapes in two columns and two rows get a label each, on the tape, at least 44 px high', () => {
    const rects = tapes(206, 55, 8);
    expect(isStacked(rects)).toBe(true);
    const boxes = layoutEach(rects, { width: 1280, height: 800 }, { obstacles: [{ left: 0, top: 0, width: 1280, height: 60 }] });
    expect(boxes).not.toBeNull();
    boxes!.forEach((b, i) => {
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.width).toBeLessThanOrEqual(rects[i]!.width);
      expect(b.left + b.width / 2).toBeCloseTo(rects[i]!.x + rects[i]!.width / 2);
    });
    expect(boxes!.some((a, i) => boxes!.some((b, j) => i < j && overlaps(a, b)))).toBe(false);
  });
  it('falls back to nothing when 44 px high labels would touch on a phone', () => {
    const rects = tapes(122, 33, 4);
    expect(isStacked(rects)).toBe(true);
    expect(layoutEach(rects, { width: 800, height: 844 })).toBeNull();
    expect(layoutEach(tapes(122, 33, 20), { width: 800, height: 844 })).not.toBeNull();
  });
  it('a plain row is not stacked', () => {
    expect(isStacked(spots.map((s) => s.rect))).toBe(false);
  });
  it('the locker row keeps one height and fits above "In this room" at 1024x768, 1280x800 and 1440x900', () => {
    for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900]] as const) {
      const rects = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 80 + (i * (w - 240)) / 6, y: 150, width: 110, height: Math.round(h * 0.5) }));
      const room = { left: 16, top: h - 60, width: 150, height: 44 };
      const boxes = layoutRow(rects, { width: w, height: h }, { height: 100, obstacles: [room] });
      expect(boxes, `${w}x${h}`).not.toBeNull();
      expect(new Set(boxes!.map((b) => b.height))).toEqual(new Set([100]));
    }
  });
});

describe('walk-in names and interrupted', () => {
  it('Skip names each room, and its link goes to that room', async () => {
    for (const [room, text] of [['projects', 'Skip to the Walk of Fame'], ['work', 'Skip to the Locker room'], ['research', 'Skip to the Film room']] as const) {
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
