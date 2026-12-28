// Turning the head in a standing room (M5): swipe, "Look left" and "Look right" buttons, and the arrow keys. This
// file only decides the goal and asks (onTurn); main.ts holds the current stop, runs the turn and sends the view
// back. Nothing here names a room: any room that gets a view with stops has the controls. A view that wraps (the
// round court, M5-C) also takes a mouse drag, and its look buttons are never disabled.
import { createCourtSwipe, type CourtDirection } from '../input/courtSwipe';
import type { RoomTurnView, RoomViewDeps } from '../types';

/**
 * The one place the swipe direction is chosen. True: the finger drags the room, as in a photo viewer, so a left
 * swipe shows the locker to the right. False flips it, like the court (a left swipe goes to the left tunnel).
 */
export const SWIPE_DRAGS_ROOM = true;

const TEXT_FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

/** Pure: the step a swipe asks for, or null for up and down. */
export function stepForSwipe(direction: CourtDirection): -1 | 1 | null {
  if (direction !== 'left' && direction !== 'right') return null;
  const toRight = direction === 'left';
  return (SWIPE_DRAGS_ROOM ? toRight : !toRight) ? 1 : -1;
}

/** Pure: the step an arrow key asks for. */
export function stepForKey(key: string): -1 | 1 | null {
  return key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : null;
}

/** Pure: whether a step stays inside the stops. The goal is the stop faced or being turned to; only the court wraps. */
export function canStep(view: RoomTurnView, by: -1 | 1): boolean {
  if (view.wraps === true) return true;
  const next = view.current + by;
  return next >= 0 && next < view.stops.length;
}

export interface RoomTurn {
  /** The stops and the current goal; null removes the controls and switches the swipe off. */
  setView(view: RoomTurnView | null, focusAfterWalk?: boolean): void;
  /** A panel is open: swipe, arrows and buttons are off, and the buttons leave the Tab order. */
  setCovered(covered: boolean): void;
  destroy(): void;
}

export interface RoomTurnDeps {
  /** #hall-stage: the swipe surface and the buttons' parent. */
  stage: HTMLElement;
  onTurn: RoomViewDeps['onTurn'];
  now?: () => number;
}

const CHEVRON = {
  left: '<path d="M14 4L6 12l8 8" />',
  right: '<path d="M10 4l8 8-8 8" />',
};

export function createRoomTurn({ stage, onTurn, now = () => performance.now() }: RoomTurnDeps): RoomTurn {
  let view: RoomTurnView | null = null;
  let covered = false;
  let enabled = false;
  let enabledAt = 0;
  let focused = false;
  let root: HTMLElement | null = null;
  const buttons = {} as Record<'left' | 'right', HTMLButtonElement>;

  const step = (by: -1 | 1): void => {
    if (!enabled || view === null || !canStep(view, by)) return;
    onTurn({ by });
  };

  // A swipe may start and end on the link over a plate; the click the browser then sends must not open it.
  let swipedAt = -Infinity;
  const swallow = (e: MouseEvent): void => {
    if (now() - swipedAt > 500) return;
    if (e.target instanceof Element && e.target.closest('a[data-swipe-through]') !== null) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  stage.addEventListener('click', swallow, true);

  const swipe = createCourtSwipe({
    surface: stage,
    now,
    onSwipe(direction) {
      swipedAt = now();
      const by = stepForSwipe(direction);
      if (by !== null) step(by);
    },
  });

  function make(side: 'left' | 'right'): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'room-look';
    b.dataset['side'] = side;
    b.setAttribute('aria-keyshortcuts', side === 'left' ? 'ArrowLeft' : 'ArrowRight');
    b.innerHTML =
      `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">${CHEVRON[side]}</svg>` +
      `<span class="sr-only">Look ${side}</span>`;
    // The press that switched the controls on (a skipped walk-in) is not a turn.
    b.addEventListener('click', (e) => {
      if (e.timeStamp > 0 && e.timeStamp < enabledAt) return;
      step(side === 'left' ? -1 : 1);
    });
    return b;
  }

  function ensureRoot(): HTMLElement {
    if (root !== null) return root;
    root = document.createElement('div');
    root.className = 'room-turn';
    buttons.left = make('left');
    buttons.right = make('right');
    root.append(buttons.left, buttons.right);
    stage.append(root);
    return root;
  }

  function sync(): void {
    const on = view !== null && !covered;
    if (on !== enabled) {
      enabled = on;
      if (on) enabledAt = now();
      swipe.setEnabled(on);
    }
    const dragging = on && view?.wraps === true;
    swipe.setMouse(dragging);
    // A mouse drag must turn the view, not select what is under it.
    stage.style.userSelect = dragging ? 'none' : '';
    if (view === null) {
      root?.remove();
      root = null;
      focused = false;
      return;
    }
    const r = ensureRoot();
    r.hidden = covered;
    for (const side of ['left', 'right'] as const) {
      const end = !canStep(view, side === 'left' ? -1 : 1);
      // At an end the button stays in the page and keeps focus; it only says it does nothing.
      if (end) buttons[side].setAttribute('aria-disabled', 'true');
      else buttons[side].removeAttribute('aria-disabled');
    }
    r.dataset['turning'] = view.turning ? 'true' : 'false';
    if (view.wraps === true) r.dataset['wraps'] = 'true';
    else delete r.dataset['wraps'];
  }

  const onKey = (event: KeyboardEvent): void => {
    if (!enabled || event.defaultPrevented || event.repeat) return;
    const by = stepForKey(event.key);
    if (by === null) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    // The press that skipped the walk-in also reaches this listener; it must not turn.
    if (event.timeStamp > 0 && event.timeStamp < enabledAt) return;
    if (event.target instanceof Element && event.target.closest(TEXT_FIELD) !== null) return;
    event.preventDefault();
    step(by);
  };
  document.addEventListener('keydown', onKey);

  return {
    setView(next, focusAfterWalk = false) {
      view = next !== null && next.stops.length > 1 ? next : null;
      sync();
      if (view !== null && !covered && !focused) {
        focused = true;
        // After a walk-in the first stop of focus is "Look right", so the view stays in the middle. A deep link
        // leaves focus alone, and so does a visitor who already moved it.
        const active = document.activeElement;
        if (focusAfterWalk && (active === null || active === document.body || active.classList.contains('skip-court'))) {
          buttons.right.focus({ preventScroll: true });
        }
      }
    },
    setCovered(next) {
      if (covered === next) return;
      covered = next;
      sync();
    },
    destroy() {
      document.removeEventListener('keydown', onKey);
      stage.removeEventListener('click', swallow, true);
      swipe.dispose();
      root?.remove();
      root = null;
    },
  };
}
