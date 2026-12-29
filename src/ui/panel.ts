// Exhibit panels (FR-13, FR-14, M5-D). In motion mode `main#simple` is the pop-up: one centred dialog over the room, so
// content never appears twice. It is real HTML: selectable, focusable. Exhibit and category states open it, and so does
// the "In this room" button every other room gets (the Shoot Around too: its places are links over the signs). The
// Press Conference shows its page's question block as a dock along the bottom (pressQuestion.ts) in the same frame.
//
// main#simple is the scroller, so the glowing bars and the dimmed room sit in elements round it:
//   div.hall-pop            fixed over the screen; centres the box (or docks it); holds the scrim
//     div.pop-scrim         the room, dimmed (and blurred where that is cheap); a tap on it closes
//     div.pop-box           the pop-up's own box: role=dialog, aria-modal, named by the page's h1
//       div.pop-frame       the glowing bars, outside the panel
//       button.panel-close  X, 44 px, before the text in Tab order
//       main#simple         the scroller; the box carries role=dialog, aria-modal, named by the h1
// In simple mode both divs are display:contents, so the page is the page it was: no dialog, no frame, no blur.
// While the dialog is open everything else on the page is inert and Tab wraps inside it; focus returns on close.
import type { HallMachine, HallState, Mode } from '../types';
import { createPressQuestion } from './pressQuestion';
import { focusHeading } from './simple';

export interface PanelInput {
  state: HallState;
  mode: Mode;
  /** The route whose HTML is now in `main`. */
  route: string;
  /** True for the first render of a page load: focus is left alone. */
  initial: boolean;
}

export interface Panel {
  /** Removes the buttons the panel added. */
  destroy(): void;
  update(input: PanelInput): void;
  isOpen(): boolean;
}

/** Rooms that have no exhibit list to browse and show their place first: their page is the panel. None now. */
const PANEL_ROOMS: readonly string[] = [];
/** The room whose question and answers dock along the bottom. */
const DOCK_ROOM = 'press';

export function isPanelState(state: HallState): boolean {
  if (state.name === 'exhibit') return true;
  return state.name === 'room' && (state.category !== undefined || PANEL_ROOMS.includes(state.room));
}

/** The Press Conference at rest: the page's question block shows along the bottom, the room above it. */
export function isDockState(state: HallState): boolean {
  return state.name === 'room' && state.room === DOCK_ROOM && state.category === undefined;
}

function isBrowsable(state: HallState): boolean {
  return state.name === 'room' && !isPanelState(state) && !isDockState(state);
}

export function createPanel(
  main: HTMLElement,
  machine: HallMachine,
  signal?: AbortSignal,
  /** Told whenever the panel opens or shuts, before focus moves back, so whatever sits behind it can hide first. */
  onOpenChange?: (open: boolean) => void,
): Panel {
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'panel-close';
  closeBtn.innerHTML =
    '<span class="sr-only">Close</span><svg viewBox="0 0 12 12" width="18" height="18" aria-hidden="true" focusable="false"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>';
  closeBtn.hidden = true;

  const listBtn = document.createElement('button');
  listBtn.type = 'button';
  listBtn.className = 'hall-btn room-list-btn';
  listBtn.textContent = 'In this room';
  listBtn.hidden = true;
  listBtn.setAttribute('aria-controls', main.id || 'simple');

  const question = createPressQuestion(main, signal);

  const wrap = document.createElement('div');
  wrap.className = 'hall-pop';
  wrap.dataset['pop'] = 'closed';
  const scrim = document.createElement('div');
  scrim.className = 'pop-scrim';
  scrim.setAttribute('aria-hidden', 'true');
  const box = document.createElement('div');
  box.className = 'pop-box';
  const frame = document.createElement('div');
  frame.className = 'pop-frame';
  frame.setAttribute('aria-hidden', 'true');
  main.before(wrap);
  box.append(frame, closeBtn, main);
  wrap.append(scrim, box);
  wrap.after(listBtn);
  const root = document.documentElement;

  let last: PanelInput | null = null;
  let listOpen = false;
  /** The "In this room" list has pushed a history entry, so the browser's back button can close it. */
  let listEntry = false;
  let wasOpen = false;
  let wasModal = false;
  let lastRoute = '';
  let lastKey = '';
  let trigger: HTMLElement | null = null;
  /** What was made inert while the dialog is open, so exactly that is restored. */
  let inerted: HTMLElement[] = [];

  /** The skip link targets main#simple, so it hides whenever main does. */
  function syncSkipLink(): void {
    const skip = document.querySelector<HTMLElement>('.skip-link');
    if (skip !== null) skip.hidden = main.hidden;
    syncTitle();
  }

  /**
   * While main is hidden (motion mode: front door, court, rooms) the page would have no h1. A clipped
   * copy of the page's own h1 stands in; it is not display:none and not focusable. When main shows, it goes.
   */
  let title: HTMLHeadingElement | null = null;
  function syncTitle(): void {
    if (!main.hidden) {
      title?.remove();
      title = null;
      return;
    }
    const text = main.querySelector('h1')?.textContent?.trim() || 'MyCareer';
    if (title === null) {
      title = document.createElement('h1');
      title.className = 'sr-only';
      wrap.before(title);
    }
    title.textContent = text;
  }

  /**
   * True dialog: role, aria-modal and a name that is the page's own h1 text (a label, not an id on the h1, so the page's
   * markup is left exactly as content made it). It sits on the box round main#simple, because a `main` may not take the
   * role. Off in simple mode and for the dock.
   */
  function syncDialog(modal: boolean): void {
    const name = main.querySelector('h1')?.textContent?.trim();
    if (modal && name) {
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', name);
    } else {
      box.removeAttribute('role');
      box.removeAttribute('aria-modal');
      box.removeAttribute('aria-label');
    }
  }

  /** Everything else on the page cannot be reached while the dialog is open (the top bar, the room, the labels). */
  function setInert(on: boolean): void {
    for (const el of inerted) el.removeAttribute('inert');
    inerted = [];
    if (!on) return;
    for (const child of [...document.body.children]) {
      if (!(child instanceof HTMLElement) || child === wrap || child.contains(wrap)) continue;
      if (['SCRIPT', 'STYLE', 'LINK'].includes(child.tagName) || child.hasAttribute('inert')) continue;
      child.setAttribute('inert', '');
      inerted.push(child);
    }
  }

  function focusables(): HTMLElement[] {
    const found = box.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]');
    return [...found].filter(
      (el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && el.closest('[hidden]') === null,
    );
  }

  function render(input: PanelInput): void {
    // Kept for later renders (the list button, Escape): by then the page load is over, so they are never "initial".
    last = { ...input, initial: false };
    const { state, mode, route, initial } = input;

    if (mode === 'simple') {
      question.sync(false);
      main.hidden = false;
      syncSkipLink();
      delete main.dataset['panel'];
      syncDialog(false);
      setInert(false);
      wrap.dataset['pop'] = 'closed';
      delete root.dataset['pop'];
      closeBtn.hidden = true;
      listBtn.hidden = true;
      wasOpen = false;
      wasModal = false;
      listOpen = false;
      listEntry = false;
      lastKey = '';
      lastRoute = route;
      onOpenChange?.(false);
      return;
    }

    const key = JSON.stringify(state);
    if (key !== lastKey) {
      listOpen = false;
      listEntry = false;
    }
    lastKey = key;

    const docked = isDockState(state);
    const open = isPanelState(state) || docked || (isBrowsable(state) && listOpen);
    const modal = open && !docked;
    if (open && !wasOpen) {
      const active = document.activeElement;
      trigger = active instanceof HTMLElement && active !== document.body && !main.contains(active) ? active : null;
    }

    main.hidden = !open;
    syncSkipLink();
    main.dataset['panel'] = docked ? 'dock' : open ? 'open' : 'closed';
    syncDialog(modal);
    wrap.dataset['pop'] = docked ? 'dock' : open ? 'open' : 'closed';
    if (open) root.dataset['pop'] = docked ? 'dock' : 'open';
    else delete root.dataset['pop'];
    if (modal && route !== lastRoute) main.scrollTop = 0;
    question.sync(docked);
    closeBtn.hidden = !modal;
    listBtn.hidden = !(isBrowsable(state) && !open);
    // Told first, so the frame links and the turning buttons hide before the dialog takes focus.
    onOpenChange?.(open);
    setInert(modal);

    if (open && (!wasOpen || route !== lastRoute) && (!initial || (modal && isHere()))) {
      // The dock puts focus on the first answer; with no answer to take it (the honest empty state) the heading does.
      if (!docked || !question.focusFirst()) focusHeading(main, true);
    } else if (!open && wasOpen) {
      const back = trigger !== null && trigger.isConnected && !trigger.hidden ? trigger : listBtn;
      if (!back.hidden) back.focus();
      trigger = null;
    }
    wasOpen = open;
    wasModal = modal;
    lastRoute = route;
  }

  /** A deep link opens the dialog with focus inside it, unless the visitor already put focus somewhere. */
  function isHere(): boolean {
    const active = document.activeElement;
    return active === null || active === document.body || active === document.documentElement;
  }

  function close(): void {
    if (last === null) return;
    if (isPanelState(last.state) || isDockState(last.state)) {
      machine.send({ type: 'CLOSE' });
    } else {
      closeList();
    }
  }

  function openList(): void {
    if (last === null) return;
    listOpen = true;
    try {
      window.history.pushState({ hallPop: 'list' }, '', window.location.href);
      listEntry = true;
    } catch {
      listEntry = false;
    }
    render(last);
  }

  /** Shuts the list; the history entry it pushed is taken off again so Back does not stand still once. */
  function closeList(): void {
    if (last === null) return;
    const entry = listEntry;
    listOpen = false;
    listEntry = false;
    render(last);
    if (entry) window.history.back();
  }

  closeBtn.addEventListener('click', close);
  scrim.addEventListener('click', close);
  listBtn.addEventListener('click', openList);
  // The browser's back button closes the list (the other pop-ups are states: Back moves the machine and the panel follows).
  window.addEventListener('popstate', () => {
    if (!listOpen || last === null) return;
    listOpen = false;
    listEntry = false;
    render(last);
  }, { signal });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && wasOpen && !event.defaultPrevented) {
      event.preventDefault();
      close();
      return;
    }
    // Tab wraps inside the dialog. (Everything else is inert, so this is the belt to inert's braces.)
    if (event.key !== 'Tab' || !wasModal || event.defaultPrevented) return;
    const items = focusables();
    const first = items[0];
    const lastItem = items[items.length - 1];
    if (first === undefined || lastItem === undefined) {
      event.preventDefault();
      main.focus({ preventScroll: true });
      return;
    }
    const active = document.activeElement;
    if (!(active instanceof Node) || !box.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? lastItem : first).focus({ preventScroll: true });
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      lastItem.focus({ preventScroll: true });
    } else if (!event.shiftKey && active === lastItem) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    } else if (items.indexOf(active as HTMLElement) === -1 && !event.shiftKey && !items.some((el) => active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      // On the heading with nothing after it: wrap.
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }, { signal });

  return {
    update: render,
    isOpen: () => wasOpen,
    destroy() {
      setInert(false);
      delete root.dataset['pop'];
      closeBtn.remove();
      listBtn.remove();
      title?.remove();
      title = null;
      main.hidden = false;
      delete main.dataset['panel'];
      syncDialog(false);
      wrap.replaceWith(main);
      syncSkipLink();
    },
  };
}
