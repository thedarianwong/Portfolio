// The jumbotron nav (FR-9, ADR-002 "Jumbotron nav"). The prerendered `nav.jumbotron` is the truth.
// Motion mode collapses it to a top-centre button; simple mode leaves it as a static nav.
import type { Mode, Palettes, RoomId } from '../types';
import { COURT_MARKS } from './courtNav';

export interface Jumbotron {
  /** Re-reads the bar after it was replaced or the page changed. */
  refresh(): void;
  setMode(mode: Mode): void;
  /** Court layout (M3-N): the links are spread around the screen and the collapsed menu button is hidden. */
  setCourt(on: boolean): void;
  isOpen(): boolean;
  /** The collapsed button, for focus return. Null in simple mode. */
  button(): HTMLButtonElement | null;
}

export function createJumbotron(header: HTMLElement, palettes: Palettes, initial: Mode, signal?: AbortSignal): Jumbotron {
  let mode = initial;
  let open = false;
  let court = false;

  const nav = () => header.querySelector<HTMLElement>('nav.jumbotron');
  const button = () => nav()?.querySelector<HTMLButtonElement>(':scope > .jumbo-btn') ?? null;

  function setOpen(next: boolean, returnFocus: boolean): void {
    open = next;
    const el = nav();
    const btn = button();
    if (el === null) return;
    if (next) el.dataset['open'] = '';
    else delete el.dataset['open'];
    btn?.setAttribute('aria-expanded', String(next));
    if (!next && returnFocus) btn?.focus();
  }

  /** Applies the court layout to the nav that is in the DOM now. Safe to run again. */
  function applyCourt(): void {
    const el = nav();
    if (el === null) return;
    const on = court && mode === 'motion';
    const wasCourt = el.dataset['layout'] === 'court';
    if (on) el.dataset['layout'] = 'court';
    else delete el.dataset['layout'];
    const btn = button();
    if (btn !== null) btn.hidden = on;
    // A court link that had focus is about to be hidden with the collapsed list: keep focus in the nav.
    if (wasCourt && !on && btn !== null && el.contains(document.activeElement) && document.activeElement !== btn) btn.focus();
    for (const link of el.querySelectorAll<HTMLAnchorElement>(':scope > a[data-room]')) {
      link.querySelector('.court-arrow')?.remove();
      link.removeAttribute('aria-keyshortcuts');
      if (!on) continue;
      const mark = COURT_MARKS[link.dataset['room'] as RoomId];
      if (mark === undefined) continue;
      const arrow = document.createElement('span');
      arrow.className = 'court-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = mark.arrow;
      link.prepend(arrow);
      if (mark.key !== undefined) link.setAttribute('aria-keyshortcuts', mark.key);
    }
    if (on) setOpen(false, false);
  }

  function refresh(): void {
    const el = nav();
    if (el === null) return;
    el.id = 'hall-jumbotron';

    let place = 'Court';
    for (const link of el.querySelectorAll<HTMLAnchorElement>(':scope > a')) {
      const room = link.dataset['room'] as RoomId | undefined;
      const palette = room === undefined ? undefined : palettes[room];
      if (palette !== undefined) link.style.setProperty('--room-field', palette.field);
      link.querySelector('.here')?.remove();
      if (link.hasAttribute('aria-current')) {
        place = link.querySelector('.sign')?.textContent ?? place;
        const here = document.createElement('span');
        here.className = 'here';
        here.textContent = 'You are here';
        link.append(here);
      }
    }

    let btn = button();
    if (mode === 'simple') {
      btn?.remove();
      delete el.dataset['open'];
      open = false;
      applyCourt();
      return;
    }
    if (btn === null) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hall-btn jumbo-btn';
      btn.setAttribute('aria-controls', el.id);
      btn.addEventListener('click', () => setOpen(!open, false));
      el.prepend(btn);
    }
    btn.innerHTML = '';
    const prefix = document.createElement('span');
    prefix.className = 'sr-only';
    prefix.textContent = 'Hall menu: ';
    const label = document.createElement('span');
    label.textContent = place;
    btn.append(prefix, label);
    // A link that was just used is about to be hidden with the collapsed list: keep focus on the button.
    const focusWasInside = open && el.contains(document.activeElement) && document.activeElement !== btn;
    setOpen(false, focusWasInside);
    applyCourt();
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open && !event.defaultPrevented) {
      event.preventDefault();
      setOpen(false, true);
    }
  }, { signal });
  document.addEventListener('click', (event) => {
    const el = nav();
    if (!open || el === null || !(event.target instanceof Node)) return;
    if (!el.contains(event.target)) setOpen(false, false);
  }, { signal });

  return {
    refresh,
    setMode(next) {
      mode = next;
      refresh();
    },
    setCourt(on) {
      court = on;
      applyCourt();
    },
    isOpen: () => open,
    button,
  };
}
