// Court nav (M3-N): on the court in motion mode the jumbotron's own links are spread around the
// screen where the destinations really are, and a swipe or arrow key goes the same way. Every path
// ends in the link's own click, so the router turns it into PICK(room). No new event, no new route.
import { createCourtSwipe, type CourtDirection } from '../input/courtSwipe';
import type { HallState, Mode, RoomId } from '../types';

/**
 * Direction to room. Source: src/scene/arena.ts TUNNELS and END_FRAMES.court (the camera stands at centre
 * court facing north) and docs/specs/m3-n-court-nav.md Decisions 1 and 2: up looks at the Rafters, left is the
 * west tunnel (Walk of Fame), right is the east tunnel (Locker room), down is the south tunnel behind you
 * (Film room). Press room (north tunnel) and Shoot-around (the ball) are buttons only.
 */
export const COURT_DIRECTIONS: Readonly<Record<CourtDirection, RoomId>> = {
  up: 'education',
  left: 'projects',
  right: 'work',
  down: 'research',
};

export const COURT_KEYS: Readonly<Record<string, CourtDirection>> = {
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowDown: 'down',
};

const ARROWS: Record<CourtDirection, string> = { up: '\u2191', left: '\u2039', right: '\u203A', down: '\u2193' };
const KEY_OF: Record<CourtDirection, string> = { up: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown' };

export interface CourtMark {
  /** Decoration only; the jumbotron hides it from screen readers. */
  arrow: string;
  /** Goes in aria-keyshortcuts. Absent for the button-only rooms. */
  key?: string;
}

export const COURT_MARKS: Readonly<Record<RoomId, CourtMark>> = (() => {
  const marks: Record<string, CourtMark> = { press: { arrow: '\u25CF' }, personal: { arrow: '\u25CF' } };
  for (const direction of Object.keys(COURT_DIRECTIONS) as CourtDirection[]) {
    marks[COURT_DIRECTIONS[direction]] = { arrow: ARROWS[direction], key: KEY_OF[direction] };
  }
  return marks as Record<RoomId, CourtMark>;
})();

/** The hint is gone after this long, or after the first trip. */
export const HINT_MS = 5000;
export const HINT_TEXT = 'Swipe or use the arrow keys';
const TEXT_FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

export interface CourtNavDeps {
  /** #hall-stage: the swipe surface and the hint's parent. */
  stage: HTMLElement;
  /** The element that holds nav.jumbotron. */
  header: HTMLElement;
  setCourt(on: boolean): void;
  now?: () => number;
}

export interface CourtNav {
  sync(state: HallState, mode: Mode): void;
  destroy(): void;
}

export function createCourtNav({ stage, header, setCourt, now = () => performance.now() }: CourtNavDeps): CourtNav {
  let armed = false;
  let armedAt = 0;
  let hintShown = false;
  let hint: HTMLParagraphElement | null = null;
  let hintTimer: ReturnType<typeof setTimeout> | undefined;

  function hideHint(): void {
    clearTimeout(hintTimer);
    hint?.remove();
    hint = null;
  }

  function showHint(): void {
    if (hintShown) return;
    hintShown = true;
    hint = document.createElement('p');
    hint.className = 'court-hint';
    hint.textContent = HINT_TEXT;
    stage.append(hint);
    hintTimer = setTimeout(hideHint, HINT_MS);
  }

  /** The one way out of the court: the link's own click. */
  function go(direction: CourtDirection): boolean {
    if (!armed) return false;
    const room = COURT_DIRECTIONS[direction];
    const link = header.querySelector<HTMLAnchorElement>(`nav.jumbotron > a[data-room="${room}"]`);
    if (link === null) return false;
    hideHint();
    link.click();
    return true;
  }

  const swipe = createCourtSwipe({ surface: stage, onSwipe: go, now });

  const onKey = (event: KeyboardEvent): void => {
    if (!armed || event.defaultPrevented || event.repeat) return;
    const direction = COURT_KEYS[event.key];
    if (direction === undefined) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    // The press that skipped the reveal also reaches this listener; it must not travel.
    if (event.timeStamp > 0 && event.timeStamp < armedAt) return;
    if (event.target instanceof Element && event.target.closest(TEXT_FIELD) !== null) return;
    if (go(direction)) event.preventDefault();
  };
  document.addEventListener('keydown', onKey);

  return {
    sync(state, mode) {
      const on = state.name === 'court' && mode === 'motion';
      if (on === armed) return;
      armed = on;
      if (on) armedAt = now();
      setCourt(on);
      swipe.setEnabled(on);
      if (on) {
        showHint();
      } else {
        hideHint();
      }
    },
    destroy() {
      document.removeEventListener('keydown', onKey);
      swipe.dispose();
      hideHint();
      setCourt(false);
      armed = false;
    },
  };
}
