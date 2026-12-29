// Court controls (M5-C): the round court is looked around, not travelled. Turning itself (swipe, drag, arrow keys,
// look buttons) is src/ui/roomTurn.ts; this file is what the court adds around it. It marks the faced tunnel in the
// jumbotron's own links (the desktop row, and the phone menu), turns to a tunnel when Tab lands on its button, says
// "Facing Locker Room" once a turn settles, shows the one-time hint and drives the mini map. Every way into a room
// is still the link's own click, which the router turns into PICK(room). No new event, no new route.
import type { HallState, Mode, Palettes, RoomId, RoomTurnView, RoomViewDeps } from '../types';
import { createCourtMap, type CourtMap } from './courtMap';

/** The hint is gone after this long, after the first turn, or after the first trip. */
export const HINT_MS = 5000;
export const HINT_TOUCH = 'Swipe to look around';
export const HINT_MOUSE = 'Drag or use the arrow keys to look around';
export const FACING_MARK = 'Facing';

const ROOMS: readonly RoomId[] = ['projects', 'work', 'research', 'education', 'personal', 'press'];
const isRoom = (id: string | null | undefined): id is RoomId => id !== null && id !== undefined && (ROOMS as readonly string[]).includes(id);

export interface CourtNavDeps {
  /** #hall-stage: the hint's, the status's and the map's parent. */
  stage: HTMLElement;
  /** The element that holds nav.jumbotron. */
  header: HTMLElement;
  palettes: Palettes;
  onTurn: RoomViewDeps['onTurn'];
  setCourt(on: boolean): void;
}

export interface CourtNav {
  sync(state: HallState, mode: Mode): void;
  /** Applies the faced-tunnel mark to the nav that is in the DOM now. Safe to run again. */
  refresh(): void;
  /** The turning view main.ts sends; only read on the court. */
  setView(view: RoomTurnView | null): void;
  setHeading(degrees: number | null): void;
  /** A panel is open: the map hides. */
  setCovered(covered: boolean): void;
  destroy(): void;
}

export function createCourtNav({ stage, header, palettes, onTurn, setCourt }: CourtNavDeps): CourtNav {
  const map: CourtMap = createCourtMap({ stage, palettes });
  let armed = false;
  let covered = false;
  let view: RoomTurnView | null = null;
  let hintShown = false;
  let hint: HTMLParagraphElement | null = null;
  let hintTimer: ReturnType<typeof setTimeout> | undefined;
  let hintStart: number | null = null;
  let announced: string | null | undefined;
  let status: HTMLParagraphElement | null = null;
  /** True only between a Tab key press and the next press of any kind: focus from that key is a request to look. */
  let tabbing = false;

  const nav = () => header.querySelector<HTMLElement>('nav.jumbotron');
  const faced = (): string | null => (view === null ? null : (view.stops[view.current] ?? null));
  const nameOf = (room: string): string =>
    nav()?.querySelector(`:scope > a[data-room="${room}"] .sign`)?.textContent?.trim() || room;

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
    const touch = window.matchMedia?.('(pointer: coarse)').matches === true;
    hint.textContent = touch ? HINT_TOUCH : HINT_MOUSE;
    stage.append(hint);
    hintStart = null;
    hintTimer = setTimeout(hideHint, HINT_MS);
  }

  function mark(): void {
    const el = nav();
    if (el === null) return;
    const room = armed ? faced() : null;
    for (const link of el.querySelectorAll<HTMLAnchorElement>(':scope > a[data-room]')) {
      const on = isRoom(room) && link.dataset['room'] === room;
      link.querySelector('.court-facing')?.remove();
      if (on) {
        link.dataset['facing'] = 'true';
        const tag = document.createElement('span');
        tag.className = 'court-facing';
        tag.setAttribute('aria-hidden', 'true');
        tag.textContent = FACING_MARK;
        link.append(tag);
      } else {
        delete link.dataset['facing'];
      }
    }
    map.setFacing(isRoom(room) ? room : null);
  }

  function announce(): void {
    if (!armed || view === null || view.turning) return;
    const stop = faced();
    if (stop === announced) return;
    const first = announced === undefined;
    announced = stop;
    // Arriving at the hoop (after the reveal, a skip or a link) is not news; arriving at a tunnel (Back to court) is.
    if (first && stop === null) return;
    if (status === null) {
      status = document.createElement('p');
      status.className = 'sr-only';
      status.setAttribute('role', 'status');
      stage.append(status);
    }
    status.textContent = stop === null ? 'Facing the hoop' : `Facing ${nameOf(stop)}`;
  }

  function update(): void {
    mark();
    announce();
    if (hint !== null && view !== null) {
      hintStart ??= view.current;
      if (view.turning || view.current !== hintStart) hideHint();
    }
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    tabbing = event.key === 'Tab';
  };
  const onPress = (): void => {
    tabbing = false;
  };
  // Tab onto a tunnel's button in the desktop row turns to it; the two rooms with no tunnel face the hoop. Focus from a
  // press, a script or a menu does not turn. In the phone menu the list is open (data-open), and Tab only moves.
  const onFocus = (event: FocusEvent): void => {
    if (!armed || !tabbing || view === null) return;
    const el = nav();
    if (el === null || el.hasAttribute('data-open') || !(event.target instanceof HTMLAnchorElement)) return;
    const room = event.target.dataset['room'];
    if (!isRoom(room) || event.target.parentElement !== el) return;
    const stop = faced();
    const target = view.stops.includes(room) ? room : null;
    // A room with no stop of its own goes to the hoop, which has none either: say so by the room's id.
    if (target !== null ? stop === target : stop === null) return;
    onTurn({ id: room });
  };
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('pointerdown', onPress, true);
  document.addEventListener('focusin', onFocus);

  return {
    sync(state, mode) {
      const on = state.name === 'court' && mode === 'motion';
      if (on === armed) return;
      armed = on;
      setCourt(on);
      map.setVisible(on && !covered);
      if (on) {
        announced = undefined;
        showHint();
      } else {
        hideHint();
        status?.remove();
        status = null;
      }
      update();
    },
    refresh: mark,
    setView(next) {
      view = next;
      update();
    },
    setHeading(degrees) {
      map.setHeading(degrees);
    },
    setCovered(next) {
      covered = next;
      map.setVisible(armed && !covered);
    },
    destroy() {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('pointerdown', onPress, true);
      document.removeEventListener('focusin', onFocus);
      hideHint();
      status?.remove();
      map.destroy();
      setCourt(false);
      armed = false;
    },
  };
}
