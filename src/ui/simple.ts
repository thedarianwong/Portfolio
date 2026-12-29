// Simple mode and the room look (FR-16, ADR-002 "Simple mode"). Same content, same URLs, no canvas.
import type { Mode, PageHtml, Palettes, PlaceId } from '../types';
import { enhanceChips } from './chips';
import { enhanceFacts } from './facts';

/** Sets html[data-mode] and shows or hides the stage. */
export function applyMode(root: HTMLElement, stage: HTMLElement | null, mode: Mode): void {
  root.dataset['mode'] = mode;
  if (stage !== null) stage.hidden = mode === 'simple';
}

/** The room's colour comes from content.palettes through two custom properties, never from CSS hexes. */
export function applyRoom(body: HTMLElement, place: PlaceId, palettes: Palettes): void {
  body.dataset['room'] = place;
  const palette = palettes[place];
  body.style.setProperty('--room-field', palette.field);
  body.style.setProperty('--room-accent', palette.accent);
}

/**
 * Puts the page in `main#simple`. The prerendered DOM stays when its route already matches, so a first
 * load does not re-render or shift. Returns true when the DOM was replaced.
 */
export function renderMain(main: HTMLElement, page: PageHtml): boolean {
  let replaced = false;
  if (main.dataset['route'] !== page.route) {
    main.innerHTML = page.body;
    main.dataset['route'] = page.route;
    replaced = true;
  }
  main.dataset['room'] = page.room;
  enhanceChips(main);
  enhanceFacts(main);
  return replaced;
}

export function focusHeading(main: HTMLElement, preventScroll = false): void {
  const heading = main.querySelector('h1');
  if (heading === null) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll });
}
