// Renderer setup ported from M1-4 spike lane A (ADR-001): WebGPURenderer with automatic WebGL 2 fallback.
import * as THREE from 'three/webgpu';
import { abs, dot, exp, fract, max, min, mix, screenSize, sin, uniform, vec2, vec3, vec4, float, floor, hash, length, pass, screenCoordinate, screenUV, smoothstep } from 'three/tsl';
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

// one world, a different time of day in each room: sunlight, how much of it, the colour of the shade, the tint of the lit parts
type Sky = { sun: number[]; amt: number; shade: number[]; hi: number[]; lo: number[] };
const SKIES: Record<string, Sky> = {
  press: { sun: [1, 0.5, 0.2], amt: 0.6, shade: [0.03, 0.016, 0.055], hi: [1.08, 0.97, 0.88], lo: [1.05, 0.94, 1.06] },
  projects: { sun: [1, 0.5, 0.2], amt: 0.7, shade: [0.034, 0.015, 0.058], hi: [1.08, 0.97, 0.88], lo: [1.05, 0.94, 1.06] },
  court: { sun: [1, 0.5, 0.2], amt: 0.85, shade: [0.034, 0.015, 0.064], hi: [1.08, 0.97, 0.88], lo: [1.05, 0.94, 1.06] },
  personal: { sun: [1, 0.5, 0.2], amt: 0.38, shade: [0.018, 0.011, 0.042], hi: [1.08, 0.97, 0.88], lo: [1.05, 0.94, 1.06] },
  work: { sun: [1, 0.5, 0.2], amt: 0.75, shade: [0.035, 0.015, 0.06], hi: [1.08, 0.97, 0.88], lo: [1.05, 0.94, 1.06] },
  research: { sun: [1, 0.5, 0.2], amt: 0.8, shade: [0.032, 0.014, 0.062], hi: [1.08, 0.97, 0.88], lo: [1.05, 0.94, 1.06] },
  education: { sun: [1, 0.5, 0.2], amt: 0.85, shade: [0.04, 0.016, 0.078], hi: [1.08, 0.97, 0.88], lo: [1.05, 0.94, 1.06] },
};
const sky = (): Sky => SKIES[location.pathname.split('/')[1] ?? ''] ?? SKIES.court!;
const skyVec = (k: 'sun' | 'shade' | 'hi' | 'lo') => uniform(new THREE.Vector3()).onRenderUpdate((_: unknown, self: { value: THREE.Vector3 }) => { self.value.fromArray(sky()[k]); return self.value; }) as never as ReturnType<typeof vec3>;

const BLOOM = { strength: 0.3, radius: 0.7, threshold: 1.05 } as const;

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
  let out = bloomNode ? color.add(bloomNode.mul(uniform(1).onRenderUpdate(() => (/work|personal/.test(location.pathname) ? 0.12 : 1)) as never)) : color;
  if (o.vignette > 0) {
    const [r0, r1] = COURT_LOOK.post.vignetteRadius;
    out = out.mul(float(1).sub(smoothstep(r0, r1, length(screenUV.sub(0.5))).mul(o.vignette)));
  }
  if (o.grain > 1) {
    // PCG integer hash of the pixel index plus a frame seed: white noise, no diagonal weave from sin().
    // Integer math on purpose (see grainIndex in look.ts): a float32 sum loses neighbours after minutes.
    const px = floor(screenCoordinate.x).toUint().add(floor(screenCoordinate.y).toUint().mul(4099)).add(grainFrameNode.toUint().mul(7919));
    out = out.add(hash(px as never).sub(0.5).mul(o.grain));
  }
  const c0 = (out as unknown as ReturnType<typeof vec4>).rgb;
  const SUN = skyVec('sun'), SHADE = skyVec('shade'), HI = skyVec('hi'), LO = skyVec('lo');
  const AMT = uniform(0).onRenderUpdate(() => sky().amt) as never as ReturnType<typeof float>;
  // flat painted steps, as in cel animation
  const l0 = max(dot(c0, vec3(0.3, 0.55, 0.15)), 0.0001);
  const e0 = l0.sqrt().mul(7);
  const step7 = floor(e0).add(smoothstep(0.36, 0.64, fract(e0))).div(7);
  const c3 = c0.mul(mix(float(1), step7.mul(step7).div(l0).clamp(0.5, 1.6), 0.5));
  const lum = dot(c3, vec3(0.3, 0.55, 0.15));
  const sat = max(mix(vec3(lum), c3, 1.16), 0);
  const film = sat.div(0.2).pow(vec3(1.1)).mul(0.255).mul(mix(LO, HI, smoothstep(0.04, 0.6, lum)));
  const dark = float(1).sub(lum.mul(1.5).clamp(0, 1));
  // ink: a navy pen line where one thing ends and another begins
  const depthTex = scenePass.getTextureNode('depth') as never as { sample(u: unknown): { x: ReturnType<typeof float> } };
  const near = (camera as THREE.PerspectiveCamera).near;
  const inv = (ox: number, oy: number) => float(1).sub(depthTex.sample(screenUV.add(vec2(ox, oy).mul(2.1).div(screenSize))).x);
  const mid = inv(0, 0);
  const lap = (a: number, b2: number) => abs(inv(a, b2).add(inv(-a, -b2)).sub(mid.mul(2)));
  const edge = max(lap(1, 0), lap(0, 1)).div(max(mid, 0.00001));
  const far = float(near).div(max(mid, 0.00001));
  const ink = smoothstep(0.025, 0.085, edge).mul(smoothstep(24, 9, far)).mul(0.88).mul(uniform(1).onRenderUpdate(() => 1) as never);
  const drawn = mix(film, vec3(0.006, 0.022, 0.06), ink);
  const shade = SHADE.mul(dark).mul(smoothstep(1.3, 0.1, screenUV.y));
  const asp = screenSize.x.div(screenSize.y);
  const p = vec2(screenUV.x.mul(asp), screenUV.y);
  const fit = asp.clamp(0.62, 1);
  const from = p.sub(vec2(asp.mul(1.02), -0.08)).div(fit);
  const along = dot(from, vec2(-0.66, 0.75));
  const across = dot(from, vec2(0.75, 0.66));
  const bars = smoothstep(0.1, 0.6, sin(across.mul(21).add(1.1)).mul(0.5).add(0.5)).mul(0.85).add(0.15);
  const inside = smoothstep(0.36, 0.1, across.add(along.mul(0.1)).abs());
  const calm = smoothstep(0.4, 1.2, asp).mul(0.45).add(0.55);
  const clear = smoothstep(0.16, 0.56, length(vec2(screenUV.x.sub(0.5), screenUV.y.sub(0.5).mul(0.8)))).mul(0.72).add(0.28);
  const sun = clear.mul(bars).mul(inside).mul(exp(along.max(0).mul(-1.9))).mul(smoothstep(-0.1, 0.2, along)).mul(AMT).mul(calm);
  const leak = clear.mul(exp(length(from).mul(-3.1))).mul(AMT).mul(calm);
  const cell = p.mul(13).add(vec2(0.3, 0.7));
  const id = floor(cell);
  const r1 = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5453));
  const r2 = fract(sin(dot(id, vec2(269.5, 183.3))).mul(43758.5453));
  const mote = smoothstep(r1.mul(0.05).add(0.035), 0.012, length(fract(cell).sub(vec2(r1.mul(0.6).add(0.2), r2.mul(0.6).add(0.2))))).mul(smoothstep(0.45, 0.95, r2)).mul(sun.mul(1.6).add(AMT.mul(0.04)));
  const light = SUN.mul(SUN).mul(sun.mul(0.5).add(leak.mul(0.6))).add(vec3(1, 0.86, 0.6).mul(mote.mul(0.5)));
  const warm = min(sun.add(leak), 1);
  out = vec4(drawn.add(shade.mul(clear.mul(0.7).add(0.3))).mul(mix(vec3(1), SUN.mul(1.25), warm.mul(0.8))).add(light), 1) as never;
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
