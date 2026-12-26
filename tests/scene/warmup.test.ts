// warmUp compiles the attached set through renderer.compileAsync, never draws, and is safe to repeat.
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FIXTURE_EXHIBITS } from './fixtures';

const compileAsync = vi.fn(() => Promise.resolve());
const render = vi.fn();
const passCompile = vi.fn(() => Promise.resolve());
const setRenderTarget = vi.fn();
const setMRT = vi.fn();
let lastLoop: (() => void) | null = null;
const resizeCbs: Array<() => void> = [];
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync,
      getRenderTarget: () => 'orig',
      getMRT: () => 'mrt',
      contextNode: 'ctx',
      setRenderTarget,
      setMRT,
      render,
      dispose: () => {},
      setAnimationLoop: (f: (() => void) | null) => {
        lastLoop = f;
      },
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
    },
  }),
  createBloomPipeline: () => ({ pipeline: { render }, scenePass: { compileAsync: passCompile }, dispose: () => {} }),
}));

vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal(
  'ResizeObserver',
  class {
    constructor(cb: () => void) {
      resizeCbs.push(cb);
    }
    observe() {}
    disconnect() {}
  },
);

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

describe('paused front door', () => {
  it('paused before init: no draw from init, applyTier or resize; renderNow then draws and resize redraws', async () => {
    render.mockClear();
    const s = make();
    s.setPaused(true);
    await s.init(canvas, 'medium');
    await s.attachRoom('court');
    resizeCbs.at(-1)!();
    expect(render).not.toHaveBeenCalled();
    await s.renderNow();
    expect(render).toHaveBeenCalledTimes(1);
    resizeCbs.at(-1)!();
    expect(render).toHaveBeenCalledTimes(2);
    s.dispose();
  });

  it('unpausing counts as a real frame request', async () => {
    render.mockClear();
    const s = make();
    s.setPaused(true);
    await s.init(canvas, 'medium');
    s.setPaused(false);
    resizeCbs.at(-1)!();
    expect(render).not.toHaveBeenCalled(); // loop is live, resize is not paused
    s.setPaused(true);
    resizeCbs.at(-1)!();
    expect(render).toHaveBeenCalledTimes(1);
    s.dispose();
  });
});

describe('warmUp tier paths', () => {
  it('high tier warms the bloom scene pass, not the direct path', async () => {
    const s = make();
    await s.init(canvas, 'high');
    compileAsync.mockClear();
    passCompile.mockClear();
    await s.warmUp();
    expect(passCompile).toHaveBeenCalledTimes(1);
    expect(compileAsync).not.toHaveBeenCalled();
    s.dispose();
  });

  it('medium tier warms the direct path', async () => {
    const s = make();
    await s.init(canvas, 'medium');
    compileAsync.mockClear();
    passCompile.mockClear();
    await s.warmUp();
    expect(compileAsync).toHaveBeenCalledTimes(1);
    expect(passCompile).not.toHaveBeenCalled();
    s.dispose();
  });
});


function deferred(): { promise: Promise<void>; resolve: () => void; reject: (e: Error) => void } {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
const tick = () => new Promise<void>((r) => setTimeout(r, 5));

describe('nothing draws while shaders compile', () => {
  for (const tier of ['high', 'medium', 'low'] as const) {
    it(`${tier}: renderNow waits for the warm-up, then draws once and resolves`, async () => {
      const s = make();
      s.setPaused(true);
      await s.init(canvas, tier);
      const d = deferred();
      (tier === 'high' ? passCompile : compileAsync).mockImplementationOnce(() => d.promise);
      render.mockClear();
      const warm = s.warmUp();
      let done = false;
      const now = s.renderNow().then(() => (done = true));
      await tick();
      expect(render).not.toHaveBeenCalled();
      expect(done).toBe(false);
      d.resolve();
      await warm;
      await now;
      expect(render).toHaveBeenCalledTimes(1);
      s.dispose();
    });
  }

  it('the loop skips frames while warming and carries on afterwards', async () => {
    const s = make();
    await s.init(canvas, 'medium');
    const d = deferred();
    compileAsync.mockImplementationOnce(() => d.promise);
    render.mockClear();
    const warm = s.warmUp();
    lastLoop!();
    lastLoop!();
    expect(render).not.toHaveBeenCalled();
    d.resolve();
    await warm;
    lastLoop!();
    expect(render).toHaveBeenCalledTimes(1);
    s.dispose();
  });

  it('a skip waiting on the warm-up resolves without drawing when disposed meanwhile', async () => {
    const s = make();
    s.setPaused(true);
    await s.init(canvas, 'medium');
    const d = deferred();
    compileAsync.mockImplementationOnce(() => d.promise);
    render.mockClear();
    void s.warmUp();
    const now = s.renderNow();
    s.dispose();
    d.resolve();
    await now;
    expect(render).not.toHaveBeenCalled();
  });

  it('a paused resize during warm-up redraws once afterwards, only if a frame was requested', async () => {
    const s = make();
    s.setPaused(true);
    await s.init(canvas, 'medium');
    await s.renderNow();
    const d = deferred();
    compileAsync.mockImplementationOnce(() => d.promise);
    render.mockClear();
    const warm = s.warmUp();
    resizeCbs.at(-1)!();
    resizeCbs.at(-1)!();
    expect(render).not.toHaveBeenCalled();
    d.resolve();
    await warm;
    expect(render).toHaveBeenCalledTimes(1);
    s.dispose();

    const t = make();
    t.setPaused(true);
    await t.init(canvas, 'medium');
    const e = deferred();
    compileAsync.mockImplementationOnce(() => e.promise);
    render.mockClear();
    const w2 = t.warmUp();
    resizeCbs.at(-1)!();
    e.resolve();
    await w2;
    expect(render).not.toHaveBeenCalled();
    t.dispose();
  });

  it('a rejected compile restores the render target, MRT and context, and does not block drawing', async () => {
    const s = make();
    s.setPaused(true);
    await s.init(canvas, 'high');
    passCompile.mockImplementationOnce(() => Promise.reject(new Error('boom')));
    setRenderTarget.mockClear();
    setMRT.mockClear();
    await s.warmUp();
    expect(setRenderTarget).toHaveBeenLastCalledWith('orig');
    expect(setMRT).toHaveBeenLastCalledWith('mrt');
    render.mockClear();
    await s.renderNow();
    expect(render).toHaveBeenCalledTimes(1);
    s.dispose();
  });

  it('setQuality during warm-up warms the new tier path too and draws nothing meanwhile', async () => {
    const s = make();
    s.setPaused(true);
    await s.init(canvas, 'high');
    const d = deferred();
    passCompile.mockImplementationOnce(() => d.promise);
    compileAsync.mockClear();
    render.mockClear();
    const warm = s.warmUp();
    s.setQuality('medium');
    expect(render).not.toHaveBeenCalled();
    d.resolve();
    await warm;
    expect(compileAsync).toHaveBeenCalledTimes(1);
    expect(render).not.toHaveBeenCalled();
    s.dispose();
  });
});
