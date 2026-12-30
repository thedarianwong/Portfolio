// Dev-only harness (paths-harness.html), never imported by index.ts. It builds the real scene and
// front door and passes them to mountPathsHarness. Buttons per beat label, play intro and skip.
// ?hold=<ms> delays the scene promise (a slow court), ?fps=30 throttles the ticker, ?reduced=1
// plays the reduced-motion versions, ?quality= picks the tier (see src/scene/quality.ts).
// Walk-ins: play, skip, back and interrupt, plus every beat, for each room that has one, and a turn of the
// head one locker each way. On the court: look left and right through the five stops; a walk-in starts from
// the stop faced, mid-turn too, and back lands facing the tunnel. ?room=<ms> delays the room's load and
// ?roomfail=<n> fails its first n loads. window.__harness.log lists beats, swaps and how runs ended.
// window.__hall.seek(label, path) works here before the lead's wire step.
import { gsap } from 'gsap';
import { EXHIBITS } from '../data/exhibits';
import { PALETTES } from '../data/palettes';
import { chooseTier, createHallScene, readSignals } from '../scene';
import { createFrontDoor } from '../shot';
import type { CameraPose, FrontDoorApi, HallDebug, PathDeps, PathId, PlaceId, QualityTier, SceneApi, SceneLighting } from '../types';
import { createFrameMonitor, withIntroReset } from './frameMonitor';
import { createPaths } from './index';
import { COURT_STOPS } from './poses';

export type HarnessScene = Pick<SceneApi, 'init' | 'setCameraPose' | 'prepareRoom' | 'showPlace' | 'renderNow'> & SceneLighting;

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
  const roomMs = Math.max(0, Number(params.get('room') ?? 0) || 0);
  let roomFails = Math.max(0, Number(params.get('roomfail') ?? 0) || 0);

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
  const log: Array<{ ms: number; what: string }> = [];
  const note = (what: string): void => void log.push({ ms: Math.round(performance.now()), what });
  /** The place on screen or on its way: a seek waits for it before it draws. */
  let showing: Promise<void> = Promise.resolve();
  const staged: Awaited<PathDeps['scene']> = {
    setCameraPose: scene.setCameraPose.bind(scene),
    setLightLevel: (light, level) => scene.setLightLevel(light, level),
    async prepareRoom(room) {
      if (room !== 'court' && roomMs > 0) await new Promise<void>((r) => setTimeout(r, roomMs));
      if (room !== 'court' && roomFails > 0) {
        roomFails--;
        note(`load failed ${room}`);
        throw new Error('harness: room load failed (?roomfail)');
      }
      await scene.prepareRoom(room);
    },
    showPlace(place: PlaceId) {
      note(`swap ${place}`);
      showing = scene.showPlace(place).then(() => note(`shown ${place}`));
      return showing;
    },
  };
  // Frame monitor: the longest frame since the intro started. Every playIntro() resets it, from the
  // button or from window.__harness.paths, so page-load frames never count.
  const monitor = createFrameMonitor();
  const paths = withIntroReset(
    createPaths({
      scene: ready.then(() => staged),
      frontDoor,
      doorLayer,
      reducedMotion,
      onBeat: (id, label, skipped) => note(`beat ${id}:${label}${skipped ? ' (skipped)' : ''}`),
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
  const run = (name: string, start: () => Promise<void>): void => {
    monitor.reset();
    report(name);
    note(`start ${name}`);
    start().then(
      () => (note(`done ${name}`), report(`${name} done`)),
      (error: unknown) => (note(`failed ${name}`), report(`${name} failed: ${String(error)}`)),
    );
  };
  const rooms = ['projects', 'work', 'research', 'education', 'press', 'personal'] as const;
  /** Where the last turn in the Locker room went; null at the end pose. The scene's real stops come from roomStops(). */
  let standing: CameraPose | null = null;
  /** The court stop faced, or being turned to. */
  let faced = COURT_STOPS.findIndex((stop) => stop.id === null);
  const facing = (): CameraPose => (COURT_STOPS[faced] as (typeof COURT_STOPS)[number]).pose;
  const look = (way: -1 | 1): void => {
    const from = facing();
    faced = (faced + way + COURT_STOPS.length) % COURT_STOPS.length;
    run(`look ${way}`, () => paths.turnTo(facing(), from, way));
  };
  button('look left', () => look(-1));
  button('look right', () => look(1));
  for (const room of rooms) {
    button(`walk in ${room}`, () => {
      standing = null;
      run(`walk in ${room}`, () => paths.play(room, facing()));
    });
    button(`back ${room}`, () => {
      const from = room === 'work' && standing !== null ? standing : undefined;
      standing = null;
      // A room without a tunnel is left facing the hoop.
      faced = COURT_STOPS.findIndex((stop) => stop.id === (room === 'education' || room === 'personal' ? null : room));
      run(`back ${room}`, () => paths.back(room, from, facing()));
    });
  }
  const turnBy = (deg: number): void => {
    const from = standing ?? paths.endPose('work');
    const { position: p, target: t } = from;
    const [far, yaw] = [Math.hypot(t.x - p.x, t.z - p.z), Math.atan2(t.x - p.x, p.z - t.z) + (deg * Math.PI) / 180];
    const to: CameraPose = { ...from, target: { x: p.x + Math.sin(yaw) * far, y: t.y, z: p.z - Math.cos(yaw) * far } };
    standing = to;
    run(`turn ${deg}`, () => paths.turnTo(to, from));
  };
  button('turn left', () => turnBy(-360 / 28));
  button('turn right', () => turnBy(360 / 28));
  button('interrupt', () => {
    faced = COURT_STOPS.findIndex((stop) => stop.id === null);
    paths.seek('reveal', 'end');
  });
  for (const id of ['frontdoor', 'reveal', ...rooms] as const) {
    for (const label of paths.labels(id)) button(`${id}:${label}`, () => void seek(label, id).then(() => report(`${id}:${label}`)));
  }
  panel.append(out);
  document.body.append(panel);
  report('ready to play');

  async function seek(label: string, path: PathId = 'reveal'): Promise<void> {
    await ready;
    paths.seek(path, label);
    await showing;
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
  Object.assign(window, { __harness: { paths, scene, frontDoor, maxFrameMs: monitor.max, log } });
  return { maxFrameMs: monitor.max, ready };
}

const bus = { emit: (name: string, payload: unknown) => console.info(name, JSON.stringify(payload)) };
const harnessScene = createHallScene({ bus, exhibits: EXHIBITS, palettes: PALETTES });
mountPathsHarness({
  scene: harnessScene,
  frontDoor: createFrontDoor({ bus, reducedMotion: new URLSearchParams(window.location.search).get('reduced') === '1' }),
  tier: chooseTier(readSignals(), window.location.search),
});
