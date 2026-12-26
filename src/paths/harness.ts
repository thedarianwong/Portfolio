// Dev-only harness (paths-harness.html), never imported by index.ts. It builds the real scene and
// front door and passes them to mountPathsHarness. Buttons per beat label, play intro and skip.
// ?hold=<ms> delays the scene promise (a slow court), ?fps=30 throttles the ticker, ?reduced=1
// plays the reduced-motion versions, ?quality= picks the tier (see src/scene/quality.ts).
// window.__hall.seek(label, path) works here before the lead's wire step.
import { gsap } from 'gsap';
import { EXHIBITS } from '../data/exhibits';
import { PALETTES } from '../data/palettes';
import { chooseTier, createHallScene, readSignals } from '../scene';
import { createFrontDoor } from '../shot';
import type { FrontDoorApi, HallDebug, PathId, QualityTier, SceneApi, SceneLighting } from '../types';
import { createFrameMonitor, withIntroReset } from './frameMonitor';
import { createPaths } from './index';

export type HarnessScene = Pick<SceneApi, 'init' | 'setCameraPose' | 'renderNow'> & SceneLighting;

export interface PathsHarness {
  /** Longest frame (ms) since the last playIntro started. */
  maxFrameMs(): number;
  ready: Promise<void>;
}

export function mountPathsHarness({ scene, frontDoor, tier }: { scene: HarnessScene; frontDoor: FrontDoorApi; tier: QualityTier }): PathsHarness {
  const params = new URLSearchParams(window.location.search);
  const holdMs = Math.max(0, Number(params.get('hold') ?? 0) || 0);
  const fps = Number(params.get('fps') ?? 0);
  if (fps > 0) gsap.ticker.fps(fps);
  const reducedMotion = params.get('reduced') === '1';

  document.documentElement.style.cssText = 'height:100%;background:#000';
  document.body.style.cssText = 'margin:0;height:100%;overflow:hidden';
  const full = 'position:fixed;inset:0;width:100vw;height:100vh;display:block;touch-action:none';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = full;
  const doorLayer = document.createElement('div');
  doorLayer.style.cssText = `${full};pointer-events:none`;
  const doorCanvas = document.createElement('canvas');
  doorCanvas.style.cssText = 'display:block;width:100%;height:100%';
  doorLayer.append(doorCanvas);
  document.body.append(canvas, doorLayer);
  frontDoor.mount(doorCanvas);

  // The court "loads" during aim: init, then the simulated slow network.
  const ready = scene.init(canvas, tier).then(() => new Promise<void>((r) => setTimeout(r, holdMs)));
  // Frame monitor: the longest frame since the intro started. Every playIntro() resets it, from the
  // button or from window.__harness.paths, so page-load frames never count.
  const monitor = createFrameMonitor();
  const paths = withIntroReset(
    createPaths({
      scene: ready.then(() => scene),
      frontDoor,
      doorLayer,
      reducedMotion,
    }),
    monitor,
  );
  ready.then(
    () => (document.documentElement.dataset.ready = '1'),
    (err: unknown) => (document.documentElement.dataset.error = err instanceof Error ? err.name : 'Error'),
  );

  const tick = (now: number): void => {
    monitor.sample(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:8px;top:8px;z-index:2;display:flex;flex-wrap:wrap;gap:4px;max-width:min(560px,calc(100vw - 16px));font:12px ui-monospace,monospace';
  const out = document.createElement('pre');
  out.style.cssText = 'margin:0;padding:4px 6px;background:rgba(0,0,0,.6);color:#f2f4f8;flex-basis:100%';
  const button = (text: string, run: () => void): void => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', run);
    panel.append(b);
  };
  const report = (text: string): void => {
    out.textContent = `${text}\nmax frame ${monitor.max().toFixed(1)} ms  hold ${holdMs} ms  fps ${fps || 'native'}  reduced ${reducedMotion}`;
  };

  button('play intro', () => {
    doorLayer.style.opacity = '1';
    report('playing');
    void paths.playIntro().then(() => report('intro ended'));
  });
  button('skip', () => paths.skipToEnd());
  for (const id of ['frontdoor', 'reveal'] as const) {
    for (const label of paths.labels(id)) button(`${id}:${label}`, () => void seek(label, id).then(() => report(`${id}:${label}`)));
  }
  panel.append(out);
  document.body.append(panel);
  report('ready to play');

  async function seek(label: string, path: PathId = 'reveal'): Promise<void> {
    await ready;
    paths.seek(path, label);
    await scene.renderNow();
  }

  const debug: HallDebug = {
    seek,
    state: () => ({ name: 'reveal' }),
    mode: () => 'motion',
    labels: (path = 'reveal') => paths.labels(path),
    async door(beat) {
      doorLayer.style.opacity = '1';
      frontDoor.stage(beat);
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    },
  };
  window.__hall = debug;
  Object.assign(window, { __harness: { paths, scene, frontDoor, maxFrameMs: monitor.max } });
  return { maxFrameMs: monitor.max, ready };
}

const bus = { emit: (name: string, payload: unknown) => console.info(name, JSON.stringify(payload)) };
const harnessScene = createHallScene({ bus, exhibits: EXHIBITS, palettes: PALETTES });
mountPathsHarness({
  scene: harnessScene,
  frontDoor: createFrontDoor({ bus, reducedMotion: new URLSearchParams(window.location.search).get('reduced') === '1' }),
  tier: chooseTier(readSignals(), window.location.search),
});
