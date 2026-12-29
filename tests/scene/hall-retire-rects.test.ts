// The rects of the Retirement's jerseys once the painted jersey model is in (the coded shapes then become hidden pick proxies).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three/webgpu';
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

vi.mock('../../src/scene/courtModels', () => ({
  // Only the jersey model comes in: the painted one hides the coded jerseys and keeps them as the hit targets.
  loadCourtModel: async (name: string) => {
    if (name !== 'jersey') throw new Error('not in this test');
    const g = new THREE.Group();
    g.userData.createRetirement = () => ({ setPose: () => {}, setRise: () => {}, setSpot: () => {} });
    return g;
  },
}));

import { REVEAL_LIGHTS } from '../../src/scene/reveal';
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

describe('the Retirement jersey rects', () => {
  it('are three, each about the jersey as drawn (2.2 x 3.0 m), after the jersey model hides the coded shapes', async () => {
    for (const [w, h] of [[1280, 800], [390, 844]] as const) {
      const s = await ready(w, h);
      await s.attachRoom('education');
      REVEAL_LIGHTS.forEach((l) => s.setLightLevel(l, 0)); // the walk-in's black: the only time a model may go in
      s.setCameraPose({ position: { x: 0, y: 1.6, z: 2 }, target: { x: 0, y: 8, z: -10.5 }, fov: 70 });
      for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
      REVEAL_LIGHTS.forEach((l) => s.setLightLevel(l, 1));
      const rects = ['e-1', 'e-2', 'e-3'].map((id) => s.screenRect({ kind: 'jersey', id }));
      for (const r of rects) {
        expect(r, `${w}`).not.toBeNull();
        expect(r!.width).toBeGreaterThan(10);
        expect(r!.height / r!.width).toBeGreaterThan(1); // taller than wide, as 3.0 over 2.2
        expect(r!.height / r!.width).toBeLessThan(2.2);
      }
      s.dispose();
    }
  });
});
