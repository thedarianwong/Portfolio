// warmUp compiles the attached set through renderer.compileAsync (nothing draws while that runs); on high it then draws the court in slices behind the door. Safe to repeat.
import type * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FIXTURE_EXHIBITS } from './fixtures';

let sceneSeen: THREE.Scene | null = null;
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
  createBloomPipeline: (_r: unknown, sc: THREE.Scene) => {
    sceneSeen = sc;
    return { pipeline: { render }, scenePass: { compileAsync: passCompile }, dispose: () => {} };
  },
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

const { createHallScene, compileTuning } = await import('../../src/scene/hall');
compileTuning.slice = Infinity; // one compile call per warm-up, so the tests can count them
const make = () => createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;

describe('warmUp', () => {
  it('resolves as a no-op before init', async () => {
    passCompile.mockClear();
    await make().warmUp();
    expect(passCompile).not.toHaveBeenCalled();
  });

  it('compiles once for concurrent calls, never draws, and works while paused', async () => {
    const s = make();
    await s.init(canvas, 'medium');
    s.setPaused(true);
    passCompile.mockClear();
    render.mockClear();
    await Promise.all([s.warmUp(), s.warmUp()]);
    expect(passCompile).toHaveBeenCalledTimes(1);
    expect(render).not.toHaveBeenCalled();
    await s.warmUp();
    expect(passCompile).toHaveBeenCalledTimes(2);
    s.dispose();
  });

  it('compiles with frustum culling off so out-of-view objects are built, then restores it', async () => {
    const s = make();
    await s.init(canvas, 'medium');
    await s.attachRoom('court');
    const meshes = (): THREE.Object3D[] => {
      const out: THREE.Object3D[] = [];
      sceneSeen?.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) out.push(o);
      });
      return out;
    };
    const before = meshes().map((o) => o.frustumCulled);
    expect(before.length).toBeGreaterThan(10);
    expect(before.some(Boolean)).toBe(true);
    let during: boolean[] = [];
    passCompile.mockImplementationOnce(() => {
      during = meshes().map((o) => o.frustumCulled);
      return Promise.resolve();
    });
    await s.warmUp();
    expect(during.some(Boolean)).toBe(false);
    expect(meshes().map((o) => o.frustumCulled)).toEqual(before);
    s.dispose();
  });

  for (const action of ['room change', 'setQuality', 'dispose'] as const) {
    it(`high: a ${action} during the sliced warm draw leaves visibility and culling restored`, async () => {
      const s = make();
      await s.init(canvas, 'high');
      await s.attachRoom('court');
      const parts: THREE.Object3D[] = [];
      sceneSeen?.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) parts.push(o);
      });
      const before = parts.map((o) => [o.visible, o.frustumCulled]);
      let n = 0;
      render.mockImplementation(() => {
        if (++n !== 2) return;
        if (action === 'room change') void s.attachRoom('press');
        else if (action === 'setQuality') s.setQuality('medium');
        else s.dispose();
      });
      await expect(s.warmUp()).resolves.toBeUndefined();
      render.mockReset();
      expect(n).toBeGreaterThan(1);
      expect(parts.map((o) => [o.visible, o.frustumCulled])).toEqual(before);
      if (action !== 'room change') expect(n).toBe(2); // no slice is drawn after a dispose or a setQuality
      else s.dispose();
    });
  }

  it('setQuality to high after a warm-up compiles only: it never renders with parts hidden', async () => {
    const s = make();
    await s.init(canvas, 'medium');
    await s.attachRoom('court');
    await s.warmUp();
    const parts: THREE.Object3D[] = [];
    sceneSeen?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) parts.push(o);
    });
    const visible = parts.filter((o) => o.visible).length;
    expect(visible).toBeGreaterThan(10);
    const shown: number[] = [];
    render.mockImplementation(() => {
      shown.push(parts.filter((o) => o.visible).length);
    });
    passCompile.mockClear();
    s.setQuality('high');
    await tick();
    await tick();
    render.mockReset();
    expect(passCompile).toHaveBeenCalled();
    expect(shown.every((n) => n === visible)).toBe(true);
    s.dispose();
  });

  it('setQuality after a warm-up warms the new pipeline again', async () => {
    const s = make();
    await s.init(canvas, 'medium');
    await s.warmUp();
    passCompile.mockClear();
    s.setQuality('medium');
    await s.warmUp();
    expect(passCompile).toHaveBeenCalled();
    s.dispose();
  });

  it('is a no-op after dispose and swallows compile failures', async () => {
    const s = make();
    await s.init(canvas, 'medium');
    passCompile.mockRejectedValueOnce(new Error('boom'));
    await expect(s.warmUp()).resolves.toBeUndefined();
    s.dispose();
    passCompile.mockClear();
    await s.warmUp();
    expect(passCompile).not.toHaveBeenCalled();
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
    await s.renderNow(); // a held frame draws twice with a post pipeline (the first one after a change shows the one before)
    expect(render).toHaveBeenCalledTimes(2);
    resizeCbs.at(-1)!();
    expect(render).toHaveBeenCalledTimes(3);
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

describe('touch screens', () => {
  it('compile the post pass only after a frame has drawn (before it WebGPU reports the output texture used twice)', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener() {}, removeEventListener() {} }));
    try {
      for (const tier of ['medium', 'high'] as const) {
        passCompile.mockClear();
        compileAsync.mockClear();
        const s = make();
        s.setPaused(true);
        await s.init(canvas, tier);
        await tick();
        expect(passCompile, `${tier} pass compile at init`).not.toHaveBeenCalled();
        s.dispose();
      }
      // Phones (low) are the exception on WebGL 2 (this mock's backend): it has no such check, so they compile in slices at init, through the pass.
      passCompile.mockClear();
      const low = make();
      await low.init(canvas, 'low');
      await tick();
      expect(passCompile).toHaveBeenCalled();
      low.dispose();
    } finally {
      vi.stubGlobal('matchMedia', undefined);
    }
  });
});

describe('warmUp tier paths', () => {
  for (const tier of ['high', 'medium', 'low'] as const) {
    it(`${tier}: warms the scene pass its frames render through, not the direct path`, async () => {
      const s = make();
      await s.init(canvas, tier);
      compileAsync.mockClear();
      passCompile.mockClear();
      await s.warmUp();
      // Every tier renders through the film pass (phones get its lighter version), so the pass is what is warmed.
      expect(passCompile).toHaveBeenCalledTimes(1);
      expect(compileAsync).not.toHaveBeenCalled();
      s.dispose();
    });
  }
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
  for (const tier of ['high', 'medium'] as const) {
    it(`${tier}: renderNow waits for the compile, then draws ${tier === 'high' ? 'after the sliced warm draw' : 'once'} and resolves`, async () => {
      const s = make();
      s.setPaused(true);
      await s.init(canvas, tier);
      const d = deferred();
      passCompile.mockImplementationOnce(() => d.promise);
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
      // High also draws the court in slices after the compile (behind the door); the others only draw once.
      if (tier === 'high') expect(render.mock.calls.length).toBeGreaterThan(1);
      else expect(render).toHaveBeenCalledTimes(2);
      s.dispose();
    });
  }

  it('high: the sliced warm draw hides then restores every renderable and the culling flags', async () => {
    const s = make();
    await s.init(canvas, 'high');
    await s.attachRoom('court');
    const parts: THREE.Object3D[] = [];
    sceneSeen?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) parts.push(o);
    });
    const before = parts.map((o) => [o.visible, o.frustumCulled]);
    const seenVisible: number[] = [];
    render.mockImplementation(() => {
      seenVisible.push(parts.filter((o) => o.visible).length);
    });
    await s.warmUp();
    render.mockReset();
    expect(seenVisible.length).toBeGreaterThan(1);
    // The first slice shows few renderables; the last shows all that were visible.
    expect(seenVisible[0]).toBeLessThan(parts.length / 2);
    // The last warm draw shows every part that was visible.
    expect(seenVisible[seenVisible.length - 1]).toBe(before.filter((b) => b[0]).length);
    expect(parts.map((o) => [o.visible, o.frustumCulled])).toEqual(before);
    s.dispose();
  });

  it('the loop skips frames while warming and carries on afterwards', async () => {
    const s = make();
    await s.init(canvas, 'medium');
    const d = deferred();
    passCompile.mockImplementationOnce(() => d.promise);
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
    passCompile.mockImplementationOnce(() => d.promise);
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
    passCompile.mockImplementationOnce(() => d.promise);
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
    passCompile.mockImplementationOnce(() => e.promise);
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
    expect(render).toHaveBeenCalledTimes(2);
    s.dispose();
  });

  it('setQuality during warm-up warms the new tier path too and draws nothing meanwhile', async () => {
    const s = make();
    s.setPaused(true);
    await s.init(canvas, 'high');
    const d = deferred();
    passCompile.mockImplementationOnce(() => d.promise);
    passCompile.mockClear();
    render.mockClear();
    const warm = s.warmUp();
    s.setQuality('medium');
    expect(render).not.toHaveBeenCalled();
    d.resolve();
    await warm;
    expect(passCompile).toHaveBeenCalledTimes(2); // the swapped pipeline is warmed too
    expect(render).not.toHaveBeenCalled();
    s.dispose();
  });
});
