// Entry point: the lead wires the lanes together here (M2 wiring, docs/specs/m2-b-ui.md; M3 wire step 1,
// docs/specs/m3-a-shot.md; M3 wire step 2, docs/PROGRESS.md "M3-W2 spec": the intro after the make). Eager: bus, content index, machine, router, the HTML layer, input and audio.
// Lazy: the 2D front door (src/shot, its own small chunk) on `/` in motion mode, and the 3D scene
// (three.js), imported after first paint in motion mode only, so the front door stays inside the JS budget.
// The camera paths (src/paths, gsap) are preloaded with it and play the intro: follow-through, then reveal.
import { createAudio } from './audio/audio';
import { createContent, HALL_OF, ROOM_NAMES } from './data/content';
import { createShotInput, onAnyInput } from './input';
import { createBus } from './state/events';
import { createMachine } from './state/machine';
import { initialMode, readStoredMode } from './state/mode';
import { normalizePath, startRouter } from './state/router';
import type { CameraPose, Category, FrontDoorApi, HallDebug, HallState, PathApi, PathId, PlaceId, RetireLevel, RevealLight, RoomId, ShootLevel, RoomMove, RoomStop, SceneApi, ScreenRect, ShotInputApi, WalkLight } from './types';
import { mountUi } from './ui';

const UNSUPPORTED_NOTE =
  "This browser can't show the 3D hall, so you're seeing the simple version. Everything is here.";

const bus = createBus();
/** True from a press that skipped a timeline until the next press: lifting that finger must not pick what appeared under it. */
let skipPressDown = false;
const content = createContent();
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
// Read once: the scene can load after a navigation has dropped the query (?quality=).
const startSearch = window.location.search;
const mode = initialMode({ search: startSearch, reducedMotion, stored: readStoredMode() });

// Register bus listeners before createMachine: it emits room:entered / exhibit:opened for the
// initial state as it is created, so any listener for those must exist first.
bus.on('scene:picked', ({ target }) => {
  if (!skipPressDown) machine.send({ type: 'PICK', target });
});
bus.on('shot:made', () => machine.send({ type: 'SHOT_MADE' }));

const machine = createMachine({ content, mode, path: normalizePath(window.location.pathname), bus });
const audio = createAudio({ bus, mode, interests: content.exhibits.filter((exhibit) => exhibit.room === 'personal').length });
/** Rooms with a real walk-in, in the order the court prepares them. The rest of M5 adds the others. */
const WALK_ROOMS: readonly RoomId[] = ['projects', 'work', 'research', 'education', 'personal', 'press'];
const ui = mountUi({ bus, machine, content, mode, audio, walkRooms: WALK_ROOMS, onTurn });
startRouter({ machine, content });

function hasWalk(room: RoomId): boolean {
  return WALK_ROOMS.includes(room);
}

// Rooms without a walk-in end theirs at once (the motion contract's `end` label). The reveal plays the
// intro below; simple mode never reaches either (SET_MODE leaves the intro states).
function endTimelines(state: HallState): void {
  if (state.name === 'walkIn' && !hasWalk(state.room)) {
    queueMicrotask(() => machine.send({ type: 'TIMELINE_END' }));
  }
}

function placeFor(state: HallState): PlaceId {
  // A real walk-in starts on the court; the camera paths swap the place in the black.
  if (state.name === 'walkIn' && hasWalk(state.room)) return 'court';
  return state.name === 'walkIn' || state.name === 'room' || state.name === 'exhibit' ? state.room : 'court';
}

let scene: SceneApi | null = null;
let sceneLoading: Promise<void> | null = null;
/** True while the last frame on the scene canvas is the court: the only time a door may lift. */
let courtOnCanvas = false;
/** The canvas holds a room: the court's doors and title wait (hall.css) until the court's own frame is on screen. */
function roomOnCanvas(on: boolean): void {
  document.documentElement.dataset['court'] = on ? 'waiting' : 'shown';
}
/** The latest showPlace started by a state change. */
let showing: Promise<void> = Promise.resolve();
/** The scene whose court shaders are compiled; a retried scene warms up again. */
let warmedScene: SceneApi | null = null;
let placeSeq = 0;
/** Set by window.__hall.seek: the loop holds still on the sought frame, so captures repeat. Any state change lets go. */
let seekHold = false;

// The scene renders only in motion mode, with the tab visible and no exhibit panel open (m2-a spec),
// and not while the opaque front door covers it: the court loads behind the door but holds still, so
// aiming never shares the GPU or main thread with an invisible render loop.
function shouldPause(state: HallState = machine.state()): boolean {
  return seekHold || ui.mode() === 'simple' || document.hidden || state.name === 'exhibit' || state.name === 'frontDoor';
}

async function showPlace(state: HallState): Promise<void> {
  if (scene === null) return;
  const active = scene;
  const seq = ++placeSeq;
  if (walkOwns) {
    // A walk-in or the way back is playing: place, camera and lights are the paths' until it settles.
    active.setPaused(shouldPause(state));
    return;
  }
  const place = placeFor(state);
  try {
    await active.attachRoom(place);
  } catch (error) {
    // A room that failed to load after the visitor left it is no reason to give up the 3D.
    if (seq !== placeSeq || scene !== active) return;
    throw error;
  }
  // A later state won while the room was loading, or the scene was torn down.
  if (seq !== placeSeq || scene !== active) return;
  if (place !== 'court') {
    courtOnCanvas = false;
    roomOnCanvas(true);
  }
  // During the reveal the camera paths own the camera. A walk-in starts from wherever the visitor looks, so a
  // court already on screen keeps its view, a running turn's included.
  const walking = state.name === 'walkIn' && hasWalk(state.room) && courtOnCanvas;
  if (state.name !== 'reveal' && !walking) active.setCameraPose(standingPose(active, state));
  if ((state.name === 'frontDoor' || state.name === 'reveal') && warmedScene !== active) {
    // Behind the opaque door: compile the court's shaders before anything draws, so neither the aim
    // nor the follow-through stalls. A make while this runs waits here; the paths hold the door.
    // On high the warm-up draws the court in parts, so the canvas no longer holds a whole court.
    courtOnCanvas = false;
    await active.warmUp();
    warmedScene = active;
    if (seq !== placeSeq || scene !== active) return;
  }
  if (shouldPause(state) && state.name !== 'frontDoor') {
    // Draw the room's end frame once before pausing, so an exhibit never sits on a stale frame.
    await active.renderNow();
    if (seq !== placeSeq || scene !== active) return;
  }
  active.setPaused(shouldPause(state));
  if (state.name === 'frontDoor') return; // nothing is drawn behind the door
  if (heldDoor !== null || (place === 'court' && !courtOnCanvas)) {
    // A held door comes off, and the reveal may start, only once this place's frame is on screen.
    await active.renderNow();
    if (seq !== placeSeq || scene !== active) return;
    courtOnCanvas = place === 'court';
    if (courtOnCanvas) roomOnCanvas(false);
    dropHeldDoor();
  }
  syncFrameLabels();
  syncRoomView();
  prepareWalks(state);
}

// The Hall of Fame's frame titles are HTML over the 3D (M4-3): placed once the room stands still, again
// on a resize, and removed as soon as the visitor leaves.
const FRAMES = ['real-consumers', 'data', 'software'] as const satisfies readonly Category[];

function inWalkOfFame(state: HallState = machine.state()): boolean {
  return (state.name === 'room' || state.name === 'exhibit') && state.room === 'projects';
}

function syncFrameLabels(): void {
  const active = scene;
  const rects: ScreenRect[] = [];
  if (active !== null && !walkOwns && inWalkOfFame()) {
    for (const category of FRAMES) {
      const rect = active.screenRect({ kind: 'category', category });
      if (rect !== null) rects.push(rect);
    }
  }
  ui.placeFrameLabels(rects.length === FRAMES.length ? rects : null);
}

// Standing in a place (M5): labels on a room's exhibits and, where one view can't show everything, turning
// the head from one stop to the next: from locker to locker, and on the court from tunnel to tunnel (M5-C).
// The scene says where the stops are, the paths turn, the HTML layer asks.
type Standing = RoomId | 'court';
/** The exhibit, or on the court the tunnel, the visitor last faced; kept until they leave the place. */
let facing: { place: Standing; id: string | null } | null = null;
/** True while a turn is playing: the camera is the paths' until it settles. */
let turnOwns = false;
let turnSeq = 0;

/** The place the visitor stands in, if it can have stops or general labels (the Hall of Fame has its own). */
function standingIn(state: HallState = machine.state()): Standing | null {
  if (state.name === 'court') return 'court';
  if (state.name !== 'room' && state.name !== 'exhibit') return null;
  return state.room !== 'projects' && hasWalk(state.room) ? state.room : null;
}

/** The stops of a place and the one faced; `current` is -1 when one view shows everything. */
function stopsOf(active: SceneApi, place: Standing | null, id: string | null): { stops: readonly RoomStop[]; current: number } {
  const stops = place === null ? [] : active.roomStops(place);
  const at = stops.findIndex((stop) => stop.id === id);
  return { stops, current: at >= 0 ? at : stops.findIndex((stop) => stop.id === null) };
}

function stopsIn(active: SceneApi, state: HallState): { stops: readonly RoomStop[]; current: number } {
  const place = standingIn(state);
  return stopsOf(active, place, state.name === 'exhibit' ? state.id : facing?.place === place ? (facing?.id ?? null) : null);
}

function standingPose(active: SceneApi, state: HallState): CameraPose {
  const { stops, current } = stopsIn(active, state);
  return stops[current]?.pose ?? active.endFrame(placeFor(state));
}

/** The court as seen facing a room's tunnel; the hoop for a room without one. */
function courtPose(active: SceneApi, id: string | null): CameraPose {
  const { stops, current } = stopsOf(active, 'court', id);
  return stops[current]?.pose ?? active.endFrame('court');
}

/** The mini map's arrow: degrees clockwise from the front hoop. */
function showHeading({ position: p, target: t }: CameraPose): void {
  ui.setHeading((Math.atan2(t.x - p.x, p.z - t.z) * 180) / Math.PI);
}

function syncRoomView(): void {
  const active = scene;
  const place = standingIn();
  if (place !== 'court' || active === null || walkOwns) ui.setHeading(null);
  if (active === null || walkOwns || place === null) {
    ui.placeRoomLabels(null);
    ui.setRoomTurn(null);
    return;
  }
  const { stops, current } = stopsIn(active, machine.state());
  // The controls first: after a walk-in on a phone, focus belongs to them and not to the first label.
  ui.setRoomTurn(stops.length > 0 ? { stops: stops.map((stop) => stop.id), current, turning: turnOwns, wraps: place === 'court' } : null);
  if (place === 'court') active.setFaced?.(stops[current]?.id ?? null);
  if (turnOwns) return;
  if (place === 'court') {
    showHeading(standingPose(active, machine.state()));
    ui.placeRoomLabels(null);
    return;
  }
  const faced = stops[current]?.id;
  // The Retirement's exhibits are the jerseys in the rafters, Shoot Around's the signs along the arc.
  const kind = place === 'education' ? 'jersey' : place === 'personal' ? 'spot' : 'exhibit';
  const spots = content.exhibits
    .filter((exhibit) => exhibit.room === place)
    .map(({ id }) => ({ id, rect: stops.length === 0 || id === faced ? active.screenRect({ kind, id }) : null }));
  // Tab follows what is seen: the stops' order, the shot from the visitor to the hoop (the data's order), or row by row and left to right.
  if (stops.length > 0) {
    const order = stops.map((stop) => stop.id);
    spots.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  } else if (place !== 'personal') spots.sort((a, b) => readingOrder(a.rect, b.rect));
  ui.placeRoomLabels(spots);
}

function readingOrder(a: ScreenRect | null, b: ScreenRect | null): number {
  if (a === null || b === null) return 0;
  const down = a.y + a.height / 2 - (b.y + b.height / 2);
  return Math.abs(down) > Math.min(a.height, b.height) / 2 ? down : a.x - b.x;
}

function onTurn(goal: { by: -1 | 1 } | { id: string }): void {
  const state = machine.state();
  const active = scene;
  if (active === null || walkOwns || (state.name !== 'room' && state.name !== 'court')) return;
  const place = standingIn(state);
  if (place === null) return;
  const { stops, current } = stopsIn(active, state);
  // The court goes all the way round, the way that was asked for; a room stops at its ends.
  const round = place === 'court';
  let next = 'by' in goal ? current + goal.by : stops.findIndex((stop) => stop.id === goal.id);
  if (round && 'by' in goal) next = (next + stops.length) % stops.length;
  // Rafters and Shoot-around have no tunnel: both are seen facing the hoop.
  if (round && next < 0) next = stops.findIndex((stop) => stop.id === null);
  const from = stops[current];
  const to = stops[next];
  if (from === undefined || to === undefined || next === current) return;
  const way = !round ? undefined : 'by' in goal ? goal.by : 'short';
  facing = { place, id: to.id };
  const seq = ++turnSeq;
  turnOwns = true;
  syncRoomView();
  void loadWalks(active)
    .then((run) => (seq === turnSeq ? run.paths.turnTo(to.pose, from.pose, way) : undefined))
    .catch((error: unknown) => console.error(error))
    .then(() => {
      if (seq !== turnSeq || scene !== active) return;
      turnOwns = false;
      // Also covers a paths chunk that never loaded: the view cuts to the stop.
      active.setCameraPose(to.pose);
      syncRoomView();
    });
}

/** Ends a running turn on its stop. */
function landTurn(): void {
  turnSeq++;
  if (!turnOwns) return;
  walks?.paths.skipToEnd();
  turnOwns = false;
}

/** After the scene's own resize handling, which sets the camera's new shape: stand and label again. */
function standAgain(): void {
  if (ui.mode() !== 'motion' || (!inWalkOfFame() && standingIn() === null)) return;
  landTurn();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const active = scene;
      const state = machine.state();
      if (active !== null && !walkOwns && !turnOwns && standingIn(state) !== null) {
        // A new screen shape can have another standing pose and other stops.
        active.setCameraPose(standingPose(active, state));
        if (shouldPause(state)) active.renderNow().catch(onSceneError);
      }
      syncFrameLabels();
      syncRoomView();
    }),
  );
}
window.addEventListener('resize', standAgain);

// Any scene failure: free GPU resources, forget the scene so a later toggle retries, show simple mode.
function onSceneError(error: unknown): void {
  console.error(error);
  const failed = scene;
  scene = null;
  sceneLoading = null;
  courtOnCanvas = false;
  roomOnCanvas(false);
  placeSeq++;
  walkSeq++;
  walkOwns = false;
  turnSeq++;
  turnOwns = false;
  walks = null;
  try {
    failed?.dispose();
  } catch (disposeError) {
    console.error(disposeError);
  }
  document.querySelector('#hall-stage canvas.hall-canvas')?.remove();
  dropHeldDoor();
  ui.fallbackToSimple(UNSUPPORTED_NOTE);
}

function loadScene(): Promise<void> {
  sceneLoading ??= (async () => {
    const stage = document.querySelector<HTMLElement>('#hall-stage');
    if (stage === null) return;
    let created: SceneApi | undefined;
    try {
      // The turning controls come along, so the first swipe on the court never waits for a download.
      void import('./ui/roomTurn').catch(() => undefined);
      const { createScene, chooseTier, readSignals } = await import('./scene');
      const canvas = document.createElement('canvas');
      canvas.className = 'hall-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      // Fill the fixed stage; the scene sizes its drawing buffer from the canvas's client size.
      canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
      // Skipped before there was anything to hide: stay black until the walk-in lands.
      if (skipWanted) canvas.style.visibility = 'hidden';
      stage.append(canvas);
      created = createScene({ bus, exhibits: content.exhibits, palettes: content.palettes, roomNames: ROOM_NAMES, hallOf: HALL_OF });
      // The render loop must not start inside init: showPlace starts it once the place is ready.
      created.setPaused(true);
      const tier = chooseTier(readSignals(), startSearch);
      // The styles read the tier (the pop-up does not blur the room on low); later changes arrive as 'quality:changed'.
      document.documentElement.dataset['tier'] = tier;
      await created.init(canvas, tier);
      scene = created;
      await showPlace(machine.state());
    } catch (error) {
      if (scene === null) {
        // init failed before the scene was adopted: dispose it here.
        try {
          created?.dispose();
        } catch (disposeError) {
          console.error(disposeError);
        }
      }
      onSceneError(error);
    }
  })();
  return sceneLoading;
}

/** The scene for the camera paths: resolves once the current place, the court in a reveal, is drawn. */
async function readyScene(): Promise<SceneApi> {
  await loadScene();
  await showing;
  if (scene === null) throw new Error('the 3D scene is unavailable');
  return scene;
}

// The front door: a full-viewport 2D canvas above #hall-stage, only on `/` in motion mode. The swipe
// surface is the canvas alone, so presses on the HTML controls never start a swipe.
interface MountedDoor {
  api: FrontDoorApi;
  input: ShotInputApi;
  canvas: HTMLCanvasElement;
  stops: Array<() => void>;
}
let door: MountedDoor | null = null;
let doorLoading: Promise<void> | null = null;

function wantsDoor(state: HallState = machine.state()): boolean {
  return state.name === 'frontDoor' && ui.mode() === 'motion';
}

function mountFrontDoor(): Promise<void> {
  doorLoading ??= (async () => {
    // Built step by step so a failure at any step undoes exactly what already exists.
    let canvas: HTMLCanvasElement | undefined;
    let api: FrontDoorApi | undefined;
    let input: ShotInputApi | undefined;
    const stops: Array<() => void> = [];
    try {
      const { createFrontDoor } = await import('./shot');
      // The visitor may have skipped or switched to simple while the chunk loaded.
      if (door !== null || !wantsDoor()) return;
      canvas = document.createElement('canvas');
      canvas.id = 'front-door';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText =
        'position:fixed;inset:0;z-index:10;display:block;width:100%;height:100%;touch-action:none';
      document.body.append(canvas);
      const created = createFrontDoor({ bus, reducedMotion });
      api = created;
      created.mount(canvas);
      const shotInput = createShotInput({ surface: canvas, control: ui.shotControls.control });
      input = shotInput;
      stops.push(ui.shotControls.bindInput(shotInput));
      stops.push(shotInput.onAim((g) => created.aim(g)));
      stops.push(shotInput.onCancel(() => created.aim(null)));
      // The door ignores releases while a shot is in flight or after the make.
      stops.push(shotInput.onRelease((g) => created.release(g)));
      door = { api: created, input: shotInput, canvas, stops };
      // Back on `/` before the court was up: this door replaces the one still held over it.
      dropHeldDoor();
    } catch (error) {
      // No usable front door: undo what was built and go straight to the court, never a dead page.
      console.error(error);
      disposeDoorParts({ canvas, api, input, stops });
      if (machine.state().name === 'frontDoor') machine.send({ type: 'SKIP' });
    } finally {
      doorLoading = null;
    }
  })();
  return doorLoading;
}

function disposeDoorParts(parts: Partial<Omit<MountedDoor, 'stops'>> & { stops: Array<() => void> }): void {
  const steps: Array<() => void> = [
    ...parts.stops,
    () => parts.input?.dispose(),
    () => parts.api?.dispose(),
    () => parts.canvas?.remove(),
  ];
  for (const step of steps) {
    try {
      step();
    } catch (error) {
      console.error(error);
    }
  }
}

// The door stays up through the reveal: the follow-through draws on it and the reveal fades it out.
function keepsDoor(state: HallState = machine.state()): boolean {
  return (state.name === 'frontDoor' || state.name === 'reveal') && ui.mode() === 'motion';
}

// A door left over an unready court (a skip during the hold on a slow network): input is gone, the
// last frame stays opaque until showPlace has a court frame on screen, never an empty canvas.
let heldDoor: Pick<MountedDoor, 'api' | 'canvas'> | null = null;

function dropHeldDoor(): void {
  const held = heldDoor;
  heldDoor = null;
  if (held !== null) disposeDoorParts({ ...held, stops: [] });
}

function teardownFrontDoor(): void {
  const mounted = door;
  door = null;
  if (mounted === null) return;
  // Hold until the court is what the canvas shows; after a played reveal the door is already faded out.
  if (ui.mode() === 'motion' && !courtOnCanvas) {
    disposeDoorParts({ input: mounted.input, stops: mounted.stops });
    mounted.canvas.style.opacity = '1';
    mounted.canvas.style.pointerEvents = 'none';
    dropHeldDoor();
    heldDoor = { api: mounted.api, canvas: mounted.canvas };
    // The scene may already be up: showPlace for the new state takes the door off after its frame.
  } else {
    disposeDoorParts(mounted);
  }
}

function syncFrontDoor(state: HallState = machine.state()): void {
  if (wantsDoor(state)) void mountFrontDoor();
  else if (!keepsDoor(state)) teardownFrontDoor();
}

// The intro (FR-10): after the make, the camera paths play the follow-through then the reveal; any
// input skips both to `end` (motion contract). Deep links and simple mode never get here.
interface IntroRun {
  paths: PathApi;
  /** Set by window.__hall.seek: the run stays on its beat instead of finishing to the court. */
  held: boolean;
}
let intro: IntroRun | null = null;
let introCreating: Promise<IntroRun | null> | null = null;
let disarmSkip: (() => void) | null = null;

function endReveal(): void {
  if (machine.state().name === 'reveal') machine.send({ type: 'TIMELINE_END' });
}

// Armed as the reveal or a walk-in starts, before the paths chunk has arrived: with no timeline yet, a
// skip goes straight to the court or the room.
function armSkip(onSkip: () => void): void {
  disarmSkip?.();
  let press: PointerEvent | null = null;
  const notePress = (event: PointerEvent): void => {
    press = event;
  };
  // Registered before onAnyInput, so a skip by pointer already knows its press.
  window.addEventListener('pointerdown', notePress, { capture: true });
  const disarmInput = onAnyInput(() => {
    window.removeEventListener('pointerdown', notePress, { capture: true });
    if (press !== null) swallowSkipClick(press);
    onSkip();
  });
  disarmSkip = () => {
    window.removeEventListener('pointerdown', notePress, { capture: true });
    disarmInput();
  };
}

// The skip acts on the press, so the court's buttons can appear under a finger that is still down,
// and the tap's click would open a room. Drop that one click, unless it lands on the control that
// was pressed (Motion, Sound, Skip): that control also does its own job. A new press is a new
// gesture and keeps its click; keyboard clicks (detail 0) always pass.
const TAP_MS = 1000;

function swallowSkipClick(press: PointerEvent): void {
  skipPressDown = true;
  const control = press.target instanceof Element ? press.target.closest('a, button') : null;
  const stop = (): void => {
    window.removeEventListener('click', onClick, { capture: true });
    window.removeEventListener('pointerdown', stop, { capture: true });
  };
  const onClick = (event: MouseEvent): void => {
    if (event.detail === 0) return;
    stop();
    if (event.target instanceof Node && control?.contains(event.target) === true) return;
    // Event times, not the clock: a busy phone can deliver the tap's click late.
    if (event.timeStamp - press.timeStamp > TAP_MS) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  window.addEventListener('click', onClick, { capture: true });
  // Added while the skipping press is being dispatched, so they only hear the next one.
  window.addEventListener('pointerdown', stop, { capture: true });
  window.addEventListener('pointerdown', () => (skipPressDown = false), { capture: true, once: true });
}

function startIntro(): Promise<IntroRun | null> {
  if (intro !== null) return Promise.resolve(intro);
  introCreating ??= (async () => {
    const mounted = door;
    try {
      const { createPaths } = await import('./paths');
      if (machine.state().name !== 'reveal' || ui.mode() !== 'motion') return null;
      // The paths apply their last pose when the scene arrives, which can be after a skip and a trip
      // to a room. Once the run is over, the camera and lights are no longer theirs.
      const owned = readyScene().then((active) => ({
        setCameraPose: (pose: CameraPose): void => {
          if (intro === run) active.setCameraPose(pose);
        },
        setLightLevel: (light: RevealLight | WalkLight | RoomMove | RetireLevel | ShootLevel, level: number): void => {
          if (intro === run) active.setLightLevel(light, level);
        },
        prepareRoom: (room: PlaceId): Promise<void> => active.prepareRoom(room),
        showPlace: (place: PlaceId): Promise<void> => (intro === run ? active.showPlace(place) : Promise.resolve()),
      }));
      const run: IntroRun = {
        paths: createPaths({
          scene: owned,
          frontDoor: mounted?.api ?? null,
          doorLayer: mounted?.canvas ?? null,
          reducedMotion,
        }),
        held: false,
      };
      intro = run;
      void playIntro(run);
      return run;
    } catch (error) {
      // No paths chunk: end the reveal at once rather than leave the visitor behind the door.
      console.error(error);
      endReveal();
      return null;
    } finally {
      introCreating = null;
    }
  })();
  return introCreating;
}

async function playIntro(run: IntroRun): Promise<void> {
  try {
    await run.paths.playIntro();
  } catch (error) {
    console.error(error);
  }
  // Leaving the reveal stops the run (stopIntro).
  if (intro === run && !run.held) endReveal();
}

/** Leaving the reveal, however it ended: land the paths on `end` while they still own the scene, then let go. */
function stopIntro(): void {
  disarmSkip?.();
  disarmSkip = null;
  const run = intro;
  if (run === null) return;
  if (run.held) run.paths.seek('reveal', 'end');
  else run.paths.skipToEnd();
  intro = null;
}

// Walk-ins (FR-10, M4) and the way back to the court. One paths instance per scene, kept for the visit
// and apart from the intro's. While `walkOwns` is true the paths own the place, the camera and the
// lights: from the first frame until play() or back() settles, a skip included, because a skip still
// swaps the place in the black before it lands.
interface Walks {
  scene: SceneApi;
  paths: PathApi;
  /** The latest place change the paths asked for. */
  placing: Promise<void>;
}
let walks: Walks | null = null;
let walksCreating: Promise<Walks> | null = null;
let walkOwns = false;
/** Counts runs; a run whose number is no longer the latest has been stopped or replaced. */
let walkSeq = 0;

async function loadWalks(active: SceneApi): Promise<Walks> {
  if (walks?.scene === active) return walks;
  walksCreating ??= (async () => {
    const { createPaths } = await import('./paths');
    const made: Walks = {
      scene: active,
      placing: Promise.resolve(),
      paths: createPaths({
        scene: Promise.resolve({
          setCameraPose: (pose: CameraPose): void => {
            if (!owns()) return;
            active.setCameraPose(pose);
            if (turnOwns && machine.state().name === 'court') showHeading(pose);
          },
          setLightLevel: (light: RevealLight | WalkLight | RoomMove | RetireLevel | ShootLevel, level: number): void => {
            if (owns()) active.setLightLevel(light, level);
          },
          prepareRoom: (room: PlaceId): Promise<void> => active.prepareRoom(room),
          showPlace: (place: PlaceId): Promise<void> => {
            if (!owns()) return Promise.resolve();
            courtOnCanvas = false;
            // Resolves in the black, once the place has swapped: the court's doors and title come in with its lights.
            // A run that was stopped meanwhile says nothing: the showPlace that replaced it does.
            const seq = walkSeq;
            made.placing = active.showPlace(place).then(() => {
              if (scene === active && seq === walkSeq) roomOnCanvas(place !== 'court');
            });
            return made.placing;
          },
        }),
        frontDoor: null,
        doorLayer: null,
        reducedMotion,
        onBeat: (id, beat, skipped) => {
          if (id !== 'frontdoor' && id !== 'reveal') bus.emit('walkin:beat', { room: id, beat, skipped });
        },
      }),
    };
    const owns = (): boolean => (walkOwns || turnOwns) && walks === made && scene === active;
    // The scene failed while the chunk loaded: a retried scene makes its own.
    if (scene !== active) throw new Error('the 3D scene is unavailable');
    walks = made;
    return made;
  })().finally(() => {
    walksCreating = null;
  });
  return walksCreating;
}

// On the court, at the first idle moment: the paths chunk and the room, so the walk-in never waits.
// In a room that has a walk-in: the paths alone, for the way back.
let walksPrepared: SceneApi | null = null;
function prepareWalks(state: HallState): void {
  const active = scene;
  const onCourt = state.name === 'court';
  const inRoom = (state.name === 'room' || state.name === 'exhibit') && hasWalk(state.room);
  if (active === null || walksPrepared === active || ui.mode() !== 'motion' || !(onCourt || inRoom)) return;
  if (onCourt) walksPrepared = active;
  const run = (): void => {
    if (scene !== active) return;
    // Failures surface when the walk-in needs them; it retries.
    void loadWalks(active).catch(() => undefined);
    if (onCourt) void prepareRooms(active);
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 2000 });
  else setTimeout(run, 200);
}

/** One room at a time, so building them never piles up on the court. */
async function prepareRooms(active: SceneApi): Promise<void> {
  for (const room of WALK_ROOMS) {
    if (scene !== active) return;
    await active.prepareRoom(room).catch(() => undefined);
  }
}

function endWalk(room: RoomId): void {
  const state = machine.state();
  if (state.name === 'walkIn' && state.room === room) machine.send({ type: 'TIMELINE_END' });
}

async function startWalk(room: RoomId): Promise<void> {
  const seq = ++walkSeq;
  armSkip(() => {
    if (seq === walkSeq) skipWalk();
  });
  let run: Walks;
  try {
    run = await loadWalks(await readyScene());
  } catch (error) {
    // No scene or no paths chunk: cut to the room rather than hold the visitor on the court.
    if (seq !== walkSeq) return;
    console.error(error);
    endWalk(room);
    return;
  }
  if (seq !== walkSeq) return;
  walkOwns = true;
  try {
    const played = run.paths.play(room, courtPose(run.scene, facing?.place === 'court' ? facing.id : null));
    if (skipWanted) run.paths.skipToEnd();
    await played;
  } catch (error) {
    // The room could not be built, one retry included. The screen is black here.
    if (seq === walkSeq) onSceneError(error);
    return;
  }
  if (seq !== walkSeq) return;
  walkOwns = false;
  uncover();
  endWalk(room);
}

/** A skip before the paths have loaded: the canvas goes black at once and the walk-in lands as soon as it can. */
let skipWanted = false;
function skipWalk(): void {
  if (walkOwns) {
    walks?.paths.skipToEnd();
    return;
  }
  skipWanted = true;
  const canvas = document.querySelector<HTMLElement>('#hall-stage canvas.hall-canvas');
  if (canvas !== null) canvas.style.visibility = 'hidden';
}

function uncover(): void {
  skipWanted = false;
  const canvas = document.querySelector<HTMLElement>('#hall-stage canvas.hall-canvas');
  if (canvas !== null) canvas.style.visibility = '';
}

/** Room to court. False when there is nothing to play, and the caller shows the court at once. */
function startBack(next: HallState, prev: HallState): boolean {
  if (next.name !== 'court' || (prev.name !== 'room' && prev.name !== 'exhibit') || !hasWalk(prev.room)) return false;
  const active = scene;
  const run = walks;
  if (ui.mode() !== 'motion' || document.hidden || active === null || run?.scene !== active) return false;
  const seq = ++walkSeq;
  // A showPlace still loading for the room must not land on top of this.
  placeSeq++;
  walkOwns = true;
  active.setPaused(shouldPause(next));
  showing = run.paths
    .back(prev.room, standingPose(active, prev), courtPose(active, prev.room))
    .then(async () => {
      if (seq !== walkSeq) return;
      walkOwns = false;
      await showPlace(machine.state());
    })
    .catch((error: unknown) => {
      if (seq === walkSeq) onSceneError(error);
    });
  return true;
}

// Skip during a walk-in lands it through the paths, which stay black until the room is ready. Left to the
// machine, the state would leave the walk-in first and the court would come back lit while the room loads.
window.addEventListener(
  'click',
  (event) => {
    const state = machine.state();
    if (state.name !== 'walkIn' || !hasWalk(state.room) || ui.mode() !== 'motion') return;
    if (!(event.target instanceof Element) || event.target.closest('.skip-court') === null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    skipWalk();
  },
  { capture: true },
);

/** Any state change ends the run: the paths put a lit court back while they still own the scene, then let go. */
function stopWalk(): void {
  walkSeq++;
  uncover();
  if (!walkOwns) return;
  walks?.paths.seek('reveal', 'end');
  walkOwns = false;
}

machine.subscribe((next, prev) => {
  seekHold = false;
  if (next.name !== 'reveal') stopIntro();
  // Left before its end (browser back, Motion off): the walk-in's sound must stop with it.
  if (walkOwns && prev.name === 'walkIn') bus.emit('walkin:beat', { room: prev.room, beat: 'interrupted', skipped: true });
  stopWalk();
  if (next.name === 'court' || (next.name === 'walkIn' && hasWalk(next.room))) {
    // The way back and the walk-ins carry on from the live head angle: a running turn is handed over, not landed.
    turnSeq++;
    turnOwns = false;
  } else landTurn();
  if (!inWalkOfFame(next)) ui.placeFrameLabels(null);
  if (standingIn(next) === null) {
    ui.placeRoomLabels(null);
    ui.setRoomTurn(null);
    ui.setHeading(null);
  }
  syncFrontDoor(next);
  endTimelines(next);
  if (next.name === 'reveal' && ui.mode() === 'motion') {
    armSkip(() => {
      if (intro !== null) intro.paths.skipToEnd();
      else endReveal();
    });
    void startIntro();
  }
  // startBack still needs the locker that was faced in the room, to walk back from there.
  const back = startBack(next, prev);
  if (next.name === 'court' && 'room' in prev) facing = { place: 'court', id: prev.room };
  else if (next.name === 'room' && prev.name === 'exhibit' && prev.room === next.room) facing = { place: prev.room, id: prev.id };
  else if (next.name !== 'walkIn' && facing?.place !== standingIn(next)) facing = null;
  if (back) return;
  showing = showPlace(next).catch(onSceneError);
  if (next.name === 'walkIn' && hasWalk(next.room)) void startWalk(next.room);
});
syncFrontDoor();

bus.on('mode:changed', ({ mode: next }) => {
  syncFrontDoor();
  if (next === 'simple') dropHeldDoor();
  if (next === 'motion') void loadScene();
  scene?.setPaused(shouldPause());
  // Showing the stage again resets the canvas; redraw once if paused behind an open exhibit.
  if (next === 'motion' && scene !== null && shouldPause()) scene.renderNow().catch(onSceneError);
  syncFrameLabels();
  syncRoomView();
  // The window may have changed shape while the stage was hidden.
  if (next === 'motion') standAgain();
});

document.addEventListener('visibilitychange', () => {
  scene?.setPaused(shouldPause());
});

if (mode === 'motion') {
  // After first paint, so the HTML shell and front door render before three.js is fetched.
  // Re-check the mode: the visitor may have switched to simple before the load starts.
  afterFirstPaintAndIdle(() => {
    if (ui.mode() !== 'motion') return;
    void loadScene();
    // The intro's camera paths, so the make never waits on a download.
    if (wantsDoor()) void import('./paths').catch(() => undefined);
  });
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
  // Beat labels per timeline, read once from a paths instance that never plays.
  const beatLabels: Partial<Record<PathId, string[]>> = {};
  void import('./paths').then(({ createPaths }) => {
    const probe = createPaths({ scene: new Promise(() => undefined), frontDoor: null, doorLayer: null, reducedMotion });
    for (const id of ['frontdoor', 'reveal', ...WALK_ROOMS] as const) beatLabels[id] = probe.labels(id);
  }).catch((error: unknown) => console.error(error));

  const hall: HallDebug = {
    async seek(label, path = 'reveal') {
      if (label !== 'end' && path !== 'frontdoor' && path !== 'reveal' && hasWalk(path)) {
        // Walk-in beats: from the court this picks the room, then holds the walk-in on that beat.
        if (ui.mode() !== 'motion') throw new Error('beat labels play in motion mode only');
        if (machine.state().name === 'court') machine.send({ type: 'PICK', target: { kind: 'room', room: path } });
        if (machine.state().name !== 'walkIn') throw new Error('walk-in beats need the court: open /court first');
        const run = await loadWalks(await readyScene());
        // The run in progress is replaced by this held frame.
        walkSeq++;
        walkOwns = true;
        await run.scene.prepareRoom(path);
        run.paths.seek(path, label);
        await run.placing;
        seekHold = true;
        run.scene.setPaused(true);
        await run.scene.renderNow();
        return;
      }
      if (label !== 'end') {
        // Intro beats: from the front door this makes the shot, then holds the reveal on that beat.
        if (ui.mode() !== 'motion') throw new Error('beat labels play in motion mode only');
        if (machine.state().name === 'frontDoor') machine.send({ type: 'SHOT_MADE' });
        if (machine.state().name !== 'reveal') throw new Error('intro beats need the front door: open / first');
        const run = await startIntro();
        if (run === null) throw new Error('the intro did not start');
        await readyScene();
        run.held = true;
        run.paths.seek(path, label);
        seekHold = true;
        scene?.setPaused(true);
        await scene?.renderNow();
        return;
      }
      const state = machine.state();
      if (state.name === 'reveal' || state.name === 'walkIn') machine.send({ type: 'TIMELINE_END' });
      // In motion mode, wait for the scene so the promise resolves after the frame has rendered.
      if (ui.mode() === 'motion') await loadScene();
      const active = scene;
      if (active !== null) {
        seekHold = true;
        await showPlace(machine.state()).catch(onSceneError);
        if (scene === active) await active.renderNow();
      }
    },
    state: () => machine.state(),
    mode: () => ui.mode(),
    labels: (path = 'reveal') => beatLabels[path] ?? ['end'],
    async door(beat) {
      if (!wantsDoor()) throw new Error('the front door is only on / in motion mode');
      await mountFrontDoor();
      if (door === null) throw new Error('front door failed to mount');
      door.api.stage(beat);
      // Resolve after the staged frame is on screen.
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    },
  };
  window.__hall = hall;
}

// The app is up: from here on a script error is no reason to fall back to the static page (index.html).
document.documentElement.dataset['started'] = 'true';
