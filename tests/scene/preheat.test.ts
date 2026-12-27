// prepareRoom's pre-warm: the hall is compiled and drawn off screen from inside the hall, in slices, while the
// court keeps drawing; a visit, setQuality, dispose and a newer request all leave a sound scene.
import type * as THREE from 'three/webgpu';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { endFrame } from '../../src/scene/rig';
import { FIXTURE_EXHIBITS } from './fixtures';

let sceneSeen: THREE.Scene | null = null;
let cameraSeen: THREE.Camera | null = null;
const PASS_TARGET = { pass: true };
let target: unknown = null;
const log: string[] = [];
let release: (() => void) | null = null;
let hold = false;
const seen = { compile: [] as Array<{ visible: boolean[]; x: number }>, draws: [] as Array<{ target: unknown; visible: boolean[] }> };
const groups = (): boolean[] => (sceneSeen?.children ?? []).filter((c) => (c as THREE.Group).isGroup).map((c) => c.visible);

const passCompile = vi.fn(() => {
  seen.compile.push({ visible: groups(), x: cameraSeen?.position.x ?? NaN });
  return hold ? new Promise<void>((resolve) => (release = resolve)) : Promise.resolve();
});
const render = vi.fn(() => {
  seen.draws.push({ target, visible: groups() });
});
let loop: (() => void) | null = null;
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync: () => Promise.resolve(),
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
  passCompile.mockClear();
  render.mockClear();
  seen.compile = [];
  seen.draws = [];
  return s;
}

beforeEach(() => {
  hold = false;
  release = null;
  target = null;
  log.length = 0;
});

describe('prepareRoom pre-warm', () => {
  it('compiles and draws the hall off screen from inside it, then leaves the court as it was', async () => {
    const s = await ready();
    const before = cameraSeen!.position.clone();
    await s.prepareRoom('projects');
    await settle();
    expect(passCompile).toHaveBeenCalledTimes(1);
    // Compiled with only the hall visible and the camera standing in it.
    expect(seen.compile[0]).toEqual({ visible: [false, true], x: endFrame('projects').position.x });
    // Every draw went to the pass target with the court hidden; there were several slices.
    expect(seen.draws.length).toBeGreaterThan(2);
    for (const d of seen.draws) {
      expect(d.target).toBe(PASS_TARGET);
      expect(d.visible).toEqual([false, true]);
    }
    expect(target).toBeNull();
    expect(groups()).toEqual([true, false]);
    expect(cameraSeen!.position.equals(before)).toBe(true);
    expect(s.stats().active).toBe('court');
    s.dispose();
  });

  it('never freezes the court: frames drawn while the compile is pending show the court', async () => {
    const s = await ready();
    s.setPaused(false);
    hold = true;
    await s.prepareRoom('projects');
    await settle(50);
    seen.draws = [];
    loop?.();
    loop?.();
    expect(seen.draws.length).toBe(2);
    for (const d of seen.draws) {
      expect(d.visible).toEqual([true, false]);
      expect(d.target).toBeNull();
    }
    release?.();
    await settle();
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

  it('a visit that starts mid warm-up waits for the compile, stops the slices and finishes on its own', async () => {
    const s = await ready();
    hold = true;
    await s.prepareRoom('projects');
    await settle(30);
    expect(passCompile).toHaveBeenCalledTimes(1);
    const visit = s.showPlace('projects');
    await settle(30);
    expect(s.stats().active).toBe('court'); // still waiting for the compile in flight
    hold = false;
    release?.();
    await visit;
    expect(s.stats().active).toBe('projects');
    expect(passCompile.mock.calls.length).toBeGreaterThanOrEqual(2); // its own compile ran after the pre-warm
    await settle();
    expect(groups()).toEqual([false, true]);
    s.dispose();
  });

  it('setQuality mid warm-up drops the old warm-up; the visit compiles for the new tier', async () => {
    const s = await ready('medium');
    hold = true;
    await s.prepareRoom('projects');
    await settle(30);
    s.setQuality('high');
    hold = false;
    release?.();
    await settle();
    expect(seen.draws.filter((d) => d.target === PASS_TARGET).length).toBe(0);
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
    passCompile.mockClear();
    render.mockClear();
    await s.prepareRoom('projects');
    await settle();
    expect(passCompile).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalled();
    s.dispose();
  });

  it('dispose mid warm-up ends it without drawing or throwing', async () => {
    const s = await ready();
    hold = true;
    await s.prepareRoom('projects');
    await settle(30);
    s.dispose();
    hold = false;
    release?.();
    render.mockClear();
    await settle();
    expect(render).not.toHaveBeenCalled();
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
    expect(passCompile).not.toHaveBeenCalled();
    s.dispose();
  });
});
