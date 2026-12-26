// Renderer setup ported from M1-4 spike lane A (ADR-001): WebGPURenderer with automatic WebGL 2 fallback.
import * as THREE from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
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

export interface BloomPipeline {
  pipeline: THREE.RenderPipeline;
  /** The scene pass frames render through; its compileAsync warms the pass's own render target. */
  scenePass: { compileAsync(renderer: THREE.WebGPURenderer): Promise<void> };
  /** RenderPipeline.dispose() frees only its quad, so the pass and bloom nodes are freed here. */
  dispose(): void;
}

/** Scene pass plus bloom (emissives only: HDR values above the threshold). High tier only. */
export function createBloomPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): BloomPipeline {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode('output');
  const bloomNode = bloom(color, BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  pipeline.outputNode = color.add(bloomNode);
  return {
    pipeline,
    scenePass,
    dispose() {
      bloomNode.dispose();
      scenePass.dispose();
      pipeline.dispose();
    },
  };
}
