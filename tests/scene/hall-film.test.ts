// The film pass follows the scene's own room: it glides when the change is in view, is set at once when nothing can be seen,
// and adds no light to a black frame (a walk-in's black, a room whose lights are not up yet).
import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { FILM_ROOMS, type Film } from '../../src/scene/film';
import { REVEAL_LIGHTS } from '../../src/scene/reveal';
import { WALK_LIGHTS } from '../../src/scene/walk';
import { FIXTURE_EXHIBITS } from './fixtures';

let loop: (() => void) | null = null;
let film: Film | null = null;
const seen: { cover: number[] } = { cover: [] };
const asked = { bloom: 0 };
vi.mock('../../src/scene/renderer', () => ({
  requestBloom: () => asked.bloom++,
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
    return { key: 'x', bloom: false, pipeline: { render: () => seen.cover.push(film!.cover) }, scenePass: { compileAsync: () => Promise.resolve(), renderTarget: null }, dispose: () => {} };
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
async function make(paused: boolean): Promise<ReturnType<typeof createHallScene>> {
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  seen.cover = [];
  const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
  s.setPaused(paused);
  await s.init(canvas, 'low');
  await s.attachRoom('court');
  // A direct link holds the court dark while its models load (they never do here): these tests are about the film, so wait the hold out.
  if (!paused) ticks(300);
  return s;
}
const ticks = (n: number, ms = 16): void => {
  for (let i = 0; i < n; i++) {
    clock += ms;
    loop?.();
  }
};

describe('film follows the scene', () => {
  it('a change in view (court to Shoot Around) glides; nothing jumps on the change itself', async () => {
    const s = await make(false);
    ticks(3);
    expect(film!.blend.target).toBe('court');
    await s.attachRoom('personal');
    expect(film!.blend.target).toBe('personal');
    expect(film!.blend.current.sun).toBe(FILM_ROOMS.court.sun); // not yet moved
    ticks(10);
    expect(film!.blend.current.sun).toBeLessThan(FILM_ROOMS.court.sun);
    expect(film!.blend.current.sun).toBeGreaterThan(FILM_ROOMS.personal.sun);
    ticks(200);
    expect(film!.blend.current.sun).toBeCloseTo(FILM_ROOMS.personal.sun, 3);
    s.dispose();
  });

  it('a change made in the black is set at once (a walk-in through black shows no blend)', async () => {
    const s = await make(false);
    ticks(3);
    for (const l of [...REVEAL_LIGHTS, ...WALK_LIGHTS]) s.setLightLevel(l, 0); // the walk-in's black: the corridor is out too
    ticks(2);
    await s.attachRoom('projects');
    expect(film!.blend.current.sun).toBe(FILM_ROOMS.projects.sun);
    expect(film!.blend.current.shade).toEqual([...FILM_ROOMS.projects.shade]);
    s.dispose();
  });

  it('a held frame (paused) shows the room at rest', async () => {
    const s = await make(true);
    await s.attachRoom('education');
    expect(film!.blend.current.sun).toBe(FILM_ROOMS.education.sun);
    s.dispose();
  });

  it('black stays black: on the court no light means no cover, in a room the corridor light does not count', async () => {
    const s = await make(false);
    ticks(2);
    expect(seen.cover.at(-1)).toBe(1);
    for (const l of REVEAL_LIGHTS) s.setLightLevel(l, 0);
    s.setLightLevel('tunnel', 1);
    ticks(1);
    expect(seen.cover.at(-1)).toBe(1); // the lit corridor is in view: the film is on it
    s.setLightLevel('tunnel', 0);
    ticks(1);
    expect(seen.cover.at(-1)).toBe(0);
    await s.attachRoom('work');
    for (const l of ['room:fill', 'room:key', 'room:rise', 'room:drape', 'room:spot:1', 'room:spot:2', 'room:spot:3'] as const) s.setLightLevel(l, 0);
    s.setLightLevel('tunnel', 1);
    ticks(1);
    expect(seen.cover.at(-1)).toBe(0); // the room is dark though the corridor is still lit
    s.setLightLevel('room:key', 1);
    ticks(1);
    expect(seen.cover.at(-1)).toBe(1);
    s.dispose();
  });

  it('stats().bloom is true only when the bloom is in the pipeline (a high tier whose chunk never came reports false)', async () => {
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
    await s.init(canvas, 'high');
    expect(s.stats().bloom).toBe(false);
    expect(asked.bloom).toBeGreaterThan(0); // and it asks for the chunk for the next rebuild
    s.dispose();
  });
});
