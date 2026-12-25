// warmUp compiles the attached set through renderer.compileAsync, never draws, and is safe to repeat.
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FIXTURE_EXHIBITS } from './fixtures';

const compileAsync = vi.fn(() => Promise.resolve());
const render = vi.fn();
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync,
      render,
      dispose: () => {},
      setAnimationLoop: () => {},
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
    },
  }),
  createBloomPipeline: () => ({ pipeline: { render }, dispose: () => {} }),
}));

vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100 });
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });

const { createHallScene } = await import('../../src/scene/hall');
const make = () => createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;

describe('warmUp', () => {
  it('resolves as a no-op before init', async () => {
    compileAsync.mockClear();
    await make().warmUp();
    expect(compileAsync).not.toHaveBeenCalled();
  });

  it('compiles once for concurrent calls, never draws, and works while paused', async () => {
    const s = make();
    await s.init(canvas, 'low');
    s.setPaused(true);
    compileAsync.mockClear();
    render.mockClear();
    await Promise.all([s.warmUp(), s.warmUp()]);
    expect(compileAsync).toHaveBeenCalledTimes(1);
    expect(render).not.toHaveBeenCalled();
    await s.warmUp();
    expect(compileAsync).toHaveBeenCalledTimes(2);
    s.dispose();
  });

  it('is a no-op after dispose and swallows compile failures', async () => {
    const s = make();
    await s.init(canvas, 'low');
    compileAsync.mockRejectedValueOnce(new Error('boom'));
    await expect(s.warmUp()).resolves.toBeUndefined();
    s.dispose();
    compileAsync.mockClear();
    await s.warmUp();
    expect(compileAsync).not.toHaveBeenCalled();
  });
});
