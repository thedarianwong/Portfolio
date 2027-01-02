// Renderer setup ported from M1-4 spike lane A (ADR-001): WebGPURenderer with automatic WebGL 2 fallback.
import * as THREE from 'three/webgpu';
import { float, length, pass, screenUV, smoothstep } from 'three/tsl';
import type { Film, FilmDetail } from './film';
import { COURT_LOOK } from './look';
import { loadBloom } from './bloomLoad';
import { browserEnv, probeSupport } from './support';

/** The bloom node comes in its own small chunk while the renderer starts, so the first court frame's code does not carry it. */
type BloomFn = typeof import('three/addons/tsl/display/BloomNode.js').bloom;
let bloom: BloomFn | null = null;

/** A tier change to a bloom tier on a page that started without it: fetch the chunk now, for the next pipeline built. */
export function requestBloom(): void {
  if (bloom) return;
  const b = loadBloom<BloomFn>(true, () => import('three/addons/tsl/display/BloomNode.js').then((m) => m.bloom));
  void b.late.then((f) => (bloom ??= f));
}

export class HallUnsupportedError extends Error {
  override name = 'HallUnsupportedError';
}

export type BackendName = 'WebGPU' | 'WebGL2';

export interface HallRenderer {
  renderer: THREE.WebGPURenderer;
  backend: BackendName;
}

/** Rejects with HallUnsupportedError when neither WebGPU nor WebGL 2 starts (FR-19). */
export async function createRenderer(canvas: HTMLCanvasElement, search: string, wantBloom = true): Promise<HallRenderer> {
  // Starts now, in parallel with the renderer's own start, and only for a tier that draws bloom (low and medium never fetch it).
  const bloomChunk = loadBloom<BloomFn>(wantBloom, () => import('three/addons/tsl/display/BloomNode.js').then((m) => m.bloom));
  const forceWebGL = new URLSearchParams(search).get('forceWebGL') === '1';
  if (!(await probeSupport(browserEnv(), forceWebGL))) {
    throw new HallUnsupportedError('Neither WebGPU nor WebGL 2 is available.');
  }
  let renderer: THREE.WebGPURenderer | null = null;
  try {
    // ?gputime=1 (debug and preview builds only): the GPU's own time for each frame, for the perf bench (see hall.ts).
    const trackTimestamp = (import.meta.env.DEV || import.meta.env.VITE_HALL_DEBUG === '1') && new URLSearchParams(search).get('gputime') === '1';
    renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL, trackTimestamp });
    await renderer.init();
  } catch (cause) {
    renderer?.dispose();
    throw new HallUnsupportedError('Neither WebGPU nor WebGL 2 is available.', { cause });
  }
  // Fetched with the renderer's start (in parallel with it): a tier that uses bloom finds it here when its pipeline is built.
  // A chunk that fails or stalls costs only the bloom; a late one is kept for the next pipeline built (a tier change).
  bloom ??= await bloomChunk.ready;
  if (!bloom) void bloomChunk.late.then((b) => (bloom ??= b));
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.enabled = false;
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true ? 'WebGPU' : 'WebGL2';
  return { renderer, backend };
}

const BLOOM = { strength: 0.3, radius: 0.7, threshold: 1.05 } as const;

export interface PostOptions {
  bloom: boolean;
  /** From postFor(tier) in look.ts. The film look has no grain: flat painted steps read cleaner without it. */
  vignette: number;
  /** The film pass and how it is built on this tier. */
  film: { film: Film; detail: FilmDetail };
}

export interface BloomPipeline {
  pipeline: THREE.RenderPipeline;
  /** The scene pass frames render through; its compileAsync warms the pass's own render target. */
  scenePass: { compileAsync(renderer: THREE.WebGPURenderer): Promise<void>; renderTarget?: THREE.RenderTarget };
  /** True only when the bloom node is in this pipeline (the chunk came in and the tier asked for it). */
  bloom: boolean;
  /** Changing any option rebuilds the pipeline (hall.ts compares keys). */
  key: string;
  /** RenderPipeline.dispose() frees only its quad, so the pass and bloom nodes are freed here. */
  dispose(): void;
}

/**
 * Scene pass, then optional bloom (emissives only: HDR values above the threshold), vignette and grain
 * as one merged node. The grain seed is the look clock, which holds still when paused, seeking or under
 * reduced motion, so captures repeat.
 */
export function createBloomPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  o: PostOptions,
): BloomPipeline {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode('output');
  const bloomNode = o.bloom && bloom ? bloom(color, BLOOM.strength, BLOOM.radius, BLOOM.threshold) : null;
  let out = bloomNode ? color.add(bloomNode.mul(o.film.film.bloomGain)) : color;
  if (o.vignette > 0) {
    const [r0, r1] = COURT_LOOK.post.vignetteRadius;
    out = out.mul(float(1).sub(smoothstep(r0, r1, length(screenUV.sub(0.5))).mul(o.vignette)));
  }
  out = o.film.film.grade(out, scenePass, camera, o.film.detail) as never;
  pipeline.outputNode = out;
  return {
    pipeline,
    scenePass,
    bloom: bloomNode !== null,
    key: `${o.bloom}|${o.vignette}|${o.film.detail.inkReads}|${o.film.detail.motes}`,
    dispose() {
      bloomNode?.dispose();
      scenePass.dispose();
      pipeline.dispose();
    },
  };
}
