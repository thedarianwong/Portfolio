// A direct link to Shoot Around on a phone: the seven sign rects are measured before any frame is drawn, and must already be in the
// tall layout (the court's camera is portrait), on screen, and the same as after a drawn frame. Picking before a frame uses the same layout.
import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { endFrame } from '../../src/scene/rig';
import type { Exhibit } from '../../src/types';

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
      setAnimationLoop: () => {},
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(390, 844),
    },
  }),
  createBloomPipeline: () => ({ key: 'x', pipeline: { render: () => {} }, scenePass: { compileAsync: () => Promise.resolve(), renderTarget: null }, dispose: () => {} }),
}));
vi.mock('../../src/scene/courtModels', () => ({ loadCourtModel: () => new Promise(() => {}) }));
vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 390, innerHeight: 844, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
vi.stubGlobal('document', {
  createElement: () => {
    const g = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : () => ({ addColorStop() {}, width: 10 })), set: (o, k: string, v) => ((o[k] = v), true) });
    return { width: 0, height: 0, getContext: () => g };
  },
});

const { createHallScene } = await import('../../src/scene/hall');
const IDS = ['basketball', 'badminton', 'volleyball', 'photography-videography', 'building-projects', 'stock-market', 'shows-and-anime'];
const exhibits: Exhibit[] = IDS.map((id) => ({ id, room: 'personal', year: '2026', title: id, oneLine: '', links: {}, seeAlso: [], highlights: [] }) as Exhibit);
const bounds = { left: 0, top: 0, width: 390, height: 844 };
const listeners = new Map<string, (e: unknown) => void>();
const canvas = { clientWidth: 390, clientHeight: 844, style: {}, addEventListener: (t: string, f: (e: unknown) => void) => listeners.set(t, f), removeEventListener() {}, getBoundingClientRect: () => bounds } as unknown as HTMLCanvasElement;

describe('Shoot Around direct link on a phone, no frame drawn yet', () => {
  it('all seven sign rects are on screen and in the tall layout, equal to those after a drawn frame', async () => {
    const s = createHallScene({ bus: { emit: () => {} }, exhibits, palettes: PALETTES });
    s.setPaused(true);
    await s.init(canvas, 'low');
    s.setCameraPose(endFrame('personal', 390 / 844));
    await s.attachRoom('personal');
    const rects = IDS.map((id) => s.screenRect({ kind: 'spot', id }));
    rects.forEach((r, i) => {
      expect(r, IDS[i]).not.toBeNull();
      expect(r!.width, IDS[i]).toBeGreaterThan(8);
      expect(r!.x, IDS[i]).toBeGreaterThanOrEqual(0);
      expect(r!.x + r!.width, IDS[i]).toBeLessThanOrEqual(390);
      expect(r!.y, IDS[i]).toBeGreaterThanOrEqual(0);
      expect(r!.y + r!.height, IDS[i]).toBeLessThanOrEqual(844);
    });
    // Seven distinct places (the wide layout put several off the left edge or on top of each other).
    expect(new Set(rects.map((r) => `${Math.round(r!.x / 4)},${Math.round(r!.y / 4)}`)).size).toBe(7);
    await s.renderNow(); // a drawn frame: the layout the camera's shape always had
    const after = IDS.map((id) => s.screenRect({ kind: 'spot', id }));
    rects.forEach((r, i) => {
      expect(r!.x, IDS[i]).toBeCloseTo(after[i]!.x, 3);
      expect(r!.y, IDS[i]).toBeCloseTo(after[i]!.y, 3);
      expect(r!.width, IDS[i]).toBeCloseTo(after[i]!.width, 3);
    });
    s.dispose();
  });

  it('a tap on a sign before any frame is drawn picks that sign', async () => {
    // The centres a drawn frame gives...
    const a = createHallScene({ bus: { emit: () => {} }, exhibits, palettes: PALETTES });
    a.setPaused(true);
    await a.init(canvas, 'low');
    a.setCameraPose(endFrame('personal', 390 / 844));
    await a.attachRoom('personal');
    await a.renderNow();
    const centres = IDS.map((id) => {
      const r = a.screenRect({ kind: 'spot', id })!;
      return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    a.dispose();
    // ...are where taps land on a scene that has drawn nothing.
    const picked: string[] = [];
    const b = createHallScene({ bus: { emit: (_t: string, p: unknown) => picked.push(((p as { target: { id: string } }).target).id) } as never, exhibits, palettes: PALETTES });
    b.setPaused(true);
    await b.init(canvas, 'low');
    b.setCameraPose(endFrame('personal', 390 / 844));
    await b.attachRoom('personal');
    for (const c of centres) {
      listeners.get('pointerdown')?.({ clientX: c.x, clientY: c.y, timeStamp: 0 });
      listeners.get('pointerup')?.({ clientX: c.x, clientY: c.y, timeStamp: 50 });
    }
    expect(picked).toEqual(IDS);
    b.dispose();
  });
});
