// mountUi: the HTML layer. It enhances the prerendered shell (#hall-bar, #hall-stage, main#simple),
// follows the machine, and owns the motion toggle and the simple-mode fallback (FR-16, FR-17, FR-19).
import './tokens.css';
import './hall.css';
import './buttons.css';
import './rooms/projects.css';
import './popup.css';
import { initialMode, readStoredMode, storeMode } from '../state/mode';
import { normalizePath, pathFor, stateFor } from '../state/router';
import type {
  EventBus,
  HallContent,
  HallMachine,
  HallState,
  Mode,
  RoomId,
  RoomLabelSpot,
  RoomTurnView,
  RoomViewDeps,
  RoomViewUi,
  ScreenRect,
  CourtViewUi,
} from '../types';
import { enhanceChips } from './chips';
import { createCourtNav } from './courtNav';
import type { FrameLabels, FrameLink } from './frameLabels';
import { createJumbotron } from './jumbotron';
import type { RoomLabels } from './roomLabels';
import type { RoomTurn } from './roomTurn';
import { createPanel } from './panel';
import { createRoomTitle } from './roomTitle';
import { createMute } from './mute';
import { createShotControls, type ShotControls } from './shotControls';
import { createSkip } from './skip';
import { applyMode, applyRoom, focusHeading, renderMain } from './simple';
import { createToggle } from './toggles';

export interface UiDeps extends Partial<RoomViewDeps> {
  bus: EventBus;
  machine: HallMachine;
  content: HallContent;
  /** Overrides the detected mode. Tests and the harness use it; main.ts normally leaves it out. */
  mode?: Mode;
  /** Receives the mute choice. Without it the choice is still remembered for the visit. */
  audio?: { setMuted(muted: boolean): void };
}

export interface Ui extends RoomViewUi, CourtViewUi {
  /** The front-door HTML layer; the lead feeds `control` to createShotInput and calls bindInput. */
  shotControls: ShotControls;
  /** Removes the document listeners and the machine subscription (tests, hot reload). */
  destroy(): void;
  mode(): Mode;
  /**
   * M4-3: over each frame, an invisible link named for it (the icon and name are painted in the 3D frame; no heading
   * is drawn over the room, M5-D). Pass the frames' screen rects in the order Real Consumers, Data, Software
   * (SceneApi.screenRect), or null to remove them.
   */
  placeFrameLabels(rects: readonly ScreenRect[] | null): void;
  /** FR-19: no usable renderer. Shows the note in a status region and switches to simple mode. */
  fallbackToSimple(note: string): void;
}

/** The Hall of Fame's own "Frames" list: names and links, in the page's order. */
async function loadFrames(content: HallContent): Promise<FrameLink[]> {
  const page = await content.page('/projects');
  if (page === null) return [];
  const doc = document.createElement('div');
  doc.innerHTML = page.body;
  return [...doc.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Frames"] a')].map((a) => ({
    name: a.textContent?.trim() ?? '',
    href: a.getAttribute('href') ?? '',
  }));
}

/** Used when main.ts passes no `walkRooms`: only the Hall of Fame has a real walk-in (M4). */
const DEFAULT_WALK_ROOMS: readonly RoomId[] = ['projects'];

/** A room's own stylesheet loads the first time the visitor is in that room (ADR-004); the rest never download it. */
const THEMES: Partial<Record<string, () => Promise<unknown>>> = {
  work: () => import('./rooms/work.css'),
  research: () => import('./rooms/research.css'),
  press: () => import('./rooms/press.css'),
};
function loadTheme(place: string): void {
  void THEMES[place]?.().catch(() => undefined);
}

function required<T extends HTMLElement>(selector: string, make: () => T, place: (el: T) => void): T {
  const found = document.querySelector<T>(selector);
  if (found !== null) return found;
  const el = make();
  place(el);
  return el;
}

export function mountUi({ bus, machine, content, mode: forced, audio, walkRooms = DEFAULT_WALK_ROOMS, onTurn }: UiDeps): Ui {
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
  // The pop-up blurs the room only where that is cheap: the low tier dims it and nothing more (popup.css reads this).
  const offTier = bus.on('quality:changed', ({ tier }) => {
    root.dataset['tier'] = tier;
  });
  const jumbotron = createJumbotron(header, content.palettes, mode, life.signal);
  const toggle = createToggle((next) => setMode(next, true), mode);
  const panel = createPanel(main, machine, life.signal, (open) => {
    // The frame names hide (and leave the Tab order) before the panel moves focus, and show again after.
    covered = open;
    frameLabels?.setCovered(open);
    roomLabels?.setCovered(open);
    roomTurn?.setCovered(open);
    courtNav.setCovered(open);
  });
  const shotControls = createShotControls({ bus });
  const skip = createSkip(machine);
  const turnTo: RoomViewDeps['onTurn'] = (goal) => onTurn?.(goal);
  const roomTitle = createRoomTitle(stage);
  const courtNav = createCourtNav({
    stage,
    header,
    palettes: content.palettes,
    onTurn: turnTo,
    setCourt: (on) => jumbotron.setCourt(on),
  });
  // The labels are for the Hall of Fame only, so their code loads on first use (a failure leaves them out).
  let frameLabels: FrameLabels | null = null;
  let frameLabelsLoading: Promise<void> | null = null;
  let wantedRects: readonly ScreenRect[] | null = null;
  let covered = false;
  let wantedFocus = false;
  function withFrameLabels(): void {
    if (frameLabels !== null || frameLabelsLoading !== null) return;
    frameLabelsLoading = import('./frameLabels')
      .then((m) => {
        frameLabels = m.createFrameLabels({ stage, loadFrames: () => loadFrames(content) });
        frameLabels.setCovered(covered);
        frameLabels.place(mode === 'motion' ? wantedRects : null, wantedFocus);
      })
      .catch(() => {
        frameLabelsLoading = null;
      });
  }
  // Room labels and the turning controls (M5) work the same way: nothing loads until a room asks for them.
  let roomLabels: RoomLabels | null = null;
  let roomTurn: RoomTurn | null = null;
  let roomViewLoading: Promise<void> | null = null;
  let wantedSpots: readonly RoomLabelSpot[] | null = null;
  let wantedTurn: RoomTurnView | null = null;
  let wantedRoomFocus = false;
  function syncRoomView(): void {
    const on = mode === 'motion';
    roomLabels?.setCovered(covered);
    roomLabels?.setTurn(on ? wantedTurn : null);
    roomLabels?.place(on ? wantedSpots : null, wantedRoomFocus);
    roomTurn?.setCovered(covered);
    roomTurn?.setView(on ? wantedTurn : null, wantedRoomFocus);
  }
  function withRoomView(): void {
    if (roomViewLoading !== null) return;
    roomViewLoading = Promise.all([import('./roomLabels'), import('./roomTurn')])
      .then(([labels, turn]) => {
        roomLabels = labels.createRoomLabels({ stage, exhibits: content.exhibits, onTurn: turnTo });
        roomTurn = turn.createRoomTurn({ stage, onTurn: turnTo });
        syncRoomView();
      })
      .catch(() => {
        roomViewLoading = null;
      });
  }
  const mute = createMute({ onChange: (muted) => audio?.setMuted(muted) });

  let seq = 0;
  let afterWalk = false;
  /** The room whose walk-in this visit last stood in (during it or after it), so `interrupted` names it. */
  let lastWalkRoom: RoomId | null = null;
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

  /**
   * Brings the bar to the new page's markup without replacing nodes the visitor may be focused on:
   * Back to court is added or removed, and each sign copies its aria-current. Falls back to a full
   * replace when the bar has no nav yet.
   */
  function syncBar(html: string): void {
    const next = document.createElement('div');
    next.innerHTML = html;
    const nav = header.querySelector('nav.jumbotron');
    const nextNav = next.querySelector('nav.jumbotron');
    if (nav === null || nextNav === null) {
      header.innerHTML = html;
      return;
    }
    const back = header.querySelector('.back-to-court');
    const nextBack = next.querySelector('.back-to-court');
    if (nextBack === null) back?.remove();
    else if (back === null) header.prepend(nextBack);
    for (const link of nextNav.querySelectorAll<HTMLAnchorElement>(':scope > a')) {
      const mine = nav.querySelector<HTMLAnchorElement>(`:scope > a[data-room="${link.dataset['room'] ?? ''}"]`);
      if (mine === null) continue;
      const current = link.getAttribute('aria-current');
      if (current === null) mine.removeAttribute('aria-current');
      else mine.setAttribute('aria-current', current);
    }
  }

  /** Enhances the bar that is in the DOM now and puts the motion toggle in it. Safe to run again. */
  function mountBar(): void {
    enhanceChips(header);
    jumbotron.refresh();
    let controls = header.querySelector('.hall-controls');
    if (controls === null) {
      controls = document.createElement('div');
      controls.className = 'hall-controls';
      header.append(controls);
    }
    toggle.attach(controls);
    mute.attach(controls);
    courtNav.refresh();
  }

  async function render(state: HallState, initial: boolean, moveFocus: boolean): Promise<void> {
    const mine = ++seq;
    root.dataset['phase'] = state.name === 'frontDoor' || state.name === 'reveal' ? 'intro' : 'hall';
    skip.sync(state, mode);
    shotControls.sync(state, mode);
    courtNav.sync(state, mode);
    // A walk-in shows only Skip, Motion and Sound; focus starts on Skip. Only the Hall of Fame has a real
    // walk-in so far: the other rooms end at once, so they keep the Hall menu button as before.
    const walking = state.name === 'walkIn' && mode === 'motion';
    const realWalk = walking && walkRooms.includes(state.room);
    if (realWalk) {
      root.dataset['walk'] = 'on';
      afterWalk = true;
      if (!initial) skip.el.focus({ preventScroll: true });
    } else {
      delete root.dataset['walk'];
      if (walking && !initial) header.querySelector<HTMLElement>('.jumbo-btn')?.focus({ preventScroll: true });
    }
    // Leaving a room with a real walk-in (back to the court, or another room) cuts its walk-in sound's tail.
    const inRoom = state.name === 'room' || state.name === 'exhibit' || state.name === 'walkIn';
    const walkRoom = inRoom && walkRooms.includes(state.room) ? state.room : null;
    if (lastWalkRoom !== null && walkRoom !== lastWalkRoom) {
      bus.emit('walkin:beat', { room: lastWalkRoom, beat: 'interrupted', skipped: true });
      afterWalk = false;
    }
    lastWalkRoom = walkRoom;

    const route = routeFor(state, initial);
    const page = await content.page(route);
    if (mine !== seq || page === null) return;

    applyRoom(body, page.room, content.palettes);
    roomTitle.sync(state, mode, page.room);
    loadTheme(page.room);

    if (barKey === null && header.querySelector('nav.jumbotron') !== null) {
      barKey = page.bar; // prerendered by the same renderer
    } else if (barKey !== page.bar) {
      syncBar(page.bar);
      barKey = page.bar;
    }
    mountBar();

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
    courtNav.sync(machine.state(), mode);
    quiet = true;
    try {
      machine.send({ type: 'SET_MODE', mode });
    } finally {
      quiet = false;
    }
    bus.emit('mode:changed', { mode });
    syncRoomView();
    void render(machine.state(), false, false);
  }

  const unsubscribe = machine.subscribe((next) => {
    void render(next, false, !quiet);
  });

  // Which kind of input came last, so a focus move the page makes shows no ring after a mouse or a touch.
  const markInput = (kind: string) => () => {
    root.dataset['input'] = kind;
  };
  document.addEventListener('pointerdown', markInput('pointer'), { capture: true, signal: life.signal });
  document.addEventListener('keydown', markInput('keys'), { capture: true, signal: life.signal });

  applyMode(root, stage, mode);
  // Early Tab: the bar controls (Back to court, Hall menu, Motion toggle) exist before the first await.
  mountBar();
  const first = machine.state();
  skip.sync(first, mode);
  shotControls.sync(first, mode);
  courtNav.sync(first, mode);
  panel.update({ state: first, mode, route: routeFor(first, true), initial: true });
  void render(machine.state(), true, false);

  return {
    shotControls,
    destroy() {
      life.abort();
      offTier();
      unsubscribe();
      panel.destroy();
      skip.destroy();
      frameLabels?.destroy();
      roomLabels?.destroy();
      roomTurn?.destroy();
      courtNav.destroy();
      roomTitle.destroy();
      shotControls.destroy();
      mute.destroy();
      toggle.destroy();
      note.remove();
    },
    mode: () => mode,
    placeFrameLabels(rects) {
      wantedRects = rects;
      wantedFocus = rects !== null && afterWalk;
      if (frameLabels !== null) frameLabels.place(mode === 'motion' ? rects : null, wantedFocus);
      else if (rects !== null) withFrameLabels();
    },
    placeRoomLabels(spots) {
      wantedSpots = spots;
      wantedRoomFocus = spots !== null && afterWalk;
      if (roomLabels !== null) syncRoomView();
      else if (spots !== null) withRoomView();
    },
    setHeading(degrees) {
      courtNav.setHeading(degrees);
    },
    setRoomTurn(view) {
      courtNav.setView(view);
      wantedTurn = view;
      wantedRoomFocus = view !== null && afterWalk;
      if (roomTurn !== null) syncRoomView();
      else if (view !== null) withRoomView();
    },
    fallbackToSimple(text) {
      note.textContent = text;
      setMode('simple', false);
    },
  };
}
