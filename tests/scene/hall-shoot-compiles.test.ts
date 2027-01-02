// Shoot Around's materials compile once, the first time the room is attached; opening and closing interests (each one leaves the
// room and comes back to it) never recompiles the court. The first attach does compile (the room's new materials), so the count rises once.
import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FIXTURE_EXHIBITS } from './fixtures';

let compiles = 0;
// Every tier renders through the film pass, so the compile counted is the pass's own.
function countCompile(): Promise<void> {
  compiles++;
  return Promise.resolve();
}
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync: countCompile,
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
  createBloomPipeline: () => ({ key: 'x', pipeline: { render: () => {} }, scenePass: { compileAsync: countCompile, renderTarget: null }, dispose: () => {} }),
}));
vi.mock('../../src/scene/courtModels', () => ({ loadCourtModel: () => new Promise(() => {}) }));
vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), addEventListener() {}, removeEventListener() {} }));
vi.stubGlobal('document', {
  createElement: () => {
    const g = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : () => ({ addColorStop() {}, width: 10 })), set: (o, k: string, v) => ((o[k] = v), true) });
    return { width: 0, height: 0, getContext: () => g };
  },
});

const { createHallScene, compileTuning } = await import('../../src/scene/hall');
compileTuning.slice = Infinity;
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 60));

describe('Shoot Around attach', () => {
  it('compiles on the first attach only: three interests opened and closed add no compile', async () => {
    const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
    s.setPaused(true);
    await s.init(canvas, 'low');
    await s.attachRoom('court');
    await s.showPlace('court'); // the first warm-up (and its settle): after it, a new set's materials compile on attach
    await settle();
    const base = compiles;
    await s.attachRoom('personal');
    await settle();
    const first = compiles - base;
    expect(first, 'the first attach compiles the room').toBeGreaterThan(0);
    for (let i = 0; i < 3; i++) {
      await s.attachRoom('court'); // an interest opens
      await settle();
      await s.attachRoom('personal'); // and closes
      await settle();
    }
    expect(compiles - base, 'no compile after the first').toBe(first);
    s.dispose();
  }, 30000);
});
