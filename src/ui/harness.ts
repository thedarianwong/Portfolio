// Dev only (ui-harness.html, served by `npm run dev`; not a build input). It mounts the UI over fixture
// content and a grey stage. Open /ui-harness.html?route=/work&mode=simple. Not part of the app graph, so
// it may import the test fixtures; no other file in src/ui may import outside src/types.
import { createFixtureContent, prerenderShell } from '../../tests/ui/fixtures';
import { createBus } from '../state/events';
import { createMachine } from '../state/machine';
import { initialMode, readStoredMode } from '../state/mode';
import { startRouter } from '../state/router';
import { mountUi } from './index';

const params = new URLSearchParams(window.location.search);
const route = params.get('route') ?? '/';
const mode = initialMode({
  search: window.location.search,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  stored: readStoredMode(),
});

const content = createFixtureContent();
prerenderShell(route);
const stage = document.querySelector<HTMLElement>('#hall-stage');
if (stage !== null) stage.style.background = '#333';

const bus = createBus();
for (const name of ['room:entered', 'exhibit:opened', 'mode:changed'] as const) {
  bus.on(name, (payload) => console.info(name, payload));
}
const machine = createMachine({ content, mode, path: route, bus });
let turnHandler: ((goal: { by: -1 | 1 } | { id: string }) => void) | null = null;
const ui = mountUi({ bus, machine, content, mode, onTurn: (goal) => turnHandler?.(goal) });
startRouter({ machine, content });
// ?fail=1 shows the FR-19 note and switches to simple mode, so captures need no patching.
if (params.get('fail') === '1') {
  ui.fallbackToSimple('3D is not available on this device, so you are seeing the simple version.');
}

// ?view=phone or ?view=desktop (with route=/work&mode=motion) fakes a standing room: brown boxes stand in for the
// lockers, and the turning controls move a fake current stop, so the labels and buttons can be looked at.
const viewKind = params.get('view');
if (viewKind !== null && stage !== null) {
  const stops: Array<string | null> = ['bci', 'club', null, 'surge', 'sfu-msc'];
  const ids = stops.filter((s): s is string => s !== null);
  const w = document.documentElement.clientWidth;
  const h = document.documentElement.clientHeight;
  const box = (x: number, y: number, bw: number, bh: number) => {
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${bw}px;height:${bh}px;background:#6b4a2b;border:2px solid #aaa`;
    stage.append(d);
    return { x, y, width: bw, height: bh };
  };
  if (viewKind === 'phone') {
    // One locker 180 x 380 in the middle of the screen, a neighbour half showing each side.
    const here = { x: Math.round((w - 180) / 2), y: Math.round(h * 0.27), width: 180, height: 380 };
    box(here.x - 90, here.y, 180, 380);
    box(here.x + 90, here.y, 180, 380);
    box(here.x, here.y, 180, 380);
    let current = 2;
    const show = (turning: boolean) => {
      ui.setRoomTurn({ stops, current, turning });
      ui.placeRoomLabels(ids.map((id) => ({ id, rect: stops[current] === id ? here : null })));
    };
    turnHandler = (goal) => {
      current = 'by' in goal ? current + goal.by : stops.indexOf(goal.id);
      show(true);
      window.setTimeout(() => show(false), 450);
    };
    show(false);
  } else {
    ui.placeRoomLabels(ids.map((id, i) => ({ id, rect: box(120 + i * Math.round((w - 240) / 4), 160, 150, 300) })));
  }
}
