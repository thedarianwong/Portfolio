// prepareRoom's pre-warm: the hall is compiled and drawn off screen from inside the hall, in slices, while the
// court keeps drawing; a visit, setQuality, dispose and a newer request all leave a sound scene.
import type * as THREE from 'three/webgpu';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { endFrame } from '../../src/scene/rig';
import { FIXTURE_EXHIBITS } from './fixtures';

let sceneSeen: THREE.Scene | null = null;
let cameraSeen: THREE.Camera | null = null;
const PASS_TARGET = { width: 100, height: 100, samples: 4, texture: { type: 1016 } };
let target: unknown = null;
const log: string[] = [];
const seen = { compile: [] as Array<{ visible: boolean[]; x: number }>, draws: [] as Array<{ target: unknown; visible: boolean[]; x: number }> };
const groups = (): boolean[] => (sceneSeen?.children ?? []).filter((c) => (c as THREE.Group).isGroup).map((c) => c.visible);

const hallCompile = vi.fn(() => Promise.resolve());
const passCompile = vi.fn(() => Promise.resolve());
let onDraw: ((n: number) => void) | null = null;
const render = vi.fn(() => {
  seen.draws.push({ target, visible: groups(), x: cameraSeen?.position.x ?? NaN });
  if (target !== null) onDraw?.(seen.draws.filter((d) => d.target !== null).length);
});
let loop: (() => void) | null = null;
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync: (...a: unknown[]) => (hallCompile as unknown as (...x: unknown[]) => Promise<void>)(...a),
      getDrawingBufferSize: (v: { set(x: number, y: number): unknown }) => (v.set(100, 100), v),
      getOutputBufferType: () => 1016,
      samples: 4,
      getRenderTarget: () => target,
      getMRT: () => null,
      contextNode: null,
      setRenderTarget: (t: unknown) => {
        target = t;
      },
      setMRT: () => {},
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
  createBloomPipeline: (_r: unknown, sc: THREE.Scene, cam: THREE.Camera, o: { bloom: boolean }) => {
    sceneSeen = sc;
    cameraSeen = cam;
    return { pipeline: { render: () => render() }, scenePass: { compileAsync: passCompile, renderTarget: PASS_TARGET }, key: `k${o.bloom}`, dispose: () => {} };
  },
}));
vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });

const { createHallScene } = await import('../../src/scene/hall');
const make = () => createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
const settle = (ms = 400): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function ready(tier: 'low' | 'medium' | 'high' = 'medium') {
  const s = make();
  await s.init(canvas, tier);
  s.setPaused(true);
  await s.warmUp();
  hallCompile.mockClear();
  passCompile.mockClear();
  render.mockClear();
  seen.compile = [];
  seen.draws = [];
  return s;
}

beforeEach(() => {
  onDraw = null;
  target = null;
  log.length = 0;
});

describe('prepareRoom pre-warm', () => {
  it('draws the hall off screen from inside it, then leaves the court as it was', async () => {
    const s = await ready();
    const before = cameraSeen!.position.clone();
    await s.prepareRoom('projects');
    await settle();
    const hall = seen.draws.filter((d) => d.target !== null);
    expect(hall.length).toBeGreaterThan(2); // several slices
    for (const d of hall) {
      // Only the hall visible, the camera standing in it, a target of its own that matches the pass's.
      expect(d.visible).toEqual([false, true]);
      expect(d.x).toBe(endFrame('projects').position.x);
      expect(d.target).not.toBe(PASS_TARGET);
      expect(d.target).toMatchObject({ width: 100, height: 100, samples: 4 });
    }
    expect(hallCompile).not.toHaveBeenCalled(); // compileAsync overlaps court frames: never used
    expect(target).toBeNull();
    expect(groups()).toEqual([true, false]);
    expect(cameraSeen!.position.equals(before)).toBe(true);
    expect(s.stats().active).toBe('court');
    s.dispose();
  });

  it('the court keeps drawing between slices: whole, unhidden, to the canvas', async () => {
    const s = await ready();
    s.setPaused(false);
    await s.prepareRoom('projects');
    for (let k = 0; k < 6; k++) {
      loop?.();
      await settle(15);
    }
    await settle();
    const court = seen.draws.filter((d) => d.target === null);
    expect(court.length).toBeGreaterThanOrEqual(6);
    for (const d of court) expect(d.visible).toEqual([true, false]);
    s.dispose();
  });

  it('makes a later showPlace need no compile or draw of its own', async () => {
    const s = await ready();
    await s.prepareRoom('projects');
    await settle();
    passCompile.mockClear();
    render.mockClear();
    await s.showPlace('projects');
    expect(passCompile).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();
    expect(s.stats().active).toBe('projects');
    s.dispose();
  });

  it('a visit that starts mid warm-up stops the slices and finishes on its own', async () => {
    const s = await ready();
    let visit: Promise<void> | null = null;
    onDraw = (n) => {
      if (n === 2) visit = s.showPlace('projects');
    };
    await s.prepareRoom('projects');
    await settle();
    await visit;
    expect(seen.draws.filter((d) => d.target !== null).length).toBe(2); // no slice after the visit began
    expect(s.stats().active).toBe('projects');
    expect(passCompile).toHaveBeenCalled(); // its own warm-up ran
    expect(groups()).toEqual([false, true]);
    s.dispose();
  });

  it('never restarts behind a visit or for the place being shown', async () => {
    const s = await ready();
    const visit = s.showPlace('projects');
    await visit;
    render.mockClear();
    await s.prepareRoom('projects');
    await settle();
    expect(seen.draws.filter((d) => d.target !== null).length).toBe(0);
    s.dispose();
  });

  it('setQuality mid warm-up drops the old warm-up; the visit warms for the new tier', async () => {
    const s = await ready('medium');
    onDraw = (n) => {
      if (n === 2) queueMicrotask(() => s.setQuality('high'));
    };
    await s.prepareRoom('projects');
    await settle();
    expect(seen.draws.filter((d) => d.target !== null).length).toBe(2);
    passCompile.mockClear();
    await s.showPlace('projects');
    expect(passCompile).toHaveBeenCalled();
    expect(s.stats().active).toBe('projects');
    s.dispose();
  });

  it('after setQuality the warm-up can run again for the new tier', async () => {
    const s = await ready('medium');
    await s.prepareRoom('projects');
    await settle();
    s.setQuality('high');
    await settle(100);
    render.mockClear();
    seen.draws = [];
    await s.prepareRoom('projects');
    await settle();
    expect(seen.draws.filter((d) => d.target !== null).length).toBeGreaterThan(2);
    s.dispose();
  });

  it('dispose mid warm-up ends it without drawing or throwing', async () => {
    const s = await ready();
    onDraw = (n) => {
      if (n === 2) s.dispose();
    };
    await s.prepareRoom('projects');
    await settle();
    expect(seen.draws.filter((d) => d.target !== null).length).toBe(2);
  });

  it('the newest request wins over a pre-warm and an older showPlace', async () => {
    const s = await ready();
    await s.prepareRoom('projects');
    const a = s.showPlace('projects');
    const b = s.showPlace('court');
    await Promise.all([a, b]);
    await settle();
    expect(s.stats().active).toBe('court');
    expect(groups()).toEqual([true, false]);
    s.dispose();
  });

  it('does nothing before init and for the court', async () => {
    const s = make();
    await s.prepareRoom('projects');
    await s.prepareRoom('court');
    await settle(50);
    expect(render).not.toHaveBeenCalled();
    s.dispose();
  });

  it('queues rooms asked for while one is being pre-warmed and warms them one at a time, in order', async () => {
    const s = await ready();
    await Promise.all([s.prepareRoom('projects'), s.prepareRoom('work'), s.prepareRoom('research')]);
    await settle(1200);
    // Each later visit needs no compile and no draw of its own: all three were warmed.
    for (const place of ['projects', 'work', 'research'] as const) {
      passCompile.mockClear();
      render.mockClear();
      await s.showPlace(place);
      expect(passCompile).not.toHaveBeenCalled();
      expect(render).not.toHaveBeenCalled();
    }
    s.dispose();
  });
});
