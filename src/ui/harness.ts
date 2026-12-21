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
const ui = mountUi({ bus, machine, content, mode });
startRouter({ machine, content });
// ?fail=1 shows the FR-19 note and switches to simple mode, so captures need no patching.
if (params.get('fail') === '1') {
  ui.fallbackToSimple('3D is not available on this device, so you are seeing the simple version.');
}
