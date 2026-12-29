// prepareRoom, showPlace and the walk lights on the hall scene, with the renderer mocked. A room is
// built hidden, swapped in only after its compile, shared between callers, retried after a failed
// load and abandoned when the scene is disposed meanwhile.
import type * as THREE from 'three/webgpu';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { WALK_LIGHTS } from '../../src/scene/walk';
import { FIXTURE_EXHIBITS } from './fixtures';

let sceneSeen: THREE.Scene | null = null;
const passCompile = vi.fn(() => Promise.resolve());
const render = vi.fn();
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
  createBloomPipeline: (_r: unknown, sc: THREE.Scene) => {
    sceneSeen = sc;
    return { pipeline: { render }, scenePass: { compileAsync: passCompile }, dispose: () => {} };
  },
}));

// The Hall of Fame loads through a dynamic import: count the builds and fail the first load on demand.
const probe = { builds: 0, fail: false };
vi.mock('../../src/scene/rooms/projects', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/scene/rooms/projects')>();
  return {
    get buildProjectsStaged() {
      if (probe.fail) throw new Error('chunk failed to load');
      return (ctx: Parameters<typeof real.buildProjectsStaged>[0]) => {
        probe.builds++;
        return real.buildProjectsStaged(ctx);
      };
    },
    get buildProjects() {
      if (probe.fail) throw new Error('chunk failed to load');
      return (ctx: Parameters<typeof real.buildProjects>[0]) => {
        probe.builds++;
        return real.buildProjects(ctx);
      };
    },
  };
});

vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });

const { createHallScene, compileTuning } = await import('../../src/scene/hall');
compileTuning.slice = Infinity; // one compile call per warm-up, so the tests can count them
const make = () => createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
const groupsVisible = (): boolean[] => (sceneSeen?.children ?? []).filter((c) => (c as THREE.Group).isGroup).map((c) => c.visible);

async function ready(tier: 'low' | 'medium' | 'high' = 'medium') {
  const s = make();
  await s.init(canvas, tier);
  s.setPaused(true);
  return s;
}

beforeEach(() => {
  probe.builds = 0;
  probe.fail = false;
  passCompile.mockClear();
  passCompile.mockImplementation(() => Promise.resolve());
  render.mockReset();
});

describe('prepareRoom', () => {
  it('builds the room hidden and changes nothing on screen', async () => {
    const s = await ready();
    await s.prepareRoom('projects');
    expect(s.stats().built).toEqual(['court', 'projects']);
    expect(s.stats().active).toBe('court');
    expect(groupsVisible()).toEqual([true, false]);
    s.dispose();
  });

  it('shares one build between callers, and again after it is built', async () => {
    const s = await ready();
    await Promise.all([s.prepareRoom('projects'), s.prepareRoom('projects'), s.attachRoom('education')]);
    await s.prepareRoom('projects');
    expect(probe.builds).toBe(1);
    s.dispose();
  });

  it('after a failed load rejects, then retries and builds', async () => {
    const s = await ready();
    probe.fail = true;
    await expect(s.prepareRoom('projects')).rejects.toThrow('chunk failed');
    expect(s.stats().built).toEqual(['court']);
    probe.fail = false;
    await s.prepareRoom('projects');
    expect(s.stats().built).toEqual(['court', 'projects']);
    s.dispose();
  });

  it('builds nothing and does not throw when the scene is disposed while loading', async () => {
    const s = await ready();
    const job = s.prepareRoom('projects');
    s.dispose();
    await expect(job).resolves.toBeUndefined();
    expect(probe.builds).toBe(0);
  });
});

describe('showPlace', () => {
  it('compiles the new place before it resolves, and draws nothing while it compiles', async () => {
    const s = await ready();
    s.setPaused(false);
    let release: () => void = () => {};
    passCompile.mockImplementation(() => new Promise<void>((r) => (release = r)));
    render.mockClear();
    const shown = s.showPlace('projects');
    await vi.waitFor(() => expect(passCompile).toHaveBeenCalled());
    // The set is visible so it compiles, but the loop and renderNow stay quiet until the compile ends.
    expect(s.stats().active).toBe('projects');
    loop?.();
    void s.renderNow();
    expect(render).not.toHaveBeenCalled();
    release();
    await shown;
    loop?.();
    expect(render).toHaveBeenCalled();
    expect(groupsVisible()).toEqual([false, true]);
    s.dispose();
  });

  it('does not touch the old place while the room is still loading', async () => {
    const s = await ready();
    const shown = s.showPlace('projects');
    expect(s.stats().active).toBe('court');
    await shown;
    expect(s.stats().active).toBe('projects');
    s.dispose();
  });

  it('compiles a place once per tier, and not when it returns to the cached court', async () => {
    const s = await ready();
    await s.warmUp();
    passCompile.mockClear();
    await s.showPlace('court'); // court is warm for this tier
    expect(passCompile).not.toHaveBeenCalled();
    await s.showPlace('projects');
    const first = passCompile.mock.calls.length;
    expect(first).toBeGreaterThan(0);
    await s.showPlace('court');
    await s.showPlace('projects');
    expect(passCompile.mock.calls.length).toBe(first);
    s.setQuality('high');
    passCompile.mockClear();
    await s.showPlace('court');
    expect(passCompile).toHaveBeenCalled(); // the court was warmed for medium only
    s.dispose();
  });

  it('the last request wins when calls overlap, and each resolves', async () => {
    const s = await ready();
    const a = s.showPlace('projects');
    const b = s.showPlace('court');
    await Promise.all([a, b]);
    expect(s.stats().active).toBe('court');
    expect(groupsVisible()).toEqual([true, false]);
    s.dispose();
  });

  it('waits for a warm-up in progress instead of compiling over it', async () => {
    const s = await ready();
    const order: string[] = [];
    let release: () => void = () => {};
    passCompile.mockImplementationOnce(() => new Promise<void>((r) => (release = () => { order.push('warm done'); r(); })));
    const warm = s.warmUp();
    const shown = s.showPlace('projects').then(() => order.push('shown'));
    await Promise.resolve();
    expect(s.stats().active).toBe('court');
    release();
    await Promise.all([warm, shown]);
    expect(order).toEqual(['warm done', 'shown']);
    s.dispose();
  });

  it('survives a failed load and works on the retry; the court stays shown', async () => {
    const s = await ready();
    probe.fail = true;
    await expect(s.showPlace('projects')).rejects.toThrow();
    expect(s.stats().active).toBe('court');
    probe.fail = false;
    await s.showPlace('projects');
    expect(s.stats().active).toBe('projects');
    s.dispose();
  });

  it('abandons the swap when disposed during the load, and warmUp still works after a swap', async () => {
    const s = await ready();
    const job = s.showPlace('projects');
    s.dispose();
    await expect(job).resolves.toBeUndefined();
    const t = await ready();
    await t.showPlace('projects');
    passCompile.mockClear();
    await t.warmUp();
    expect(passCompile).toHaveBeenCalled();
    t.dispose();
  });

  it('works before init: the place is chosen and init keeps it', async () => {
    const s = make();
    await s.showPlace('projects');
    await s.init(canvas, 'medium');
    expect(s.stats().active).toBe('projects');
    s.dispose();
  });
});

describe('overlapping requests: the newest wins', () => {
  it('a queued showPlace does not overwrite a later attachRoom', async () => {
    const s = await ready();
    await s.prepareRoom('work');
    const queued = s.showPlace('court');
    const attached = s.attachRoom('work');
    await Promise.all([queued, attached]);
    expect(s.stats().active).toBe('work');
    expect(groupsVisible().filter(Boolean)).toHaveLength(1);
    s.dispose();
  });

  it('a stopped walk-in: showPlace(court) then attachRoom(projects) while the swap compiles ends on projects', async () => {
    const s = await ready();
    let release: () => void = () => {};
    passCompile.mockImplementationOnce(() => new Promise<void>((r) => (release = r)));
    const swap = s.showPlace('projects');
    await vi.waitFor(() => expect(passCompile).toHaveBeenCalled());
    const back = s.showPlace('court');
    const stay = s.attachRoom('projects');
    release();
    await Promise.all([swap, back, stay]);
    expect(s.stats().active).toBe('projects');
    s.setPaused(false);
    await s.renderNow(); // the compile gate has ended
    s.dispose();
  });

  it('a slow attachRoom load does not hide a court shown meanwhile', async () => {
    const s = await ready();
    const slow = s.attachRoom('projects');
    const court = s.attachRoom('court');
    await Promise.all([slow, court]);
    expect(s.stats().active).toBe('court');
    expect(groupsVisible()).toEqual([true, false]);
    s.dispose();
  });

  it('the court drawn by the loop counts as compiled: the way back does not compile again', async () => {
    const s = await ready();
    s.setPaused(false);
    loop?.();
    await s.showPlace('projects');
    passCompile.mockClear();
    await s.showPlace('court');
    expect(passCompile).not.toHaveBeenCalled();
    s.dispose();
  });
});

describe('walk lights', () => {
  it('are all 1 after init, clamp, and stay apart from the reveal lights', async () => {
    const s = await ready();
    expect(s.stats().walk).toEqual(Object.fromEntries(WALK_LIGHTS.map((l) => [l, 1])));
    s.setLightLevel('room:key', 0.4);
    s.setLightLevel('tunnel', 9);
    s.setLightLevel('room:fill', -1);
    s.setLightLevel('nope' as never, 0);
    expect(s.stats().walk['room:key']).toBe(0.4);
    expect(s.stats().walk.tunnel).toBe(1);
    expect(s.stats().walk['room:fill']).toBe(0);
    expect(Object.values(s.stats().lights)).toEqual(Array(11).fill(1));
    s.dispose();
  });

  it('a level set before the room builds is applied when it builds', async () => {
    const s = await ready();
    for (const l of WALK_LIGHTS) s.setLightLevel(l, 0);
    await s.prepareRoom('projects');
    const room = sceneSeen!.children.filter((c) => (c as THREE.Group).isGroup)[1]!;
    const lights: THREE.Light[] = [];
    room.traverse((o) => {
      if ((o as THREE.Light).isLight) lights.push(o as THREE.Light);
    });
    expect(lights.length).toBeGreaterThan(1);
    for (const l of lights) expect(l.intensity).toBe(0);
    s.dispose();
  });

  it('screenRect is null for a room that is built but not shown, and finds the frames once it is', async () => {
    const s = await ready();
    await s.prepareRoom('projects');
    expect(s.screenRect({ kind: 'category', category: 'data' })).toBeNull();
    await s.showPlace('projects');
    s.setCameraPose(s.endFrame('projects'));
    const [left, centre, right] = (['real-consumers', 'data', 'software'] as const).map((category) => s.screenRect({ kind: 'category', category })!);
    for (const r of [left, centre, right]) expect(r).not.toBeNull();
    expect(left!.x).toBeLessThan(centre!.x);
    expect(centre!.x).toBeLessThan(right!.x);
    expect(centre!.x + centre!.width / 2).toBeCloseTo(50, 0); // the centre frame is centred in a 100 px view
    expect(centre!.height).toBeGreaterThan(left!.height);
    expect(s.screenRect({ kind: 'room', room: 'press' })).toBeNull();
    s.dispose();
  });
});
