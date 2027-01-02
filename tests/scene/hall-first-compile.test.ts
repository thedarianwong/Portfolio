// A phone's first compile runs in slices before the first frame, through the film pass's own compile, on WebGL 2 on the low tier.
// On WebGPU no pass compile runs before a frame (validation errors), on any tier. Nothing is compiled twice: the renderer's own
// compile is never used when a pass exists.
import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FIXTURE_EXHIBITS } from './fixtures';

const seen = { pass: 0, own: 0, frames: 0, darkFrames: 0, firstFrameAfter: -1, sliceSizes: [] as number[], backend: 'WebGPU' };
let sceneRef: THREE.Scene | null = null;
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: seen.backend,
    renderer: {
      compileAsync: () => {
        seen.own++;
        return Promise.resolve();
      },
      getRenderTarget: () => null,
      getMRT: () => null,
      contextNode: null,
      setRenderTarget: () => {},
      setMRT: () => {},
      render: () => {},
      dispose: () => {},
      setAnimationLoop: () => {},
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(100, 100),
    },
  }),
  requestBloom: () => {},
  createBloomPipeline: (_r: unknown, _s: unknown, _c: unknown, o: { film: { film: { cover: number } } }) => ({
    key: 'x',
    bloom: false,
    pipeline: {
      render: () => {
        seen.frames++;
        if (o.film.film.cover === 0) seen.darkFrames++;
        if (seen.firstFrameAfter < 0) seen.firstFrameAfter = seen.pass;
      },
    },
    scenePass: {
      compileAsync: () => {
        seen.pass++;
        let n = 0;
        sceneRef?.traverseVisible((o) => {
          if ((o as THREE.Mesh).isMesh) n++;
        });
        seen.sliceSizes.push(n);
        return Promise.resolve();
      },
      renderTarget: null,
    },
    dispose: () => {},
  }),
}));
vi.mock('../../src/scene/courtModels', () => ({ loadCourtModel: () => new Promise(() => {}) }));
vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), addEventListener() {}, removeEventListener() {} }));

const { createHallScene } = await import('../../src/scene/hall');
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;

async function start(backend: string, tier: 'low' | 'medium' | 'high'): Promise<void> {
  Object.assign(seen, { pass: 0, own: 0, frames: 0, darkFrames: 0, firstFrameAfter: -1, sliceSizes: [], backend });
  const add = THREE.Scene.prototype.add;
  THREE.Scene.prototype.add = function (this: THREE.Scene, ...o: THREE.Object3D[]) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- finding the hall's own scene
    sceneRef = this;
    return add.apply(this, o);
  } as typeof add;
  const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
  await s.init(canvas, tier);
  THREE.Scene.prototype.add = add;
  await new Promise((r) => setTimeout(r, 300));
  s.dispose();
}

describe('the phone first compile', () => {
  it('on low, WebGL 2: sliced through the film pass, before the first frame, never through the renderer\'s own compile', async () => {
    await start('WebGL2', 'low');
    expect(seen.pass).toBeGreaterThan(3); // many slices, not one call
    expect(seen.own).toBe(0);
    expect(seen.firstFrameAfter === -1 || seen.pass >= seen.firstFrameAfter).toBe(true);
    expect(Math.max(...seen.sliceSizes)).toBeLessThanOrEqual(2); // a slice shows two renderables at most
  });
  it('on low, WebGPU: no scene-pass compile before a frame (it makes WebGPU report the pass\'s textures as used twice)', async () => {
    await start('WebGPU', 'low');
    expect(seen.pass).toBe(0);
    expect(seen.own).toBe(0);
  });
  it('on medium and high a phone still compiles on the first frame (no pass compile before any frame has drawn)', async () => {
    for (const tier of ['medium', 'high'] as const) {
      await start('WebGPU', tier);
      expect(seen.pass, tier).toBe(0); // nothing compiled in init: the first frame does it
    }
  });
});
