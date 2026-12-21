// mountUi: the HTML layer. It enhances the prerendered shell (#hall-bar, #hall-stage, main#simple),
// follows the machine, and owns the motion toggle and the simple-mode fallback (FR-16, FR-17, FR-19).
import './tokens.css';
import './hall.css';
import { initialMode, readStoredMode, storeMode } from '../state/mode';
import { normalizePath, pathFor, stateFor } from '../state/router';
import type { EventBus, HallContent, HallMachine, HallState, Mode } from '../types';
import { enhanceChips } from './chips';
import { createJumbotron } from './jumbotron';
import { createPanel } from './panel';
import { createSkip } from './skip';
import { applyMode, applyRoom, focusHeading, renderMain } from './simple';
import { createToggle } from './toggles';

export interface UiDeps {
  bus: EventBus;
  machine: HallMachine;
  content: HallContent;
  /** Overrides the detected mode. Tests and the harness use it; main.ts normally leaves it out. */
  mode?: Mode;
}

export interface Ui {
  /** Removes the document listeners and the machine subscription (tests, hot reload). */
  destroy(): void;
  mode(): Mode;
  /** FR-19: no usable renderer. Shows the note in a status region and switches to simple mode. */
  fallbackToSimple(note: string): void;
}

function required<T extends HTMLElement>(selector: string, make: () => T, place: (el: T) => void): T {
  const found = document.querySelector<T>(selector);
  if (found !== null) return found;
  const el = make();
  place(el);
  return el;
}

export function mountUi({ bus, machine, content, mode: forced }: UiDeps): Ui {
  const root = document.documentElement;
  const body = document.body;

  let mode: Mode =
    forced ??
    initialMode({
      search: window.location.search,
      reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
      stored: readStoredMode(),
    });

  const header = required(
    '#hall-bar',
    () => Object.assign(document.createElement('header'), { id: 'hall-bar' }),
    (el) => body.prepend(el),
  );
  const stage = required(
    '#hall-stage',
    () => Object.assign(document.createElement('div'), { id: 'hall-stage' }),
    (el) => header.after(el),
  );
  const main = required(
    '#simple',
    () => Object.assign(document.createElement('main'), { id: 'simple' }),
    (el) => stage.after(el),
  );
  main.tabIndex = -1;

  const note = document.createElement('p');
  note.className = 'hall-note';
  note.setAttribute('role', 'status');
  header.after(note);

  const life = new AbortController();
  const jumbotron = createJumbotron(header, content.palettes, mode, life.signal);
  const toggle = createToggle((next) => setMode(next, true), mode);
  const panel = createPanel(main, machine, life.signal);
  const skip = createSkip(machine);

  let seq = 0;
  let barKey: string | null = null;
  let quiet = false;

  /** The route to show. On the first load it is the URL's own page, so the prerendered DOM stays. */
  function routeFor(state: HallState, initial: boolean): string {
    if (initial) {
      const here = normalizePath(window.location.pathname);
      const landed = stateFor(here, mode, content);
      if (landed !== null && landed.name === state.name) return here;
    }
    return pathFor(state);
  }

  async function render(state: HallState, initial: boolean, moveFocus: boolean): Promise<void> {
    const mine = ++seq;
    root.dataset['phase'] = state.name === 'frontDoor' || state.name === 'reveal' ? 'intro' : 'hall';
    skip.sync(state, mode);

    const route = routeFor(state, initial);
    const page = await content.page(route);
    if (mine !== seq || page === null) return;

    applyRoom(body, page.room, content.palettes);

    if (barKey === null && header.querySelector('nav.jumbotron') !== null) {
      barKey = page.bar; // prerendered by the same renderer
    } else if (barKey !== page.bar) {
      header.innerHTML = page.bar;
      barKey = page.bar;
    }
    enhanceChips(header);
    jumbotron.refresh();
    let controls = header.querySelector('.hall-controls');
    if (controls === null) {
      controls = document.createElement('div');
      controls.className = 'hall-controls';
      header.append(controls);
    }
    toggle.attach(controls);

    renderMain(main, page);
    panel.update({ state, mode, route: page.route, initial });
    if (mode === 'simple' && moveFocus && !initial) focusHeading(main);
  }

  function setMode(next: Mode, remember: boolean): void {
    if (next === mode) return;
    mode = next;
    if (remember) storeMode(next);
    applyMode(root, stage, mode);
    toggle.sync(mode);
    jumbotron.setMode(mode);
    quiet = true;
    try {
      machine.send({ type: 'SET_MODE', mode });
    } finally {
      quiet = false;
    }
    bus.emit('mode:changed', { mode });
    void render(machine.state(), false, false);
  }

  const unsubscribe = machine.subscribe((next) => {
    void render(next, false, !quiet);
  });

  applyMode(root, stage, mode);
  void render(machine.state(), true, false);

  return {
    destroy() {
      life.abort();
      unsubscribe();
    },
    mode: () => mode,
    fallbackToSimple(text) {
      note.textContent = text;
      setMode('simple', false);
    },
  };
}
