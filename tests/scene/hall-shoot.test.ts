// Shoot Around in the hall: the levels, the signs' pick targets and rects, and the one ball. Renderer mocked.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import type { Exhibit } from '../../src/types';
import { FIXTURE_EXHIBITS } from './fixtures';

const render = vi.fn();
const seen: { scene: unknown } = { scene: null };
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
  createBloomPipeline: (_r: unknown, scene: unknown) => (seen.scene = scene, { pipeline: { render }, scenePass: { compileAsync: () => Promise.resolve() }, key: 'k', dispose: () => {} }),
}));
vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });

const { createHallScene } = await import('../../src/scene/hall');
const base = FIXTURE_EXHIBITS.find((e) => e.id === 'w-1') as Exhibit;
const interests = (n: number): Exhibit[] => [
  ...FIXTURE_EXHIBITS.filter((e) => e.room !== 'personal'),
  ...Array.from({ length: n }, (_, i) => ({ ...base, id: `interest-${i + 1}`, title: `Interest ${i + 1}`, room: 'personal' as const })),
];
const canvasOf = (w: number, h: number) => ({ clientWidth: w, clientHeight: h, style: {}, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }) }) as unknown as HTMLCanvasElement;
async function ready(w: number, h: number, n = 7, tier: 'high' | 'medium' | 'low' = 'medium') {
  const s = createHallScene({ bus: { emit: () => {} }, exhibits: interests(n), palettes: PALETTES });
  await s.init(canvasOf(w, h), tier);
  s.setPaused(true);
  return s;
}
beforeEach(() => render.mockClear());

describe('Shoot Around in the hall', () => {
  it('rests at 0: no sign has a rect or can be tapped on the standing court', async () => {
    const s = await ready(1280, 800);
    await s.prepareRoom('personal'); // the code is in, the court is standing
    await s.attachRoom('court');
    s.setCameraPose(s.endFrame('personal'));
    expect(s.screenRect({ kind: 'spot', id: 'interest-1' })).toBeNull();
    s.dispose();
  });
  for (const [w, h] of [[1280, 800], [390, 844]] as const) {
    it(`at the end every sign has a rect inside the screen, and none overlap (${w}x${h})`, async () => {
      const s = await ready(w, h);
      await s.attachRoom('personal');
      for (const l of ['shoot:key', 'shoot:play', 'shoot:flight'] as const) s.setLightLevel(l, 1);
      s.setCameraPose(s.endFrame('personal'));
      await s.renderNow(); // a frame: the signs take the window's wide or tall layout
      const rects = Array.from({ length: 7 }, (_, i) => s.screenRect({ kind: 'spot', id: `interest-${i + 1}` }));
      for (const r of rects) {
        expect(r).not.toBeNull();
        expect(r!.x).toBeGreaterThanOrEqual(0);
        expect(r!.x + r!.width).toBeLessThanOrEqual(w);
        expect(r!.y).toBeGreaterThanOrEqual(0);
        expect(r!.y + r!.height).toBeLessThanOrEqual(h);
        expect(r!.width).toBeGreaterThan(40);
      }
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++) {
          const [a, b] = [rects[i]!, rects[j]!];
          const apart = a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1;
          expect(apart, `${i} and ${j}`).toBe(true);
        }
      s.dispose();
    });
  }
  for (const tier of ['high', 'medium', 'low'] as const) {
    it(`exactly one ball is drawn through the whole moment, at rest and while it plays (${tier})`, async () => {
      const s = await ready(390, 844, 7, tier);
      await s.attachRoom('personal');
      const balls = (): number => {
        const scene = (render.mock.calls.at(-1)?.[0] ?? seen.scene) as import('three/webgpu').Object3D;
        scene.updateMatrixWorld(true);
        let n = 0;
        scene.traverse((o) => {
          const m = o as import('three/webgpu').Mesh;
          const g = m.geometry as { type?: string; parameters?: { radius?: number } } | undefined;
          if (!m.isMesh || g?.type !== 'SphereGeometry' || g.parameters?.radius !== 0.12) return;
          for (let q: import('three/webgpu').Object3D | null = m; q; q = q.parent) if (!q.visible) return;
          if (m.matrixWorld.getMaxScaleOnAxis() < 0.01) return;
          n++;
        });
        return n;
      };
      for (const [play, flight] of [[0, 0], [0.05, 0], [0.4, 0], [0.8, 0], [1, 0], [1, 0.2], [1, 0.8], [1, 1], [0, 1], [0, 0]] as const) {
        s.setLightLevel('shoot:play', play);
        s.setLightLevel('shoot:flight', flight);
        await s.renderNow();
        // On the standing court at rest: the court's ball, and none of Shoot Around's; once it plays: Shoot Around's alone.
        expect(balls(), `play ${play} flight ${flight}`).toBe(1);
      }
      s.dispose();
    });
  }
  it('the ball has its own pick (the ball spot) and goes back to the top of the key at 0', async () => {
    const s = await ready(1280, 800);
    await s.prepareRoom('personal');
    await s.attachRoom('court');
    s.setCameraPose(s.endFrame('court'));
    const at = s.screenRect({ kind: 'spot', id: 'ball' })!;
    expect(at).not.toBeNull();
    s.setLightLevel('shoot:play', 0.1); // up off the floor: the same ball, moving
    s.setLightLevel('shoot:play', 0);
    expect(s.screenRect({ kind: 'spot', id: 'ball' })).toEqual(at);
    s.dispose();
  });
});
