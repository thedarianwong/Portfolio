// Exhibit panels (FR-13, FR-14). In motion mode `main#simple` is the panel: a right sheet on desktop, a
// bottom sheet in portrait, so content never appears twice. It is real HTML: selectable, focusable.
// Exhibit, category, press and personal states open it. The other rooms get an "In this room" button.
import type { HallMachine, HallState, Mode } from '../types';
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

/** Rooms that have no exhibit list to browse: their page is the panel. */
const PANEL_ROOMS: readonly string[] = ['press', 'personal'];

export function isPanelState(state: HallState): boolean {
  if (state.name === 'exhibit') return true;
  return state.name === 'room' && (state.category !== undefined || PANEL_ROOMS.includes(state.room));
}

function isBrowsable(state: HallState): boolean {
  return state.name === 'room' && !isPanelState(state);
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
  closeBtn.className = 'hall-btn panel-close';
  closeBtn.innerHTML =
    '<span>Close</span><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
  closeBtn.hidden = true;

  const listBtn = document.createElement('button');
  listBtn.type = 'button';
  listBtn.className = 'hall-btn room-list-btn';
  listBtn.textContent = 'In this room';
  listBtn.hidden = true;
  listBtn.setAttribute('aria-controls', main.id || 'simple');

  main.before(closeBtn);
  main.after(listBtn);

  let last: PanelInput | null = null;
  let listOpen = false;
  let wasOpen = false;
  let lastRoute = '';
  let lastKey = '';
  let trigger: HTMLElement | null = null;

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
    const text = main.querySelector('h1')?.textContent?.trim() || 'Hall of Fame';
    if (title === null) {
      title = document.createElement('h1');
      title.className = 'sr-only';
      main.before(title);
    }
    title.textContent = text;
  }

  function render(input: PanelInput): void {
    last = input;
    const { state, mode, route, initial } = input;

    if (mode === 'simple') {
      main.hidden = false;
      syncSkipLink();
      delete main.dataset['panel'];
      closeBtn.hidden = true;
      listBtn.hidden = true;
      wasOpen = false;
      listOpen = false;
      lastKey = '';
      lastRoute = route;
      onOpenChange?.(false);
      return;
    }

    const key = JSON.stringify(state);
    if (key !== lastKey) listOpen = false;
    lastKey = key;

    const open = isPanelState(state) || (isBrowsable(state) && listOpen);
    if (open && !wasOpen) {
      const active = document.activeElement;
      trigger = active instanceof HTMLElement && active !== document.body && !main.contains(active) ? active : null;
    }

    main.hidden = !open;
    syncSkipLink();
    main.dataset['panel'] = open ? 'open' : 'closed';
    closeBtn.hidden = !open;
    listBtn.hidden = !(isBrowsable(state) && !open);
    onOpenChange?.(open);

    if (open && !initial && (!wasOpen || route !== lastRoute)) {
      focusHeading(main);
    } else if (!open && wasOpen) {
      const back = trigger !== null && trigger.isConnected && !trigger.hidden ? trigger : listBtn;
      if (!back.hidden) back.focus();
      trigger = null;
    }
    wasOpen = open;
    lastRoute = route;
  }

  function close(): void {
    if (last === null) return;
    if (isPanelState(last.state)) {
      machine.send({ type: 'CLOSE' });
    } else {
      listOpen = false;
      render(last);
    }
  }

  closeBtn.addEventListener('click', close);
  listBtn.addEventListener('click', () => {
    if (last === null) return;
    listOpen = true;
    render(last);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && wasOpen && !event.defaultPrevented) {
      event.preventDefault();
      close();
    }
  }, { signal });

  return {
    update: render,
    isOpen: () => wasOpen,
    destroy() {
      closeBtn.remove();
      listBtn.remove();
      title?.remove();
      title = null;
      main.hidden = false;
      delete main.dataset['panel'];
      syncSkipLink();
    },
  };
}
