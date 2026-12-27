// Renderer setup ported from M1-4 spike lane A (ADR-001): WebGPURenderer with automatic WebGL 2 fallback.
import * as THREE from 'three/webgpu';
import { float, floor, hash, length, pass, screenCoordinate, screenUV, smoothstep } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { grainFrameNode } from './lighting';
import { COURT_LOOK } from './look';
import { browserEnv, probeSupport } from './support';

export class HallUnsupportedError extends Error {
  override name = 'HallUnsupportedError';
}

export type BackendName = 'WebGPU' | 'WebGL2';

export interface HallRenderer {
  renderer: THREE.WebGPURenderer;
  backend: BackendName;
}

/** Rejects with HallUnsupportedError when neither WebGPU nor WebGL 2 starts (FR-19). */
export async function createRenderer(canvas: HTMLCanvasElement, search: string): Promise<HallRenderer> {
  const forceWebGL = new URLSearchParams(search).get('forceWebGL') === '1';
  if (!(await probeSupport(browserEnv(), forceWebGL))) {
    throw new HallUnsupportedError('Neither WebGPU nor WebGL 2 is available.');
  }
  let renderer: THREE.WebGPURenderer | null = null;
  try {
    renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL });
    await renderer.init();
  } catch (cause) {
    renderer?.dispose();
    throw new HallUnsupportedError('Neither WebGPU nor WebGL 2 is available.', { cause });
  }
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.enabled = false;
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true ? 'WebGPU' : 'WebGL2';
  return { renderer, backend };
}

const BLOOM = { strength: 0.5, radius: 0.4, threshold: 0.9 } as const;

export interface PostOptions {
  bloom: boolean;
  /** 0 = none. Both come from postFor(tier) in look.ts. */
  grain: number;
  vignette: number;
}

export interface BloomPipeline {
  pipeline: THREE.RenderPipeline;
  /** The scene pass frames render through; its compileAsync warms the pass's own render target. */
  scenePass: { compileAsync(renderer: THREE.WebGPURenderer): Promise<void>; renderTarget?: THREE.RenderTarget };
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
  o: PostOptions = { bloom: true, grain: 0, vignette: 0 },
): BloomPipeline {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode('output');
  const bloomNode = o.bloom ? bloom(color, BLOOM.strength, BLOOM.radius, BLOOM.threshold) : null;
  let out = bloomNode ? color.add(bloomNode) : color;
  if (o.vignette > 0) {
    const [r0, r1] = COURT_LOOK.post.vignetteRadius;
    out = out.mul(float(1).sub(smoothstep(r0, r1, length(screenUV.sub(0.5))).mul(o.vignette)));
  }
  if (o.grain > 0) {
    // PCG integer hash of the pixel index plus a frame seed: white noise, no diagonal weave from sin().
    // Integer math on purpose (see grainIndex in look.ts): a float32 sum loses neighbours after minutes.
    const px = floor(screenCoordinate.x).toUint().add(floor(screenCoordinate.y).toUint().mul(4099)).add(grainFrameNode.toUint().mul(7919));
    out = out.add(hash(px as never).sub(0.5).mul(o.grain));
  }
  pipeline.outputNode = out;
  return {
    pipeline,
    scenePass,
    key: `${o.bloom}|${o.grain}|${o.vignette}`,
    dispose() {
      bloomNode?.dispose();
      scenePass.dispose();
      pipeline.dispose();
    },
  };
}
