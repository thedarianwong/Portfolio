// Entry point: the lead wires the lanes together here (M2 wiring, docs/specs/m2-b-ui.md).
// Eager: bus, content index, machine, router and the HTML layer. Lazy: the 3D scene (three.js),
// imported after first paint in motion mode only, so the front door stays inside the JS budget.
import { createContent } from './data/content';
import { createBus } from './state/events';
import { createMachine } from './state/machine';
import { initialMode, readStoredMode } from './state/mode';
import { normalizePath, startRouter } from './state/router';
import type { HallDebug, HallState, PlaceId, SceneApi } from './types';
import { mountUi } from './ui';

const UNSUPPORTED_NOTE =
  "This browser can't show the 3D hall, so you're seeing the simple version. Everything is here.";

const bus = createBus();
const content = createContent();
const mode = initialMode({
  search: window.location.search,
  reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  stored: readStoredMode(),
});

// Listeners first: the machine announces the initial room or exhibit when it is created.
bus.on('scene:picked', ({ target }) => machine.send({ type: 'PICK', target }));

const machine = createMachine({ content, mode, path: normalizePath(window.location.pathname), bus });
const ui = mountUi({ bus, machine, content, mode });
startRouter({ machine, content });

// No timelines until M3/M4: reveal and walk-ins end at once (the motion contract's `end` label).
function endTimelines(state: HallState): void {
  if (state.name === 'reveal' || state.name === 'walkIn') {
    queueMicrotask(() => machine.send({ type: 'TIMELINE_END' }));
  }
}

function placeFor(state: HallState): PlaceId {
  return state.name === 'walkIn' || state.name === 'room' || state.name === 'exhibit' ? state.room : 'court';
}

let scene: SceneApi | null = null;
let sceneLoading: Promise<void> | null = null;
let placeSeq = 0;

async function showPlace(state: HallState): Promise<void> {
  if (scene === null) return;
  const seq = ++placeSeq;
  const place = placeFor(state);
  await scene.attachRoom(place);
  // A later state won while the room was loading.
  if (seq !== placeSeq) return;
  scene.setCameraPose(scene.endFrame(place));
}

function loadScene(): Promise<void> {
  sceneLoading ??= (async () => {
    const stage = document.querySelector<HTMLElement>('#hall-stage');
    if (stage === null) return;
    try {
      const { createScene, chooseTier, readSignals } = await import('./scene');
      const canvas = document.createElement('canvas');
      canvas.className = 'hall-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      // Fill the fixed stage; the scene sizes its drawing buffer from the canvas's client size.
      canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
      stage.append(canvas);
      const created = createScene({ bus, exhibits: content.exhibits, palettes: content.palettes });
      await created.init(canvas, chooseTier(readSignals(), window.location.search));
      scene = created;
      scene.setPaused(ui.mode() === 'simple' || document.hidden);
      await showPlace(machine.state());
    } catch (error) {
      console.error(error);
      stage.querySelector('canvas.hall-canvas')?.remove();
      ui.fallbackToSimple(UNSUPPORTED_NOTE);
    }
  })();
  return sceneLoading;
}

machine.subscribe((next) => {
  endTimelines(next);
  void showPlace(next);
});

bus.on('mode:changed', ({ mode: next }) => {
  if (next === 'motion') void loadScene();
  scene?.setPaused(next === 'simple' || document.hidden);
});

document.addEventListener('visibilitychange', () => {
  scene?.setPaused(ui.mode() === 'simple' || document.hidden);
});

endTimelines(machine.state());

if (mode === 'motion') {
  // After first paint, so the HTML shell and front door render before three.js is fetched.
  afterFirstPaintAndIdle(() => void loadScene());
}

// Start the scene download only after the first contentful paint and an idle moment, so on a slow
// phone the three.js chunk never shares bandwidth or main-thread time with the first paint.
function afterFirstPaintAndIdle(run: () => void): void {
  let started = false;
  const idle = (): void => {
    if (started) return;
    started = true;
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 2000 });
    else setTimeout(run, 200);
  };
  const painted = (): boolean =>
    performance.getEntriesByType('paint').some((e) => e.name === 'first-contentful-paint');
  if (painted() || typeof PerformanceObserver === 'undefined') {
    requestAnimationFrame(() => setTimeout(idle, 0));
    return;
  }
  try {
    const observer = new PerformanceObserver((list) => {
      if (list.getEntries().some((e) => e.name === 'first-contentful-paint')) {
        observer.disconnect();
        idle();
      }
    });
    observer.observe({ type: 'paint', buffered: true });
  } catch {
    requestAnimationFrame(() => setTimeout(idle, 0));
    return;
  }
  setTimeout(idle, 3000); // safety net if the paint entry never arrives
}

// window.__hall: dev and local preview builds only (VITE_HALL_DEBUG=1), never production.
// The whole branch is dropped from the production bundle because both conditions are static.
if (import.meta.env.DEV || import.meta.env.VITE_HALL_DEBUG === '1') {
  const hall: HallDebug = {
    async seek(label) {
      if (label !== 'end') throw new Error(`unknown beat label: ${label}`);
      const state = machine.state();
      if (state.name === 'reveal' || state.name === 'walkIn') machine.send({ type: 'TIMELINE_END' });
      if (scene !== null) {
        await showPlace(machine.state());
        await scene.renderNow();
      }
    },
    state: () => machine.state(),
    mode: () => ui.mode(),
    labels: () => ['end'],
  };
  window.__hall = hall;
}
