// The Hall of Fame is built in stages: a yield between steps, the set in the scene only when whole, textures
// painted once for the right tier, and the hall's request, dispose and setQuality rules holding meanwhile.
import type * as THREE from 'three/webgpu';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FIXTURE_EXHIBITS } from './fixtures';

const paints = { flag: 0, base: 0, face: 0, stone: 0, floor: 0, carpet: 0 };
vi.mock('../../src/scene/rooms/projectsPaint', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/scene/rooms/projectsPaint')>();
  return {
    ...real,
    paintFlag: (...a: Parameters<typeof real.paintFlag>) => (paints.flag++, real.paintFlag(...a)),
    paintFlagBase: function* (w: number) {
      paints.base++;
      return yield* real.paintFlagBase(w);
    },
    paintFace: (...a: Parameters<typeof real.paintFace>) => (paints.face++, real.paintFace(...a)),
    paintStone: (...a: Parameters<typeof real.paintStone>) => (paints.stone++, real.paintStone(...a)),
    paintFloor: (...a: Parameters<typeof real.paintFloor>) => (paints.floor++, real.paintFloor(...a)),
    paintCarpet: (...a: Parameters<typeof real.paintCarpet>) => (paints.carpet++, real.paintCarpet(...a)),
  };
});

let sceneSeen: THREE.Scene | null = null;
const render = vi.fn();
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync: () => Promise.resolve(),
      getDrawingBufferSize: (v: { set(x: number, y: number): unknown }) => (v.set(100, 100), v),
      getRenderTarget: () => null,
      getMRT: () => null,
      contextNode: null,
      setRenderTarget: () => {},
      setMRT: () => {},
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
  createBloomPipeline: (_r: unknown, sc: THREE.Scene) => {
    sceneSeen = sc;
    return { pipeline: { render }, scenePass: { compileAsync: () => Promise.resolve() }, key: 'k', dispose: () => {} };
  },
}));
vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });

const { createHallScene, compileTuning } = await import('../../src/scene/hall');
compileTuning.slice = Infinity;
const { buildProjects, buildProjectsStaged } = await import('../../src/scene/rooms/projects');
const ctx = { exhibits: FIXTURE_EXHIBITS, palette: PALETTES.projects, palettes: PALETTES };
const make = () => createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
const groups = (): number => (sceneSeen?.children ?? []).filter((c) => (c as THREE.Group).isGroup).length;
const settle = (ms = 300): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function ready(tier: 'low' | 'medium' | 'high' = 'medium') {
  const s = make();
  await s.init(canvas, tier);
  s.setPaused(true);
  return s;
}

beforeEach(() => {
  for (const k of Object.keys(paints) as Array<keyof typeof paints>) paints[k] = 0;
});

describe('the staged room', () => {
  it('yields between steps, and returns the whole set only at the end', () => {
    const steps = buildProjectsStaged(ctx);
    let yields = 0;
    let r = steps.next();
    while (!r.done) {
      yields++;
      r = steps.next();
    }
    expect(yields).toBeGreaterThan(8);
    expect(r.value.group.children.length).toBeGreaterThan(20);
    expect(r.value.pickables.length).toBeGreaterThan(0);
  });

  it('builds the same room in one go and in stages', () => {
    const whole = buildProjects(ctx);
    const steps = buildProjectsStaged(ctx);
    let r = steps.next();
    while (!r.done) r = steps.next();
    const names = (g: THREE.Group): string[] => g.children.map((c) => c.type + ':' + ((c as THREE.Mesh).isMesh ? 'm' : 'o'));
    expect(names(r.value.group)).toEqual(names(whole.group));
    expect(r.value.pickables.map((p) => p.userData.exhibitId)).toEqual(whole.pickables.map((p) => p.userData.exhibitId));
  });

  it('paints each texture once for the tier it is built at, and every frame face and the stones once', () => {
    buildProjects({ ...ctx, tier: 'high' }).onTier?.('high');
    expect(paints).toMatchObject({ base: 1, flag: 6, face: 3, stone: 1, floor: 1, carpet: 1 });
  });

  it('repaints only when the tier really changes', () => {
    const set = buildProjects({ ...ctx, tier: 'low' });
    set.onTier?.('low');
    expect(paints.flag).toBe(6);
    set.onTier?.('high');
    expect(paints.flag).toBe(12);
    expect(paints.face).toBe(6);
  });
});

describe('the hall builds it in stages', () => {
  it('the room is not in the scene until it is whole; a showPlace during the build gets the whole room', async () => {
    const s = await ready();
    expect(groups()).toBe(1);
    const prepared = s.prepareRoom('projects');
    await settle(10);
    expect(groups()).toBe(1); // mid build: nothing half built is attached
    const visit = s.showPlace('projects');
    await Promise.all([prepared, visit]);
    expect(groups()).toBe(2);
    expect(s.stats().built).toEqual(['court', 'projects']);
    expect(s.stats().active).toBe('projects');
    s.dispose();
  });

  it('builds once for the tier it is asked at, and shows it', async () => {
    const s = await ready('high');
    await s.showPlace('projects');
    expect(paints.base).toBe(1);
    expect(paints.flag).toBe(6);
    s.dispose();
  });

  it('a setQuality during the build repaints once at the end for the new tier', async () => {
    const s = await ready('medium');
    const prepared = s.prepareRoom('projects');
    await settle(10);
    s.setQuality('high');
    await prepared;
    expect(s.stats().built).toContain('projects');
    expect(paints.flag).toBe(12); // painted for medium, then once for high
    s.dispose();
  });

  it('a dispose during the build adds nothing and does not throw', async () => {
    const s = await ready();
    const prepared = s.prepareRoom('projects');
    await settle(10);
    s.dispose();
    await expect(prepared).resolves.toBeUndefined();
    expect(groups()).toBeLessThanOrEqual(1);
  });

  it('the newest request wins over a visit that was waiting for the build', async () => {
    const s = await ready();
    const a = s.showPlace('projects');
    const b = s.showPlace('court');
    await Promise.all([a, b]);
    await settle();
    expect(s.stats().active).toBe('court');
    s.dispose();
  });
});
