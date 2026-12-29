// The hall's frame order on a touch screen: a governor step resizes the canvas (which clears it), so it is taken before the frame is
// drawn, never after. Renderer mocked; the loop is driven by hand with a fake clock.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FIXTURE_EXHIBITS } from './fixtures';

const log: string[] = [];
let loop: (() => void) | null = null;
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync: () => Promise.resolve(),
      getRenderTarget: () => null,
      getMRT: () => null,
      contextNode: null,
      setRenderTarget: () => {},
      setMRT: () => {},
      render: () => log.push('frame'),
      dispose: () => {},
      setAnimationLoop: (f: (() => void) | null) => {
        loop = f;
      },
      setPixelRatio: () => log.push('ratio'),
      setSize: () => log.push('size'),
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
    },
  }),
  createBloomPipeline: () => ({ pipeline: { render: () => log.push('frame') }, scenePass: { compileAsync: () => Promise.resolve() }, dispose: () => {} }),
}));

vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 3, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), addEventListener() {}, removeEventListener() {} }));

const { createHallScene } = await import('../../src/scene/hall');
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;

afterEach(() => vi.restoreAllMocks());

describe('tick order on a touch screen', () => {
  it('takes a governor step before the frame, so no frame is cleared by its own resize', async () => {
    const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
    await s.init(canvas, 'high');
    let t = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => t);
    s.setPaused(false);
    expect(loop).toBeTypeOf('function');
    const ticks: string[][] = [];
    // 30 ms frames (slower than the governor's 24 ms) for several windows of 90 frames.
    for (let i = 0; i < 400; i++) {
      t += 30;
      log.length = 0;
      loop?.();
      ticks.push([...log]);
    }
    const stepped = ticks.filter((l) => l.includes('ratio'));
    expect(stepped.length).toBeGreaterThan(0);
    for (const l of ticks) {
      expect(l.filter((e) => e === 'frame').length).toBeLessThanOrEqual(1);
      // Whatever resizes happens before the tick's frame; nothing resizes after it.
      const f = l.lastIndexOf('frame');
      if (f >= 0) expect(l.slice(f + 1).filter((e) => e === 'ratio' || e === 'size')).toEqual([]);
    }
    s.dispose();
  });
});
