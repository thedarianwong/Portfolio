// The dress-up hold on a direct link: the picture is black (film cover 0) on both routes, and only Shoot Around's key light is
// dimmed by it; play and flight are positions in a shot's time and stay where they are.
import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import type { Film } from '../../src/scene/film';
import { REVEAL_LIGHTS } from '../../src/scene/reveal';
import { shootDrawn } from '../../src/scene/shootLevels';
import { FIXTURE_EXHIBITS } from './fixtures';

let loop: (() => void) | null = null;
let film: Film | null = null;
const seen: { cover: number[] } = { cover: [] };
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
      render: () => {},
      dispose: () => {},
      setAnimationLoop: (f: (() => void) | null) => {
        loop = f;
      },
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(1280, 800),
    },
  }),
  createBloomPipeline: (_r: unknown, _s: unknown, _c: unknown, o: { film: { film: Film } }) => {
    film = o.film.film;
    return { key: 'x', pipeline: { render: () => seen.cover.push(film!.cover) }, scenePass: { compileAsync: () => Promise.resolve(), renderTarget: null }, dispose: () => {} };
  },
}));
vi.mock('../../src/scene/courtModels', () => ({ loadCourtModel: () => new Promise(() => {}) }));
vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
vi.stubGlobal('document', {
  createElement: () => {
    const g = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : () => ({ addColorStop() {}, width: 10 })), set: (o, k: string, v) => ((o[k] = v), true) });
    return { width: 0, height: 0, getContext: () => g };
  },
});

const { createHallScene, compileTuning } = await import('../../src/scene/hall');
compileTuning.slice = Infinity;
const canvas = { clientWidth: 1280, clientHeight: 800, style: {}, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }) } as unknown as HTMLCanvasElement;

let clock = 1000;
const ticks = (n: number, ms = 16): void => {
  for (let i = 0; i < n; i++) {
    clock += ms;
    loop?.();
  }
};

describe('the dress-up hold paints nothing', () => {
  it('shootDrawn dims only the key; play and flight stay at their own values', () => {
    expect(shootDrawn('shoot:key', 0.8, 0)).toBe(0);
    expect(shootDrawn('shoot:key', 0.8, 0.5)).toBeCloseTo(0.4);
    expect(shootDrawn('shoot:play', 0.6, 0)).toBe(0.6);
    expect(shootDrawn('shoot:flight', 1, 0)).toBe(1);
  });

  for (const route of ['court', 'personal'] as const) {
    it(`a direct /${route} is black (cover 0) for the whole hold`, async () => {
      vi.spyOn(performance, 'now').mockImplementation(() => clock);
      seen.cover = [];
      const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
      await s.init(canvas, 'low');
      if (route === 'personal') {
        for (const l of REVEAL_LIGHTS) s.setLightLevel(l, 0);
        s.setLightLevel('shoot:key', 1);
        await s.attachRoom('personal');
      } else await s.attachRoom('court');
      ticks(3); // the first frames start the hold
      seen.cover = [];
      ticks(40); // well inside HOLD_MS (1200 ms): the models never arrive
      expect(seen.cover.length).toBeGreaterThan(10);
      expect(Math.max(...seen.cover)).toBe(0);
      s.dispose();
    });
  }

  it('pausing during the hold (a pop-up opens) lifts it at once, and closing the pop-up never starts it again', async () => {
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    seen.cover = [];
    const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
    await s.init(canvas, 'low');
    await s.attachRoom('court');
    ticks(3);
    ticks(10);
    expect(seen.cover.at(-1)).toBe(0); // in the hold
    s.setPaused(true);
    expect(seen.cover.at(-1)).toBe(1); // the held frame is lit
    s.setPaused(false);
    seen.cover = [];
    ticks(40);
    expect(Math.min(...seen.cover)).toBe(1); // no second hold
    s.dispose();
  });

  it('a room held from the start (an exhibit link) is shown by renderNow and never held afterwards', async () => {
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    seen.cover = [];
    const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
    s.setPaused(true);
    await s.init(canvas, 'low');
    await s.attachRoom('court');
    await s.renderNow();
    expect(seen.cover.at(-1)).toBe(1);
    s.setPaused(false);
    seen.cover = [];
    ticks(40);
    expect(Math.min(...seen.cover)).toBe(1);
    s.dispose();
  });
});
