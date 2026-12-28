// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { classifySwipe, createCourtSwipe, type CourtDirection } from '../../src/input/courtSwipe';

const VIEW = { width: 390, height: 844 };
const p = (x: number, y: number, t = 0) => ({ x, y, t });

describe('classifySwipe', () => {
  it.each([
    ['left', p(300, 400), p(200, 410, 200)],
    ['right', p(100, 400), p(200, 395, 200)],
    ['up', p(200, 600), p(205, 500, 200)],
    ['down', p(200, 300), p(190, 400, 200)],
  ] as const)('reads a clean flick %s', (dir, a, b) => {
    expect(classifySwipe(a, b, VIEW)).toBe(dir);
  });

  it('ignores a swipe shorter than 48 px', () => {
    expect(classifySwipe(p(200, 400), p(156, 400, 100), VIEW)).toBeNull();
    expect(classifySwipe(p(200, 400), p(152, 400, 100), VIEW)).toBe('left');
  });
  it('ignores a diagonal: the dominant axis must be 1.5 times the other', () => {
    expect(classifySwipe(p(200, 400), p(120, 340, 100), VIEW)).toBeNull();
    expect(classifySwipe(p(200, 400), p(100, 340, 100), VIEW)).toBe('left');
  });
  it('ignores a swipe slower than 600 ms', () => {
    expect(classifySwipe(p(200, 400, 0), p(100, 400, 601), VIEW)).toBeNull();
    expect(classifySwipe(p(200, 400, 0), p(100, 400, 600), VIEW)).toBe('left');
  });
  it('a mouse drag has no time limit and no edge zones', () => {
    expect(classifySwipe(p(200, 400, 0), p(100, 400, 5000), VIEW, true)).toBe('left');
    expect(classifySwipe(p(5, 400), p(105, 400, 100), VIEW, true)).toBe('right');
    expect(classifySwipe(p(200, 400), p(156, 400, 100), VIEW, true)).toBeNull();
    expect(classifySwipe(p(200, 400, 100), p(100, 400, 0), VIEW, true)).toBeNull();
  });
  it('ignores a swipe that starts within 24 px of the left, right or bottom edge', () => {
    expect(classifySwipe(p(10, 400), p(110, 400, 100), VIEW)).toBeNull();
    expect(classifySwipe(p(380, 400), p(280, 400, 100), VIEW)).toBeNull();
    expect(classifySwipe(p(200, 830), p(200, 730, 100), VIEW)).toBeNull();
    // The top edge is free.
    expect(classifySwipe(p(200, 10), p(200, 110, 100), VIEW)).toBe('down');
  });
});

describe('createCourtSwipe', () => {
  let surface: HTMLElement;
  let clock = 5000;
  let seen: CourtDirection[];
  let swipe: ReturnType<typeof createCourtSwipe>;

  function ptr(target: EventTarget, type: string, id: number, x: number, y: number, extra: PointerEventInit = {}, at = clock) {
    const e = new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, isPrimary: true, pointerType: 'touch', bubbles: true, ...extra });
    Object.defineProperty(e, 'timeStamp', { value: at });
    target.dispatchEvent(e);
  }
  const flick = (fromX: number, fromY: number, toX: number, toY: number, extra: PointerEventInit = {}, target: EventTarget = surface) => {
    ptr(target, 'pointerdown', 1, fromX, fromY, extra);
    clock += 150;
    ptr(target, 'pointerup', 1, toX, toY, extra);
  };

  beforeEach(() => {
    surface = document.createElement('div');
    document.body.append(surface);
    Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });
    clock = 5000;
    seen = [];
    swipe = createCourtSwipe({ surface, onSwipe: (d) => seen.push(d), now: () => clock });
    clock += 10;
    swipe.setEnabled(true);
    clock += 10;
  });
  afterEach(() => {
    swipe.dispose();
    surface.remove();
  });

  it('reports each direction from touch and pen', () => {
    flick(300, 400, 200, 400);
    flick(100, 400, 200, 400, { pointerType: 'pen' });
    flick(200, 600, 200, 500);
    flick(200, 300, 200, 400);
    expect(seen).toEqual(['left', 'right', 'up', 'down']);
  });
  it('does nothing for a mouse drag unless the mouse is switched on', () => {
    flick(300, 400, 200, 400, { pointerType: 'mouse' });
    expect(seen).toEqual([]);
  });
  it('with the mouse on, a drag of 48 px or more counts in any time, in the edge zones too, with the main button only', () => {
    swipe.setMouse(true);
    flick(300, 400, 200, 400, { pointerType: 'mouse' });
    ptr(surface, 'pointerdown', 1, 8, 400, { pointerType: 'mouse' });
    clock += 5000;
    ptr(surface, 'pointerup', 1, 108, 400, { pointerType: 'mouse' });
    flick(200, 835, 200, 735, { pointerType: 'mouse' });
    expect(seen).toEqual(['left', 'right', 'up']);
    flick(300, 400, 260, 400, { pointerType: 'mouse' });
    flick(300, 400, 220, 340, { pointerType: 'mouse' });
    flick(300, 400, 200, 400, { pointerType: 'mouse', button: 2 });
    expect(seen).toHaveLength(3);
    swipe.setMouse(false);
    flick(300, 400, 200, 400, { pointerType: 'mouse' });
    expect(seen).toHaveLength(3);
  });
  it('touch keeps its limits with the mouse on, and switching the mouse off drops a drag in progress', () => {
    swipe.setMouse(true);
    ptr(surface, 'pointerdown', 1, 8, 400);
    clock += 100;
    ptr(surface, 'pointerup', 1, 108, 400);
    expect(seen).toEqual([]);
    ptr(surface, 'pointerdown', 1, 300, 400, { pointerType: 'mouse' });
    swipe.setMouse(false);
    ptr(surface, 'pointerup', 1, 200, 400, { pointerType: 'mouse' });
    expect(seen).toEqual([]);
  });
  it('does nothing while disabled, and a disable mid-swipe cancels it', () => {
    swipe.setEnabled(false);
    flick(300, 400, 200, 400);
    swipe.setEnabled(true);
    clock += 10;
    ptr(surface, 'pointerdown', 1, 300, 400);
    swipe.setEnabled(false);
    ptr(surface, 'pointerup', 1, 200, 400);
    expect(seen).toEqual([]);
  });
  it('ignores a press that was made before it was enabled (the press that skipped the reveal)', () => {
    swipe.setEnabled(false);
    swipe.setEnabled(true);
    ptr(surface, 'pointerdown', 1, 300, 400, {}, clock - 5);
    clock += 100;
    ptr(surface, 'pointerup', 1, 200, 400);
    expect(seen).toEqual([]);
  });
  it('a second pointer cancels the swipe', () => {
    ptr(surface, 'pointerdown', 1, 300, 400);
    ptr(surface, 'pointerdown', 2, 100, 100, { isPrimary: false });
    clock += 100;
    ptr(surface, 'pointerup', 1, 200, 400);
    expect(seen).toEqual([]);
  });
  it('a cancelled pointer reports nothing', () => {
    ptr(surface, 'pointerdown', 1, 300, 400);
    ptr(surface, 'pointercancel', 1, 250, 400);
    ptr(surface, 'pointerup', 1, 200, 400);
    expect(seen).toEqual([]);
  });
  it('ignores a swipe that starts on a control', () => {
    const button = document.createElement('button');
    surface.append(button);
    flick(300, 400, 200, 400, {}, button);
    expect(seen).toEqual([]);
  });
  it('ignores a swipe that starts in the edge zones, and taps', () => {
    flick(10, 400, 110, 400);
    flick(200, 835, 200, 735);
    flick(200, 400, 204, 402);
    expect(seen).toEqual([]);
  });
  it('stops listening after dispose', () => {
    swipe.dispose();
    flick(300, 400, 200, 400);
    expect(seen).toEqual([]);
  });
});
