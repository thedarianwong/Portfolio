// The hall scene's M5 parts, with the renderer mocked: room moves, stops, the tall end pose, props that follow the camera,
// and the rect of a locker or a tape on screen.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import type { Exhibit } from '../../src/types';
import { FIXTURE_EXHIBITS } from './fixtures';

const render = vi.fn();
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
      setAnimationLoop: () => {},
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
    },
  }),
  createBloomPipeline: () => ({ pipeline: { render }, scenePass: { compileAsync: () => Promise.resolve() }, key: 'k', dispose: () => {} }),
}));
vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });

const { createHallScene } = await import('../../src/scene/hall');
const base = FIXTURE_EXHIBITS.find((e) => e.id === 'w-1') as Exhibit;
const roles = (work: number, lead: number): Exhibit[] => [
  ...FIXTURE_EXHIBITS.filter((e) => e.room !== 'work'),
  ...Array.from({ length: work }, (_, i) => ({ ...base, id: `w${i}`, wall: 'work' as const })),
  ...Array.from({ length: lead }, (_, i) => ({ ...base, id: `l${i}`, wall: 'captain' as const })),
];
const canvasOf = (w: number, h: number) => ({ clientWidth: w, clientHeight: h, style: {}, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }) }) as unknown as HTMLCanvasElement;
async function ready(w: number, h: number, exhibits: Exhibit[] = roles(4, 2)) {
  const s = createHallScene({ bus: { emit: () => {} }, exhibits, palettes: PALETTES });
  await s.init(canvasOf(w, h), 'medium');
  s.setPaused(true);
  return s;
}
beforeEach(() => render.mockClear());

describe('room moves', () => {
  it('are 1 after init, change with setLightLevel, clamp, and reach a room built later', async () => {
    const s = await ready(1280, 800);
    expect(s.stats().moves).toEqual({ 'room:move:1': 1, 'room:move:2': 1, 'room:move:3': 1 });
    s.setLightLevel('room:move:3', 0);
    s.setLightLevel('room:move:2', 2);
    expect(s.stats().moves).toEqual({ 'room:move:1': 1, 'room:move:2': 1, 'room:move:3': 0 });
    await s.attachRoom('research'); // built after the level was set: it starts at the current level
    const levels = (s.stats().moves);
    expect(levels['room:move:3']).toBe(0);
    s.dispose();
  });
  it('do not touch the light levels', async () => {
    const s = await ready(1280, 800);
    s.setLightLevel('room:move:1', 0);
    expect(s.stats().walk['room:fill']).toBe(1);
    expect(s.stats().lights['house:1']).toBe(1);
    s.dispose();
  });
});

describe('standing poses and stops', () => {
  it('endFrame follows the screen shape for the Locker and Film rooms only', async () => {
    const wide = await ready(1280, 800);
    const tall = await ready(390, 844);
    expect(wide.endFrame('work').fov).toBe(52);
    expect(tall.endFrame('work').fov).toBe(56);
    expect(wide.endFrame('research').fov).toBe(50);
    expect(tall.endFrame('research').fov).toBe(67) // M6-B: the lead's lens for Film Study on a phone;
    expect(tall.endFrame('projects')).toEqual(wide.endFrame('projects'));
    wide.dispose();
    tall.dispose();
  });
  it('roomStops: seven on a phone, none on a desktop that shows all six, five on the court, none for other rooms', async () => {
    const wide = await ready(1280, 800);
    const tall = await ready(390, 844);
    expect(tall.roomStops!('work')).toEqual([]); // nobody stands in a room whose code is not in yet
    await Promise.all([wide.attachRoom('work'), tall.attachRoom('work')]);
    expect(tall.roomStops!('work').map((x) => x.id)).toEqual(['w3', 'w2', 'w1', 'w0', null, 'l0', 'l1']);
    expect(wide.roomStops!('work')).toEqual([]);
    for (const room of ['projects', 'research', 'press', 'education', 'personal'] as const) expect(tall.roomStops!(room)).toEqual([]);
    // The court's five are the same on every screen (M5-C).
    for (const s of [wide, tall]) expect(s.roomStops!('court').map((x) => x.id)).toEqual(['press', 'projects', null, 'work', 'research']);
    wide.dispose();
    tall.dispose();
  });
  it('a wide screen gets the turning view once a side holds more than four', async () => {
    const wide = await ready(1280, 800, roles(6, 2));
    await wide.attachRoom('work');
    expect(wide.roomStops!('work')).toHaveLength(9);
    wide.dispose();
  });
});

describe('props that follow the camera', () => {
  it('renderNow updates the visible room with the camera it draws with', async () => {
    const s = await ready(1280, 800);
    await s.attachRoom('work');
    s.setLightLevel('room:move:1', 0.5);
    s.setCameraPose({ position: { x: 80, y: 1.6, z: 6 }, target: { x: 80, y: 1.6, z: 0 }, fov: 62 });
    await s.renderNow();
    s.setCameraPose({ position: { x: 80, y: 1.6, z: 5 }, target: { x: 80, y: 1.6, z: 0 }, fov: 62 });
    await s.renderNow();
    expect(render).toHaveBeenCalled();
    s.dispose();
  });
});

describe('picking and screen rects', () => {
  it('a locker has a rect of about its open face, and neighbours do not overlap', async () => {
    const s = await ready(1280, 800);
    await s.attachRoom('work');
    s.setCameraPose(s.endFrame('work'));
    const rects = ['w3', 'w2', 'w1', 'w0', 'l0', 'l1'].map((id) => s.screenRect({ kind: 'exhibit', id }));
    for (const r of rects) {
      expect(r).not.toBeNull();
      expect(r!.width).toBeGreaterThan(60);
      expect(r!.width).toBeLessThan(170); // about a bay of the 1280 px view (outer bays are the widest)
    }
    for (let i = 1; i < rects.length; i++) expect(rects[i]!.x).toBeGreaterThanOrEqual(rects[i - 1]!.x + rects[i - 1]!.width - 2);
    s.dispose();
  });
  it('on a phone at a stop the locker’s header plate is about 165 x 150 px and centred', async () => {
    const s = await ready(390, 844);
    await s.attachRoom('work');
    const stop = s.roomStops!('work').find((x) => x.id === 'w1')!;
    s.setCameraPose(stop.pose);
    const r = s.screenRect({ kind: 'exhibit', id: 'w1' })!;
    // screenRect is the whole header plate (0.96 x 0.86 m), 4.6 m away at lens 56
    expect(r.width).toBeGreaterThan(160);
    expect(r.width).toBeLessThan(190);
    expect(r.height).toBeGreaterThan(135);
    expect(r.height).toBeLessThan(165);
    expect(r.x + r.width / 2).toBeCloseTo(195, 0);
    s.dispose();
  });
  it('a tape has a rect at the end pose on both screen shapes, wide enough for a title on a phone (about 150 px)', async () => {
    for (const [w, h, minW] of [[1280, 800, 150], [390, 844, 130]] as const) {
      const s = await ready(w, h);
      await s.attachRoom('research');
      s.setCameraPose(s.endFrame('research'));
      for (const id of ['r-1', 'r-2', 'r-3', 'r-4']) {
        const r = s.screenRect({ kind: 'exhibit', id })!;
        expect(r, `${id} at ${w}`).not.toBeNull();
        expect(r.width).toBeGreaterThan(minW);
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(w);
      }
      s.dispose();
    }
  });
  it('a plain locker, a missing exhibit and a room that is not shown have no rect', async () => {
    const s = await ready(1280, 800);
    await s.attachRoom('work');
    expect(s.screenRect({ kind: 'exhibit', id: 'nope' })).toBeNull();
    await s.attachRoom('court');
    expect(s.screenRect({ kind: 'exhibit', id: 'w0' })).toBeNull();
    s.dispose();
  });
});
