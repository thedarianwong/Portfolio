// The rule: a warm-up draw never touches the visible canvas. A room's pre-warm (prepareRoom) draws into an off-screen target on every
// tier, with or without the post pass (the low tier has none, and used to draw on the canvas: the room's spotlight flashed on black).
import * as THREE from 'three/webgpu';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FIXTURE_EXHIBITS } from './fixtures';

let current: unknown = null;
const draws: Array<{ target: unknown; place: string }> = [];
let loop: (() => void) | null = null;
const render = vi.fn(() => {
  draws.push({ target: current, place: 'draw' });
});
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync: () => Promise.resolve(),
      getRenderTarget: () => current,
      getMRT: () => null,
      contextNode: null,
      setRenderTarget: (t: unknown) => {
        current = t;
      },
      setMRT: () => {},
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(400, 800),
      render,
      dispose: () => {},
      setAnimationLoop: (f: (() => void) | null) => {
        loop = f;
      },
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
    },
  }),
  createBloomPipeline: () => ({
    // The pipeline's own render goes to the canvas on purpose (it is the frame); the pre-warm must not use it.
    pipeline: { render: () => draws.push({ target: null, place: 'pipeline' }) },
    scenePass: { compileAsync: () => Promise.resolve(), renderTarget: new THREE.RenderTarget(400, 800, { samples: 0 }) },
    dispose: () => {},
  }),
}));

vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });

const { createHallScene } = await import('../../src/scene/hall');
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  draws.length = 0;
  current = null;
  loop = null;
  render.mockClear();
});

describe('warm-up draws stay off the canvas', () => {
  for (const tier of ['low', 'medium', 'high'] as const) {
    it(`${tier}: pre-warming every room draws only into an off-screen target`, async () => {
      const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
      await s.init(canvas, tier);
      s.setPaused(true);
      draws.length = 0;
      for (const room of ['projects', 'work', 'research'] as const) await s.prepareRoom(room);
      await sleep(400);
      const roomDraws = draws.filter((d) => d.place === 'draw');
      expect(roomDraws.length).toBeGreaterThan(0);
      expect(roomDraws.every((d) => d.target !== null)).toBe(true);
      void loop;
      s.dispose();
    });
  }
});
