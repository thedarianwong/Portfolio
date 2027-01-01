// SceneApi implementation: one renderer, one camera, one scene graph. Sets build on first attach and stay cached.
import * as THREE from 'three/webgpu';
import type { CameraPose, Exhibit, PickTarget, PlaceId, QualityTier, RetireLevel, RevealLight, RoomStop, SceneApi, SceneDeps, SceneLighting, ScreenRect, ShootLevel } from '../types';
import { buildArenaStaged, type ArenaContext } from './arena';
import { courtStops } from './courtLayout';
import { groupOf, PLACE_ORIGIN, type GroupId } from './layout';
import type { Picker } from './picking';
import { setLookTime } from './lighting';
import { postFor } from './look';
import { createDipPlan, createSwapper, type Swapper } from './modelSwap';
import { createGovernor, dprCapFor, TIER_SETTINGS } from './quality';
import { collectReadable, isShown, projectMeshInto, type ClearRect } from './readable';
import { coverOf, createFilm, filmDetailFor } from './film';
import { createBloomPipeline, createRenderer, requestBloom, type BackendName, type BloomPipeline } from './renderer';
import { clampLevel, REVEAL_LIGHTS, uniformLevels } from './reveal';
import { endFrame } from './rig';
import { disposeTree, type BuildContext, type BuiltSet, type StagedBuild } from './rooms/common';
import { pickKey, screenRectOf, type ProjectedPoint } from './screenRect';
import { isRetireLevel, RETIRE_LEVELS, RETIRE_REST } from './retireLayout';
import { isShootLevel, SHOOT_LEVELS, shootDrawn } from './shootLevels';
import { STANDING_LIGHT, type LevelName } from './rig';
import { isRoomMove, isWalkLight, ROOM_MOVES, uniformMoveLevels, uniformWalkLevels, WALK_LIGHTS, type MoveLevels, type WalkLevels } from './walk';

export interface SceneStats {
  backend: BackendName;
  tier: QualityTier;
  drawCalls: number;
  triangles: number;
  pixelRatio: number;
  shadows: boolean;
  bloom: boolean;
  built: GroupId[];
  active: PlaceId;
  /** Current reveal light levels, 0..1. */
  lights: Record<RevealLight, number>;
  /** Current walk-in light levels (tunnel and room), 0..1. */
  walk: WalkLevels;
  /** Current walk-in prop levels, 0 before .. 1 finished. */
  moves: MoveLevels;
}

/**
 * SceneApi plus reveal lighting (folded into SceneApi at the M3 wire step) and read-only debug
 * state for the dev harness and test-runner.
 */
export interface HallScene extends SceneApi, SceneLighting {
  stats(): SceneStats;
}

let workStops: ((exhibits: readonly Exhibit[], aspect: number) => RoomStop[]) | null = null;

// A room is built at once, or in stages (a generator): see StagedBuild.
type Builder = (ctx: BuildContext) => BuiltSet | StagedBuild;

// A room's code is loaded on first request. The Hall of Fame, the Locker room and the Film room are their own chunks.
const LOADERS: Record<GroupId, () => Promise<Builder>> = {
  court: () => Promise.resolve(buildArenaStaged),
  projects: () => import('./rooms/projects').then((m) => m.buildProjectsStaged),
  work: () =>
    import('./rooms/work').then((m) => {
      workStops = m.workStops; // the stops live with the room's code, out of the main chunk
      return m.buildWork;
    }),
  research: () => import('./rooms/research').then((m) => m.buildResearch),
  press: () => import('./rooms/press').then((m) => m.buildPress),
};

// After a new place's compile and first draw, the renderer still finishes work asynchronously: a light level raised
// in the same instant drew one black frame (measured: 0 ms fixes low and medium, high needs about 60 ms).
// showPlace runs on a covered frame, so it waits this out before it resolves.
const SETTLE_MS = 60;
const READY_WAIT_MS = 700;
/** Renderables per slice of a compile; tests set it to Infinity to see one compile call. */
export const compileTuning = { slice: 2 };
const WARM_SLICE = 6; // renderables drawn per warm-up frame
const HALL_SLICE = 2; // renderables per slice of a room's pre-warm: one slice is about one court frame's budget

export function createHallScene(deps: SceneDeps): HallScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const fog = new THREE.FogExp2(0x000000, deps.palettes.court.fogDensity);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(60, 16 / 10, 0.1, 160);

  const built = new Map<GroupId, BuiltSet>();
  let renderer: THREE.WebGPURenderer | null = null;
  let pipeline: BloomPipeline | null = null;
  let picker: Picker | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let onMove: ((e: PointerEvent) => void) | null = null;
  let onLeave: (() => void) | null = null;
  let canvasEl: HTMLCanvasElement | null = null;
  let backend: BackendName = 'WebGL2';
  let tier: QualityTier = 'medium';
  let active: PlaceId = 'court';
  let paused = false;
  let disposed = false;
  let warming: Promise<void> | null = null;
  // The first compile, started by init() in slices, so the loop's first frame never builds the whole court in one long task.
  let initWarm: Promise<void> | null = null;
  let warmedEver = false;
  // Bumped by setQuality: a sliced warm draw must not start or continue once the canvas may be visible.
  let drawEpoch = 0;
  // Touch screens start at a pixel ratio of 2.5 and step down only when calm frames stay slow (quality.ts).
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const governor = createGovernor();
  let lastTickAt = 0;
  let lastFilmAt = 0;
  const film = createFilm();
  let gpuTimes: number[] | null = null;
  // The camera moving (a turn or a walk-in) is not calm: preparing other rooms waits, and the resolution never steps then.
  let lastMoveAt = -1e9;
  const lastPose = new Float32Array(7);
  const calm = (): boolean => performance.now() - lastMoveAt > 350;
  // Places a visit asked for: their build never waits for calm.
  const demanded = new Set<GroupId>();
  let stopOverlay: (() => void) | null = null;
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Set once a real frame is requested (renderNow or an unpaused loop). Until then resize() never draws,
  // so a paused scene behind the front door does no synchronous GPU work.
  let framed = false;
  let redrawAfterWarm = false;
  const pending = new Map<GroupId, Promise<void>>();
  // Every light starts lit, so deep links, skips and M2 behaviour stay lit until a reveal dims them.
  const levels = uniformLevels(1);
  // The court's lights as drawn are the levels times `shade`: 1 normally; the dress-up (below) takes it to 0 for a moment.
  let shade = 1;
  const walk = uniformWalkLevels(1);
  const moves = uniformMoveLevels(1);
  const retire: Record<RetireLevel, number> = { ...RETIRE_REST };
  /** Shoot Around's levels: all 0 on the standing court. */
  const shoot: Record<ShootLevel, number> = { 'shoot:key': 0, 'shoot:play': 0, 'shoot:flight': 0 };
  /** The place whose standing light is applied (attachRoom); a place the paths light themselves is left alone. */
  let standing: PlaceId | null = null;
  // The tier each set's shaders were last compiled for; a set shown for the first time, or after a tier change, compiles first.
  const compiledTier = new Map<GroupId, QualityTier>();
  // showPlace calls run one after another, so the last request is the one that stays shown.
  let swapChain: Promise<void> = Promise.resolve();
  // Shared by attachRoom and showPlace: every request takes the next number, and a request that finds a
  // newer one after any wait ends without activating, so the newest request always wins.
  let request = 0;
  // The hall pre-warm (prepareRoom): the places warmed for the current tier and pipeline, the one in flight,
  // and a counter that stops its draw slices when a visit starts or the tier changes.
  const preheated = new Map<GroupId, string>();
  let preheating: Promise<void> | null = null;
  let preheatEpoch = 0;
  // The place a showPlace last asked for: its pre-warm is never restarted behind a visit (a walk-in's own
  // prepareRoom calls arrive while the turn plays; the heavy work belongs in the black, not there).
  let visiting: GroupId | null = null;

  const applyLevels = (set: BuiltSet): void => {
    if (!set.reveal) return;
    for (const l of REVEAL_LIGHTS) set.reveal[l].value = levels[l] * shade;
  };

  const need = (): THREE.WebGPURenderer => {
    if (!renderer) throw new Error('Scene is not initialised: call init() first.');
    return renderer;
  };

  // Shoot Around's lights are the court's lights too: the dress-up's dark (shade) takes them down with the rest.
  const applyShoot = (set: BuiltSet): void => {
    if (set.setShootLevel) for (const l of SHOOT_LEVELS) set.setShootLevel(l, shootDrawn(l, shoot[l], shade));
  };

  const applyWalk = (set: BuiltSet): void => {
    if (set.setWalkLevel) for (const l of WALK_LIGHTS) set.setWalkLevel(l, walk[l]);
    if (set.setMoveLevel) for (const m of ROOM_MOVES) set.setMoveLevel(m, moves[m]);
    if (set.setRetireLevel) for (const l of RETIRE_LEVELS) set.setRetireLevel(l, retire[l] as number);
    applyShoot(set);
  };

  // A room's standing light (a deep link plays no timeline; a walk-in ends in it). Leaving the room puts the standing court back.
  const setStanding = (place: PlaceId): void => {
    const next = STANDING_LIGHT[place] ? place : null;
    if (next === standing) return;
    const table = next ? STANDING_LIGHT[next] : undefined;
    const at = (l: LevelName, rest: number): number => clampLevel(table?.[l] ?? rest);
    standing = next;
    for (const l of REVEAL_LIGHTS) levels[l] = at(l, 1);
    for (const l of WALK_LIGHTS) walk[l] = at(l, 1);
    for (const l of RETIRE_LEVELS) retire[l] = at(l, RETIRE_REST[l]);
    for (const l of SHOOT_LEVELS) shoot[l] = at(l, 0);
    built.forEach((set) => {
      applyLevels(set);
      applyWalk(set);
    });
  };
  /** The level a light stands at in the place on show: where the models may dress the court. */
  const full = (l: RevealLight): boolean => levels[l] >= (STANDING_LIGHT[active]?.[l] ?? 1) - 0.01;

  // Adds a finished set to the scene, hidden. A staged room reaches here only when it is complete.
  const finishBuild = (id: GroupId, set: BuiltSet): void => {
    const o = PLACE_ORIGIN[id];
    set.group.position.set(o.x, o.y, o.z);
    set.group.visible = false;
    scene.add(set.group);
    built.set(id, set);
    readable.set(id, collectReadable(set.group));
    applyShadows(set);
    applyLevels(set);
    applyWalk(set);
  };

  // Runs a builder. A staged one yields between its steps: the page draws a frame in each gap, a yielded
  // promise (a font) is waited for briefly, and a disposed scene or a set built meanwhile ends it. The set is
  // not in the scene until it is whole.
  const build = async (id: GroupId, builder: Builder): Promise<void> => {
    const ctx: ArenaContext = { exhibits: deps.exhibits, palette: deps.palettes[id], palettes: deps.palettes, tier, roomNames: deps.roomNames, hallOf: deps.hallOf };
    const made = builder(ctx);
    if ('group' in made) {
      finishBuild(id, made);
      return;
    }
    let step = made.next();
    while (!step.done) {
      await (step.value instanceof Promise
        ? Promise.race([step.value, new Promise<void>((resolve) => window.setTimeout(resolve, READY_WAIT_MS))])
        : demanded.has(id) || id === 'court' ? nextFrame() : quiet(() => demanded.has(id)));
      if (disposed || built.has(id)) {
        made.return(undefined as never);
        return;
      }
      step = made.next();
    }
    if (!disposed && !built.has(id)) finishBuild(id, step.value);
  };

  // Loads the set's code and builds it hidden. A request while one is loading shares it; a failure is not
  // kept, so the next request tries again; a scene disposed meanwhile builds nothing.
  const ensureBuilt = (id: GroupId): Promise<void> => {
    if (built.has(id)) return Promise.resolve();
    let job = pending.get(id);
    if (!job) {
      job = LOADERS[id]()
        .then(async (builder) => {
          if (!disposed && !built.has(id)) await build(id, builder);
          // A late asset (the Hall of Fame's font) is waited for only briefly: its flags repaint when it arrives.
          const late = built.get(id)?.ready;
          if (late && !disposed) return Promise.race([late, new Promise<void>((resolve) => window.setTimeout(resolve, READY_WAIT_MS))]);
          return undefined;
        })
        .finally(() => {
          pending.delete(id);
        });
      pending.set(id, job);
    }
    return job;
  };

  const applyShadows = (set: BuiltSet): void => {
    const size = TIER_SETTINGS[tier].shadowMapSize;
    for (const light of set.shadowLights) {
      const was = light.castShadow;
      light.castShadow = size > 0;
      if (size > 0 && light.shadow.mapSize.x !== size) {
        light.shadow.mapSize.set(size, size);
        light.shadow.map?.dispose();
        light.shadow.map = null;
      }
      if (was !== light.castShadow) light.shadow.needsUpdate = true;
    }
    set.onTier?.(tier);
  };

  const applyTier = (): void => {
    const r = need();
    const s = TIER_SETTINGS[tier];
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCapFor(tier, coarse, governor.step)));
    r.shadowMap.enabled = s.shadowMapSize > 0;
    built.forEach(applyShadows);
    // One post pipeline per tier: bloom on high, grain on high and medium, vignette everywhere.
    // The film pass runs on every tier; phones get the lighter version of it (film.ts).
    const detail = filmDetailFor(tier, typeof window === 'undefined' ? '' : window.location.search);
    const post = { bloom: s.bloom, vignette: postFor(tier).vignette, film: { film, detail } };
    const key = `${post.bloom}|${post.vignette}|${detail.inkReads}|${detail.motes}`;
    if (pipeline && pipeline.key !== key) {
      pipeline.dispose();
      pipeline = null;
    }
    pipeline ??= createBloomPipeline(r, scene, camera, post);
    if (s.bloom && pipeline.bloom === false) requestBloom(); // started without it: the chunk is fetched for the next rebuild
    resize();
  };

  const resize = (): void => {
    if (!renderer || !canvasEl) return;
    const w = canvasEl.clientWidth || window.innerWidth;
    const h = canvasEl.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // setSize clears the canvas; with the loop stopped nothing would redraw it (rotating a phone
    // under an open exhibit showed black). Draw one frame now.
    if (paused && framed) {
      // A warm-up leaves the renderer pointed at the pass target; redraw once it ends.
      if (warming) redrawAfterWarm = true;
      else frame();
    }
  };

  const activate = (place: PlaceId): void => {
    built.get(groupOf(active))?.setHover?.(null);
    // The grade follows the place on show. It changes at once when nobody can see the change: nothing drawn yet, a held
    // frame, reduced motion, or the picture black (a walk-in's black). Anything else (court to Shoot Around) glides.
    film.blend.setRoom(place, !framed || paused || reduceMotion || litness() <= 0.01);
    active = place;
    const g = groupOf(place);
    built.forEach((set, id) => {
      set.group.visible = id === g;
    });
    fog.density = deps.palettes[place].fogDensity;
    built.get(g)?.fit?.(camera);
    swapper?.check();
  };

  // The meshes that carry words, by place: the film keeps its light off them (readable.ts).
  const readable = new Map<GroupId, THREE.Mesh[]>();
  let readableSwaps = 0;
  /** The court group's marked meshes again: after a model swap, or when Shoot Around's code comes in. */
  const recollectCourt = (): void => {
    const court = built.get('court');
    if (court) readable.set('court', collectReadable(court.group));
  };
  // The zones of this frame, in boxes allocated once (the list only grows): nothing is created per frame.
  const zones: ClearRect[] = [];
  const keepClear = (): void => {
    // A model that replaced a coded shape carries the words now: look again when one has come in.
    const placed = swapper?.swapped().length ?? 0;
    if (placed !== readableSwaps) {
      readableSwaps = placed;
      recollectCourt();
    }
    const list = readable.get(groupOf(active));
    let n = 0;
    if (list && list.length > 0) {
      camera.updateMatrixWorld();
      for (let i = 0; i < list.length; i++) {
        const m = list[i] as THREE.Mesh;
        if (!isShown(m)) continue;
        const r = (zones[n] ??= { x0: 0, y0: 0, x1: 0, y1: 0 });
        if (projectMeshInto(m, camera, r)) n++;
      }
    }
    film.setClear(zones, n);
  };
  // How lit the picture is right now: the film pass adds no light to a black frame. On the court's group (court, Retirement, Shoot
  // Around) that is the reveal lights and the gym's key; in a room it is the room's own lights, not the corridor's, which stay up
  // while the room is still dark.
  const litness = (): number =>
    groupOf(active) === 'court'
      ? coverOf([...REVEAL_LIGHTS.map((l) => levels[l] * shade), walk.tunnel * shade, shoot['shoot:key'] * shade])
      : coverOf(WALK_LIGHTS.filter((l) => l !== 'tunnel').map((l) => walk[l]));

  // Blender models replace coded shapes only while the court is covered: before its first frame, while another place is shown,
  // or while every reveal light is dark (behind the front door, in a walk-in's black). Never in view.
  let swapper: Swapper | null = null;
  let faced: string | null = null;
  // A deep link holds its first frame dark for up to HOLD_MS so the models are in before anyone sees the court. Models later than that
  // go in during one short dip of the lights while the visitor stands still, or in the next covered moment, whichever is first.
  const HOLD_MS = 1200;
  const HOLD_CAP_MS = 4000;
  const DIP_MS = 130;
  const RISE_MS = 320;
  let dress: { phase: 'idle' | 'hold' | 'dip' | 'rise'; at: number; started: boolean } = { phase: 'idle', at: 0, started: false };
  const dipPlan = createDipPlan();
  let modelsAt = 0;
  // Shoot Around plays on a dark court that is in view, so it is never a covered moment. The test is the light, not the place: during
  // a walk-in `active` is still 'court' while the key light comes up, and on the way back it is still 'personal' while the black holds.
  const shootLit = (): boolean => shoot['shoot:key'] * shade > 0.01;
  const dark = (): boolean => !shootLit() && REVEAL_LIGHTS.every((l) => levels[l] * shade <= 0.01);
  const allIn = (): boolean => !!swapper && swapper.swapped().length + swapper.waiting() >= (built.get('court')?.models?.length ?? 0);
  const courtCovered = (): boolean => {
    // Not while a compile runs: the models come in the moment it ends (see initWarm), so the hold is not longer, and what a warm-up
    // collected before the swap is never restored over it.
    if (warming || initWarm) return false;
    if (!framed || groupOf(active) !== 'court') return true;
    if (dress.phase === 'hold') return !shootLit() && (allIn() || performance.now() - dress.at > HOLD_MS);
    return dark();
  };
  const setShade = (k: number): void => {
    shade = k;
    built.forEach(applyLevels);
    built.forEach(applyShoot);
  };
  /** Ends the dark of a hold, dip or rise at once and marks the room as shown, so no hold starts after it. */
  const liftDress = (): void => {
    const was = dress.phase !== 'idle';
    dress = { phase: 'idle', at: performance.now(), started: true };
    if (!was && shade === 1) return;
    dipPlan.abort();
    setShade(1);
    swapper?.check();
    if (!renderer || disposed) return;
    if (warming || initWarm) redrawAfterWarm = true;
    else frame();
  };
  const dressTick = (now: number): void => {
    const set = built.get('court');
    if (!swapper || !set?.models || !framed || groupOf(active) !== 'court' || warming) return;
    const done = swapper.swapped().length >= set.models.length;
    if (dress.phase === 'idle') {
      // A first look at the court, or at Shoot Around by a direct link, is held dark until the models are in (the same gym in both).
      if (!dress.started && !done && (REVEAL_LIGHTS.some((l) => levels[l] > 0.99) || shoot['shoot:key'] > 0.99)) {
        dress = { phase: 'hold', at: now, started: true };
        setShade(0);
      } else if (
        !initWarm &&
        dipPlan.due({ done, waiting: swapper.waiting(), pending: swapper.pending(), sinceStartMs: now - modelsAt }) &&
        calm() && !shootLit() && REVEAL_LIGHTS.every(full) && !reduceMotion
      ) {
        // One dip for every model that has landed by now; later ones wait for the next covered moment.
        dipPlan.begin();
        dress = { phase: 'dip', at: now, started: true };
      }
      return;
    }
    if (dress.phase === 'hold') {
      swapper.check();
      // While the first compile runs nothing can swap (courtCovered), so the hold does not end on a full set of models or on HOLD_MS:
      // it waits for the compile, up to HOLD_CAP_MS (a stuck compile never leaves the court dark longer; the dip then brings the models).
      const held = now - dress.at;
      if (done || (!initWarm && (held > HOLD_MS || allIn())) || held > HOLD_CAP_MS) {
        swapper.check();
        dress = { phase: 'rise', at: now, started: true };
      }
    } else if (dress.phase === 'dip') {
      const k = 1 - (now - dress.at) / DIP_MS;
      if (k > 0 && calm()) setShade(k);
      else if (!calm()) {
        // A turn aborts the dip: the lights come back, and the dip is still owed for when the visitor is still again.
        setShade(1);
        dipPlan.abort();
        dress = { phase: 'idle', at: now, started: true };
      } else {
        setShade(0);
        swapper.check();
        dress = { phase: 'rise', at: now, started: true };
      }
    } else {
      const k = Math.min(1, (now - dress.at) / RISE_MS);
      setShade(k);
      if (k >= 1) dress = { phase: 'idle', at: now, started: true };
    }
  };
  // Shoot Around's code and icons come in the first time the room is asked for; its new materials compile in the dark, like a model's.
  const shootIn = async (): Promise<void> => {
    const set = built.get('court');
    if (!set?.loadShoot) return;
    const fresh = await set.loadShoot().catch(() => false);
    if (fresh) recollectCourt();
    if (fresh && renderer && warmedEver && !warming && !disposed) warming = warmJob(renderer, false);
  };
  const startModels = (): void => {
    const set = built.get('court');
    if (!set?.models?.length || swapper) return;
    swapper = createSwapper({
      slots: set.models,
      load: (name) => import('./courtModels').then((m) => m.loadCourtModel(name)),
      covered: courtCovered,
      onSwapped: () => {
        set.setFaced?.(faced);
        // The new materials compile now, in the dark, not on the first lit frame.
        if (renderer && warmedEver && !warming && !disposed) warming = warmJob(renderer, false);
      },
    });
    modelsAt = performance.now();
    swapper.start();
  };

  // Counters of the last completed frame, so stats() never reads a half-reset renderer.info.
  let lastCalls = 0;
  let lastTriangles = 0;
  const frame = (): void => {
    film.cover = litness();
    keepClear();
    film.sync();
    if (pipeline) pipeline.pipeline.render();
    else need().render(scene, camera);
    const info = need().info.render;
    // Debug and preview builds with ?gputime=1: the GPU's own time for this frame, collected in window.__gpuMs for the perf bench.
    if ((import.meta.env.DEV || import.meta.env.VITE_HALL_DEBUG === '1') && gpuTimes) {
      const r = need();
      void r.resolveTimestampsAsync('render').then(() => gpuTimes?.push(r.info.render.timestamp));
    }
    lastCalls = info.drawCalls;
    lastTriangles = info.triangles;
  };

  // PassNode.compileAsync points the renderer at its own target until it ends: never draw meanwhile.
  const tick = (): void => {
    if (warming) return;
    // Haze, sway and grain follow this clock; it holds when paused, seeking or under reduced motion.
    const now = performance.now();
    if (!reduceMotion) setLookTime(now / 1000);
    // A ladder step resizes the canvas, which clears it: take the step before this frame is drawn, never after.
    if (coarse && renderer && lastTickAt > 0 && governor.feed(now - lastTickAt, calm()) !== null) applyTier();
    film.blend.step(lastFilmAt > 0 ? Math.min((now - lastFilmAt) / 1000, 0.1) : 0);
    lastFilmAt = now;
    lastTickAt = now;
    dressTick(now);
    built.get(groupOf(active))?.update?.(now, camera);
    frame();
    // A place that has been drawn has its pipelines, so a court opened by a deep link needs no recompile on the way back.
    compiledTier.set(groupOf(active), tier);
  };

  // PassNode.compileAsync does not restore the render target, MRT or context node when the compile
  // rejects, so restore them here on every path; drawing must never stay pointed at the pass target.
  const warmOnce = async (r: THREE.WebGPURenderer): Promise<void> => {
    const target = r.getRenderTarget();
    const mrt = r.getMRT();
    const contextNode = r.contextNode;
    // compile builds only what the camera frustum sees; unculled, it also builds the corridors, hoops and
    // stands that sit out of view now but are the first thing a later camera pose draws.
    const culled: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.frustumCulled) {
        o.frustumCulled = false;
        culled.push(o);
      }
    });
    // Compile in slices of a few renderables with a break between them, so no single task runs long (a throttled phone
    // built the whole court in one 676 ms task). A slice shows only its own parts; every part is shown again after.
    const parts: THREE.Object3D[] = [];
    scene.traverseVisible((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints) parts.push(o);
    });
    try {
      for (let i = 0; i < parts.length && !disposed; i += compileTuning.slice) {
        parts.forEach((o, j) => (o.visible = j >= i && j < i + compileTuning.slice));
        await (pipeline ? pipeline.scenePass.compileAsync(r) : r.compileAsync(scene, camera));
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      }
    } catch {
      // the first frame compiles lazily instead
    } finally {
      parts.forEach((o) => (o.visible = true));
      for (const o of culled) o.frustumCulled = true;
      if (!disposed) {
        r.setRenderTarget(target);
        r.setMRT(mrt);
        r.contextNode = contextNode;
      }
    }
  };

  // Compile builds programs, but the shadow-depth and post-quad node states and the first buffer uploads
  // only happen on a real draw. On the high tier that draw cost 60 to 80 ms at the reveal's first frame, so
  // draw the court here behind the door instead: a few renderables per frame, frustum culling off, so no
  // single warm frame is long. Visibility and culling are restored on every path.
  const warmDraw = async (epoch: number): Promise<void> => {
    const parts: THREE.Object3D[] = [];
    scene.traverseVisible((o) => {
      const r = o as THREE.Mesh;
      if (r.isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints) parts.push(o);
    });
    const culled = parts.filter((o) => o.frustumCulled);
    parts.forEach((o) => (o.visible = false));
    culled.forEach((o) => (o.frustumCulled = false));
    const target = renderer?.getRenderTarget() ?? null;
    try {
      for (let i = 0; i < parts.length && !disposed && epoch === drawEpoch; i += WARM_SLICE) {
        for (let j = i; j < Math.min(i + WARM_SLICE, parts.length); j++) (parts[j] as THREE.Object3D).visible = true;
        frame();
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      }
    } catch {
      // the first real frame builds the rest lazily
    } finally {
      parts.forEach((o) => (o.visible = true));
      culled.forEach((o) => (o.frustumCulled = true));
      if (!disposed && renderer) renderer.setRenderTarget(target);
    }
  };

  // The warm-up job. `draw` is false for the setQuality path: the canvas may be on screen there, so it only
  // compiles (a short first-frame cost is accepted) and never draws a partly visible court.
  const warmJob = (r: THREE.WebGPURenderer, draw: boolean): Promise<void> =>
    (async () => {
      const epoch = drawEpoch;
      const placeAtStart = groupOf(active);
      try {
        // A pre-warm compile in flight must end first: two compiles never overlap.
        if (initWarm) await initWarm;
        if (preheating) await preheating;
        // A setQuality during the warm-up swaps the pipeline: warm the new one too (bounded).
        for (let i = 0; i < 3 && !disposed; i++) {
          const used = pipeline;
          await warmOnce(r);
          if (pipeline === used) break;
        }
        if (draw && tier === 'high' && !disposed) {
          await warmDraw(epoch);
          // A setQuality stopped the slices: the new pipeline still needs its compile.
          if (epoch !== drawEpoch && !disposed) await warmOnce(r);
        }
        warmedEver = true;
        // Only the place that was visible for the whole compile counts as compiled.
        if (groupOf(active) === placeAtStart) compiledTier.set(placeAtStart, tier);
      } finally {
        warming = null;
        if (redrawAfterWarm && paused && framed && renderer && !disposed) frame();
        redrawAfterWarm = false;
      }
    })();

  const nextFrame = (): Promise<void> =>
    new Promise<void>((resolve) => {
      const t = window.setTimeout(resolve, 50); // rAF does not fire in a hidden tab
      requestAnimationFrame(() => {
        window.clearTimeout(t);
        resolve();
      });
    });

  // Resolves on a frame where the camera has been still for a moment: background work (building and pre-warming rooms) starts
  // and continues only then, so it never runs while the visitor turns or walks.
  // `stop` ends the wait early (a visit wants the place now).
  const quiet = async (stop: () => boolean = () => false): Promise<void> => {
    await nextFrame();
    while (!disposed && !calm() && !stop()) await new Promise<void>((resolve) => window.setTimeout(resolve, 120));
  };

  // Runs `fn` with only the place's group visible, its parts unculled and the camera standing inside it, then
  // puts everything back. Synchronous, so no frame of the court ever sees the swap. The compile and the draws
  // read the visible lights, the camera and the render context in this window, so they build exactly what the
  // first real frame of that place needs.
  const inPlace = <T>(id: GroupId, fn: (set: BuiltSet) => T): T | undefined => {
    const set = built.get(id);
    if (!set) return undefined;
    const shown = new Map<BuiltSet, boolean>();
    built.forEach((s) => {
      shown.set(s, s.group.visible);
      s.group.visible = s === set;
    });
    const unculled: THREE.Object3D[] = [];
    set.group.traverse((o) => {
      if (o.frustumCulled) {
        o.frustumCulled = false;
        unculled.push(o);
      }
    });
    const savedPos = camera.position.clone();
    const savedQuat = camera.quaternion.clone();
    const savedFov = camera.fov;
    const savedDensity = fog.density;
    const pose = endFrame(id as PlaceId, camera.aspect);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    fog.density = deps.palettes[id as PlaceId].fogDensity;
    try {
      return fn(set);
    } finally {
      camera.position.copy(savedPos);
      camera.quaternion.copy(savedQuat);
      camera.fov = savedFov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      fog.density = savedDensity;
      for (const o of unculled) o.frustumCulled = true;
      shown.forEach((v, s) => {
        s.group.visible = v;
      });
    }
  };

  // Draws the place once, off screen, in slices of two renderables while the visitor is still on the court.
  // The draws build everything a first frame needs (shaders, pipelines, shadow and post states, buffer and
  // texture uploads) a little at a time, from inside the place with its own lights, into a target that matches
  // the scene pass's (size, samples, type, depth). compileAsync is not used: three keeps renderer state set
  // across its awaits, so a court frame drawn meanwhile is invalid on WebGPU (measured: the output texture is
  // written and sampled in one pass), and drawing into the pass's own texture is invalid too.
  const preheatKey = (): string => `${tier}|${pipeline ? pipeline.key : 'direct'}`;
  const preheat = async (id: GroupId, epoch: number): Promise<void> => {
    const r = renderer;
    const key = preheatKey();
    const live = (): boolean => !disposed && renderer === r && epoch === preheatEpoch && preheatKey() === key;
    if (!r || id === 'court' || !live()) return;
    while (warming || initWarm) await (warming ?? initWarm);
    if (!live()) return;
    // A pre-warm never draws on the visible canvas, on any tier: with the post pass it uses a twin of the pass's target; without one
    // (the low tier) a small target of its own. The shaders it builds are the same; only the output format differs.
    const target = pipeline?.scenePass.renderTarget ?? null;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const direct = !target;
    const w = direct ? Math.max(64, Math.round(size.x / 4)) : size.x;
    const h = direct ? Math.max(64, Math.round(size.y / 4)) : size.y;
    const drawTarget: THREE.RenderTarget = new THREE.RenderTarget(w, h, target ? { type: target.texture.type, samples: target.samples } : {});
    if (target) {
      drawTarget.texture.name = 'output';
      drawTarget.depthTexture = new THREE.DepthTexture(w, h);
      drawTarget.depthTexture.name = 'depth';
    }
    const parts: THREE.Object3D[] = [];
    built.get(id)?.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints) parts.push(o);
    });
    const was = parts.map((o) => o.visible);
    try {
      for (let i = 0; i < parts.length; i += HALL_SLICE) {
        await quiet(() => !live());
        if (!live() || warming) return;
        inPlace(id, () => {
          parts.forEach((o, j) => (o.visible = (was[j] as boolean) && j >= i && j < i + HALL_SLICE));
          const saved = r.getRenderTarget();
          r.setRenderTarget(drawTarget);
          try {
            r.render(scene, camera);
          } finally {
            r.setRenderTarget(saved);
            parts.forEach((o, j) => (o.visible = was[j] as boolean));
          }
        });
      }
      if (live()) preheated.set(id, key);
    } catch {
      // the visit builds the rest lazily
    } finally {
      drawTarget.dispose();
      drawTarget.depthTexture?.dispose();
    }
  };

  // Rooms asked for while one is being pre-warmed wait here, in order, and run one at a time (M5: three rooms are asked for
  // in a row). A visit empties the queue: its own work comes first.
  const preheatQueue: GroupId[] = [];
  const startPreheat = (id: GroupId): void => {
    if (!renderer || disposed || id === 'court' || visiting === id || groupOf(active) === id || preheated.get(id) === preheatKey()) return;
    if (preheating) {
      if (!preheatQueue.includes(id)) preheatQueue.push(id);
      return;
    }
    const epoch = preheatEpoch;
    const job = preheat(id, epoch)
      .catch(() => undefined)
      .finally(() => {
        if (preheating === job) preheating = null;
        const next = preheatQueue.shift();
        if (next !== undefined && !disposed) startPreheat(next);
      });
    preheating = job;
  };

  const startLoop = (): void => {
    if (!paused) framed = true;
    need().setAnimationLoop(paused ? null : tick);
  };

  // Builds the place if needed, then swaps to it and compiles it before anything draws: `warming` stops the loop,
  // resize and renderNow until the compile ends, so no frame shows a half-built room. A set whose shaders are
  // already compiled for this tier swaps at once.
  const show = async (place: PlaceId, mine: number): Promise<void> => {
    const id = groupOf(place);
    await ensureBuilt(id);
    if (disposed || mine !== request) return;
    const r = renderer;
    if (!r) {
      activate(place);
      return;
    }
    // A visit stops the pre-warm's remaining draw slices; its compile in flight is waited for.
    preheatEpoch++;
    preheatQueue.length = 0;
    while (warming || preheating) await (warming ?? preheating);
    if (disposed || !renderer || mine !== request) return;
    activate(place);
    if (compiledTier.get(id) === tier) return;
    if (preheated.get(id) === preheatKey()) {
      compiledTier.set(id, tier);
      return;
    }
    warming = warmJob(r, true);
    await warming;
    if (disposed || !renderer || mine !== request) return;
    // Draw the new place once here, on the covered frame, then let the renderer settle (see SETTLE_MS).
    frame();
    await new Promise<void>((resolve) => window.setTimeout(resolve, SETTLE_MS));
  };

  const api: HallScene = {
    async init(canvas, initialTier) {
      canvasEl = canvas;
      const made = await createRenderer(canvas, window.location.search, TIER_SETTINGS[initialTier].bloom);
      if ((import.meta.env.DEV || import.meta.env.VITE_HALL_DEBUG === '1') && new URLSearchParams(window.location.search).get('gputime') === '1') {
        gpuTimes = [];
        (window as unknown as { __gpuMs: number[] }).__gpuMs = gpuTimes;
      }
      if (disposed) {
        made.renderer.dispose();
        return;
      }
      renderer = made.renderer;
      backend = made.backend;
      tier = initialTier;
      // The court builds in slices (a frame between each), so no task runs long; init resolves when it is whole.
      if (!built.has('court')) await build('court', buildArenaStaged);
      if (disposed) {
        made.renderer.dispose();
        return;
      }
      activate(active); // a showPlace that ran before init keeps its place
      applyTier();
      // The picker is a few hundred bytes of code nobody needs before the first tap: it comes in its own small chunk right after
      // init (long before anyone can tap a frame), so the court's first frame does not carry it.
      const loadPicker = (): Promise<typeof import('./picking')> => import('./picking');
      void loadPicker().catch(() => new Promise((r) => setTimeout(r, 2000)).then(loadPicker)).then((m) => {
        if (disposed) return;
        picker = m.createPicker({
          canvas,
          camera,
          bus: deps.bus,
          pickables: () => {
            camera.updateMatrixWorld();
            built.get(groupOf(active))?.fit?.(camera); // a tap before the first drawn frame meets the layout for this camera
            return [...built.values()].flatMap((s) => s.pickables);
          },
        });
      }).catch((e: unknown) => console.warn('3D picking is off for this visit; the links on the page still work', e));
      // Hover (mouse and pen only): the shown place may light a pickable under the pointer.
      onMove = (e: PointerEvent): void => {
        if (e.pointerType === 'touch') return;
        built.get(groupOf(active))?.setHover?.(picker ? picker.pick(e.clientX, e.clientY) : null);
      };
      onLeave = (): void => built.get(groupOf(active))?.setHover?.(null);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerleave', onLeave);
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);
      api.setCameraPose(endFrame('court'));
      lastMoveAt = -1e9; // the first pose is not a turn
      // On a touch screen (a slow CPU) the first compile runs here, in slices, before the first frame; elsewhere the first
      // frame compiles as before, which is fast enough there.
      // Never through the scene pass on WebGPU: compiling a pass before any frame has drawn makes WebGPU report the pass's depth and
      // output textures as used twice (validation errors; measured on the low tier too). So only a WebGL 2 phone on low compiles here,
      // in slices through the film pass (no such check there); a WebGPU phone compiles on its first frame, as the medium and high tiers do.
      // Measured on a 4x throttled phone on low (docs in the PR): slicing on WebGPU, by compile or by draws into the dark, does not
      // shorten the longest task, because one heavy material (the floor) builds in one piece wherever it is first met.
      if (coarse && (!pipeline || (tier === 'low' && backend === 'WebGL2'))) {
        const first = warmOnce(made.renderer)
          .catch(() => undefined)
          .then(() => {
            if (initWarm === first) initWarm = null;
            if (redrawAfterWarm && paused && framed && !disposed) frame();
            redrawAfterWarm = false;
            swapper?.check();
          });
        initWarm = first;
      }
      startLoop();
      startModels();
      // ?fps=1: a small speed readout, in debug and preview builds only (the condition is a build-time constant, so production drops it).
      if ((import.meta.env.DEV || import.meta.env.VITE_HALL_DEBUG === '1') && new URLSearchParams(window.location.search).get('fps') === '1') {
        void import('./fpsOverlay').then((m) => {
          if (!disposed) stopOverlay = m.mountFpsOverlay(() => ({ backend, tier, pixelRatio: need().getPixelRatio() }));
        });
      }
    },

    attachRoom(place) {
      const id = groupOf(place);
      demanded.add(id);
      const mine = ++request;
      setStanding(place);
      if (built.has(id)) {
        if (place === 'personal') {
          return shootIn().then(() => {
            if (!disposed && mine === request) activate(place);
          });
        }
        activate(place);
        return Promise.resolve();
      }
      return ensureBuilt(id)
        .then(() => (place === 'personal' ? shootIn() : undefined))
        .then(() => {
          if (!disposed && mine === request) activate(place);
        });
    },

    async prepareRoom(place) {
      const id = groupOf(place);
      if (!built.has(id) && !demanded.has(id) && !calm()) await quiet(() => demanded.has(id));
      await ensureBuilt(id);
      if (place === 'personal') {
        await quiet(); // a first load never freezes a turn
        await shootIn();
      }
      startPreheat(id);
    },

    showPlace(place) {
      const mine = ++request;
      standing = null; // the paths light the places they walk to
      visiting = groupOf(place);
      demanded.add(visiting);
      const result = swapChain.then(() => show(place, mine));
      swapChain = result.catch(() => {});
      return result;
    },

    setQuality(next) {
      if (next === tier) return;
      tier = next;
      if (renderer) applyTier();
      // A new tier can need a new pipeline and shadow states: warm them again if the court was warmed before.
      // Compile only: the canvas may be visible, so the sliced draw never runs here, and one already
      // running stops at its next slice (drawEpoch).
      drawEpoch++;
      preheatEpoch++;
      preheated.clear();
      if (renderer && warmedEver && !warming) warming = warmJob(renderer, false);
      deps.bus.emit('quality:changed', { tier });
    },

    setFaced(id) {
      faced = id;
      built.get('court')?.setFaced?.(id);
    },

    setCameraPose(pose: CameraPose) {
      const next = [pose.position.x, pose.position.y, pose.position.z, pose.target.x, pose.target.y, pose.target.z, pose.fov];
      if (next.some((v, i) => Math.abs(v - (lastPose[i] as number)) > 1e-4)) {
        lastPose.set(next);
        lastMoveAt = performance.now();
      }
      camera.position.set(pose.position.x, pose.position.y, pose.position.z);
      camera.fov = pose.fov;
      camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
      camera.updateProjectionMatrix();
    },

    endFrame: (place) => endFrame(place, camera.aspect),

    roomStops(place): readonly RoomStop[] {
      // The court's five (M5-C) are the same on every screen and need no code to load.
      if (place === 'court') return courtStops();
      // Empty until the room's code is in: nobody stands in a room that is not built.
      return place === 'work' && workStops ? workStops(deps.exhibits, camera.aspect) : [];
    },

    pick(clientX, clientY): PickTarget | null {
      return picker ? picker.pick(clientX, clientY) : null;
    },

    async renderNow() {
      if (!renderer) return;
      framed = true;
      if (paused) liftDress();
      if (paused || reduceMotion) film.blend.settle(); // a held frame shows the grade at rest, so captures repeat
      while (warming || initWarm) await (warming ?? initWarm);
      if (disposed || !renderer) return;
      // Props that follow the camera (the Locker room's phone) are placed for the pose just set, so a capture sees them.
      built.get(groupOf(active))?.update?.(performance.now(), camera);
      const nextFrame = (): Promise<void> =>
        new Promise<void>((resolve) => {
          const t = window.setTimeout(resolve, 100); // rAF does not fire in a hidden tab
          requestAnimationFrame(() => {
            window.clearTimeout(t);
            resolve();
          });
        });
      frame();
      compiledTier.set(groupOf(active), tier);
      await nextFrame();
      // With a post pipeline the first frame after a change shows the one before it: a held frame (paused, seeking) draws once more.
      if (pipeline) {
        frame();
        await nextFrame();
      }
    },

    warmUp() {
      const r = renderer;
      if (!r || disposed) return Promise.resolve();
      // compileAsync builds pipelines for the whole attached set (frustum culling off) without drawing.
      // On the high tier the court is then drawn in slices (warmDraw) to build what only a draw builds:
      // shadow-depth and post-quad node states and the first buffer uploads. Calls share one in-flight
      // job; a failure only means the first frame builds lazily, so it never rejects. Frames on the high
      // tier render through the bloom pass's own render target, so warm that pass; other tiers draw
      // straight to the canvas and build the shadow and post states on their first frame (measured
      // under 50 ms there).
      warming ??= initWarm
        ? (async () => {
            await initWarm;
            await warmJob(r, true);
          })()
        : warmJob(r, true);
      return warming;
    },

    setLightLevel(light, level) {
      if (light in levels) {
        levels[light as RevealLight] = clampLevel(level);
        built.forEach(applyLevels);
        swapper?.check();
      } else if (isWalkLight(light)) {
        walk[light] = clampLevel(level);
        built.forEach((set) => set.setWalkLevel?.(light, walk[light]));
      } else if (isRetireLevel(light)) {
        retire[light] = clampLevel(level);
        built.forEach((set) => set.setRetireLevel?.(light, retire[light] as number));
      } else if (isShootLevel(light)) {
        shoot[light] = clampLevel(level);
        built.forEach((set) => set.setShootLevel?.(light, shootDrawn(light, shoot[light], shade)));
      } else if (isRoomMove(light)) {
        moves[light] = clampLevel(level);
        built.forEach((set) => set.setMoveLevel?.(light, moves[light]));
      }
    },

    screenRect(target: PickTarget): ScreenRect | null {
      const set = built.get(groupOf(active));
      if (!renderer || !canvasEl || !set) return null;
      set.fit?.(camera); // the layout for the camera's present shape, whether or not a frame has been drawn since the pose or the resize
      const key = pickKey(target);
      const ofKey = set.pickables.filter((m) => {
        const t = m.userData.pick as PickTarget | undefined;
        return t !== undefined && pickKey(t) === key;
      });
      // A proxy is an invisible hit target; it gives its rect only when nothing drawn shares its key (a dressed jersey's coded shape).
      const drawn = ofKey.filter((m) => !(m.userData.pickProxy as boolean | undefined));
      const meshes = drawn.length > 0 ? drawn : ofKey;
      if (meshes.length === 0) return null;
      set.group.updateWorldMatrix(true, true);
      camera.updateMatrixWorld();
      // The corners of each mesh's own box (its screenBox when it names one: a locker's open face), moved to the world.
      // Not the world box of a turned mesh, which grows with the turn and would overlap its neighbours.
      const points: ProjectedPoint[] = [];
      const p = new THREE.Vector3();
      const local = new THREE.Box3();
      for (const m of meshes) {
        const sb = m.userData.screenBox as number[] | undefined;
        if (sb) local.set(new THREE.Vector3(sb[0], sb[1], sb[2]), new THREE.Vector3(sb[3], sb[4], sb[5]));
        else {
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          local.copy(m.geometry.boundingBox!);
        }
        m.updateWorldMatrix(true, false);
        for (const x of [local.min.x, local.max.x])
          for (const y of [local.min.y, local.max.y])
            for (const z of [local.min.z, local.max.z]) {
              p.set(x, y, z).applyMatrix4(m.matrixWorld);
              const behind = p.clone().applyMatrix4(camera.matrixWorldInverse).z >= -camera.near;
              p.project(camera);
              points.push({ x: p.x, y: p.y, behind });
            }
      }
      const bounds = canvasEl.getBoundingClientRect?.();
      const view = bounds
        ? { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height }
        : { left: 0, top: 0, width: canvasEl.clientWidth, height: canvasEl.clientHeight };
      return screenRectOf(points, view);
    },

    setPaused(next) {
      paused = next;
      // A pop-up (or a held frame) is a picture someone looks at: the dress-up's dark lifts now, and is never started after the room was shown.
      if (next && framed) liftDress();
      if (renderer) startLoop();
    },

    stats() {
      return {
        backend,
        tier,
        drawCalls: lastCalls,
        triangles: lastTriangles,
        pixelRatio: need().getPixelRatio(),
        shadows: need().shadowMap.enabled,
        bloom: pipeline?.bloom ?? false,
        built: [...built.keys()],
        active,
        lights: { ...levels },
        walk: { ...walk },
        moves: { ...moves },
      };
    },

    dispose() {
      disposed = true;
      stopOverlay?.();
      swapper?.dispose();
      preheatQueue.length = 0;
      picker?.dispose();
      if (onMove) canvasEl?.removeEventListener('pointermove', onMove);
      if (onLeave) canvasEl?.removeEventListener('pointerleave', onLeave);
      resizeObserver?.disconnect();
      pipeline?.dispose();
      film.dispose();
      renderer?.setAnimationLoop(null);
      built.forEach((set) => {
        scene.remove(set.group);
        set.shadowLights.forEach((l) => l.shadow.map?.dispose());
        disposeTree(set.group);
        set.dispose?.();
      });
      built.clear();
      renderer?.dispose();
      renderer = null;
      pipeline = null;
    },
  };
  return api;
}
