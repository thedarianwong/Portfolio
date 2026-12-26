// SceneApi implementation: one renderer, one camera, one scene graph. Sets build on first attach and stay cached.
import * as THREE from 'three/webgpu';
import type { CameraPose, PickTarget, PlaceId, QualityTier, RevealLight, SceneApi, SceneDeps, SceneLighting } from '../types';
import { buildArena } from './arena';
import { groupOf, PLACE_ORIGIN, type GroupId } from './layout';
import { createPicker, type Picker } from './picking';
import { setLookTime } from './lighting';
import { postFor } from './look';
import { TIER_SETTINGS } from './quality';
import { createBloomPipeline, createRenderer, type BackendName, type BloomPipeline } from './renderer';
import { clampLevel, REVEAL_LIGHTS, uniformLevels } from './reveal';
import { endFrame } from './rig';
import { buildProjects } from './rooms/projects';
import { buildPress } from './rooms/press';
import { buildResearch } from './rooms/research';
import { buildWork } from './rooms/work';
import { disposeTree, type BuildContext, type BuiltSet } from './rooms/common';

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
}

/**
 * SceneApi plus reveal lighting (folded into SceneApi at the M3 wire step) and read-only debug
 * state for the dev harness and test-runner.
 */
export interface HallScene extends SceneApi, SceneLighting {
  stats(): SceneStats;
}

const BUILDERS: Record<GroupId, (ctx: BuildContext) => BuiltSet> = {
  court: buildArena,
  projects: buildProjects,
  work: buildWork,
  research: buildResearch,
  press: buildPress,
};

const WARM_SLICE = 6; // renderables drawn per warm-up frame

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
  let canvasEl: HTMLCanvasElement | null = null;
  let backend: BackendName = 'WebGL2';
  let tier: QualityTier = 'medium';
  let active: PlaceId = 'court';
  let paused = false;
  let disposed = false;
  let warming: Promise<void> | null = null;
  let warmedEver = false;
  // Bumped by setQuality: a sliced warm draw must not start or continue once the canvas may be visible.
  let drawEpoch = 0;
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Set once a real frame is requested (renderNow or an unpaused loop). Until then resize() never draws,
  // so a paused scene behind the front door does no synchronous GPU work.
  let framed = false;
  let redrawAfterWarm = false;
  const pending = new Map<GroupId, Promise<void>>();
  // Every light starts lit, so deep links, skips and M2 behaviour stay lit until a reveal dims them.
  const levels = uniformLevels(1);

  const applyLevels = (set: BuiltSet): void => {
    if (!set.reveal) return;
    for (const l of REVEAL_LIGHTS) set.reveal[l].value = levels[l];
  };

  const need = (): THREE.WebGPURenderer => {
    if (!renderer) throw new Error('Scene is not initialised: call init() first.');
    return renderer;
  };

  const build = (id: GroupId): void => {
    const set = BUILDERS[id]({ exhibits: deps.exhibits, palette: deps.palettes[id], palettes: deps.palettes });
    const o = PLACE_ORIGIN[id];
    set.group.position.set(o.x, o.y, o.z);
    set.group.visible = false;
    scene.add(set.group);
    built.set(id, set);
    applyShadows(set);
    applyLevels(set);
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
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, s.dprCap));
    r.shadowMap.enabled = s.shadowMapSize > 0;
    built.forEach(applyShadows);
    // One post pipeline per tier: bloom on high, grain on high and medium, vignette everywhere.
    const post = { bloom: s.bloom, ...postFor(tier) };
    const key = `${post.bloom}|${post.grain}|${post.vignette}`;
    if (pipeline && pipeline.key !== key) {
      pipeline.dispose();
      pipeline = null;
    }
    if (post.bloom || post.grain > 0 || post.vignette > 0) pipeline ??= createBloomPipeline(r, scene, camera, post);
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
    active = place;
    const g = groupOf(place);
    built.forEach((set, id) => {
      set.group.visible = id === g;
    });
    fog.density = deps.palettes[place].fogDensity;
  };

  // Counters of the last completed frame, so stats() never reads a half-reset renderer.info.
  let lastCalls = 0;
  let lastTriangles = 0;
  const frame = (): void => {
    if (pipeline) pipeline.pipeline.render();
    else need().render(scene, camera);
    const info = need().info.render;
    lastCalls = info.drawCalls;
    lastTriangles = info.triangles;
  };

  // PassNode.compileAsync points the renderer at its own target until it ends: never draw meanwhile.
  const tick = (): void => {
    if (warming) return;
    // Haze, sway and grain follow this clock; it holds when paused, seeking or under reduced motion.
    if (!reduceMotion) setLookTime(performance.now() / 1000);
    frame();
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
    try {
      await (pipeline ? pipeline.scenePass.compileAsync(r) : r.compileAsync(scene, camera));
    } catch {
      // the first frame compiles lazily instead
    } finally {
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
      try {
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
      } finally {
        warming = null;
        if (redrawAfterWarm && paused && framed && renderer && !disposed) frame();
        redrawAfterWarm = false;
      }
    })();

  const startLoop = (): void => {
    if (!paused) framed = true;
    need().setAnimationLoop(paused ? null : tick);
  };

  const api: HallScene = {
    async init(canvas, initialTier) {
      canvasEl = canvas;
      const made = await createRenderer(canvas, window.location.search);
      if (disposed) {
        made.renderer.dispose();
        return;
      }
      renderer = made.renderer;
      backend = made.backend;
      tier = initialTier;
      build('court');
      activate('court');
      applyTier();
      picker = createPicker({
        canvas,
        camera,
        bus: deps.bus,
        pickables: () => [...built.values()].flatMap((s) => s.pickables),
      });
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);
      api.setCameraPose(endFrame('court'));
      startLoop();
    },

    attachRoom(place) {
      const id = groupOf(place);
      if (!built.has(id)) {
        let job = pending.get(id);
        if (!job) {
          job = Promise.resolve().then(() => {
            if (!disposed) build(id);
          });
          pending.set(id, job);
        }
        return job.then(() => activate(place));
      }
      activate(place);
      return Promise.resolve();
    },

    setQuality(next) {
      if (next === tier) return;
      tier = next;
      if (renderer) applyTier();
      // A new tier can need a new pipeline and shadow states: warm them again if the court was warmed before.
      // Compile only: the canvas may be visible, so the sliced draw never runs here, and one already
      // running stops at its next slice (drawEpoch).
      drawEpoch++;
      if (renderer && warmedEver && !warming) warming = warmJob(renderer, false);
      deps.bus.emit('quality:changed', { tier });
    },

    setCameraPose(pose: CameraPose) {
      camera.position.set(pose.position.x, pose.position.y, pose.position.z);
      camera.fov = pose.fov;
      camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
      camera.updateProjectionMatrix();
    },

    endFrame,

    pick(clientX, clientY): PickTarget | null {
      return picker ? picker.pick(clientX, clientY) : null;
    },

    async renderNow() {
      if (!renderer) return;
      framed = true;
      while (warming) await warming;
      if (disposed || !renderer) return;
      frame();
      await new Promise<void>((resolve) => {
        const t = window.setTimeout(resolve, 100); // rAF does not fire in a hidden tab
        requestAnimationFrame(() => {
          window.clearTimeout(t);
          resolve();
        });
      });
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
      warming ??= warmJob(r, true);
      return warming;
    },

    setLightLevel(light, level) {
      if (!(light in levels)) return;
      levels[light] = clampLevel(level);
      built.forEach(applyLevels);
    },

    setPaused(next) {
      paused = next;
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
        bloom: pipeline !== null,
        built: [...built.keys()],
        active,
        lights: { ...levels },
      };
    },

    dispose() {
      disposed = true;
      picker?.dispose();
      resizeObserver?.disconnect();
      pipeline?.dispose();
      renderer?.setAnimationLoop(null);
      built.forEach((set) => {
        scene.remove(set.group);
        set.shadowLights.forEach((l) => l.shadow.map?.dispose());
        disposeTree(set.group);
      });
      built.clear();
      renderer?.dispose();
      renderer = null;
      pipeline = null;
    },
  };
  return api;
}
