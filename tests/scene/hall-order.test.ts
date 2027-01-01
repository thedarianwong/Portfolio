// main.ts's real order on a phone's direct link: setPaused(true), init, attachRoom, setPaused(false), renderNow, with the lights left at 1.
// The first compile (initWarm) outlasts the models; the captured animation tick runs the dress-up (hold, dip). Models must end up in and
// no coded shape under them, whether the compile ends fast, late, fails, or sticks.
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { BALL_AT } from '../../src/scene/courtLayout';
import { FIXTURE_EXHIBITS } from './fixtures';

const gate: { mode: 'hold' | 'free'; release: (() => void) | null; fail: (() => void) | null } = { mode: 'hold', release: null, fail: null };
let loop: (() => void) | null = null;
// Every tier renders through the film pass, so the compile the test holds is the pass's own.
function holdCompile(): Promise<void> {
  return gate.mode === 'hold'
    ? new Promise<void>((res, rej) => {
        gate.release = res;
        gate.fail = () => rej(new Error('compile failed'));
      })
    : Promise.resolve();
}
vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync: holdCompile,
      getRenderTarget: () => null,
      getMRT: () => null,
      contextNode: null,
      setRenderTarget: () => {},
      setMRT: () => {},
      render: () => {},
      dispose: () => {},
      setAnimationLoop: (f: (() => void) | null) => {
        if (f) loop = f;
      },
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(100, 100),
    },
  }),
  createBloomPipeline: () => ({ key: 'x', pipeline: { render: () => {} }, scenePass: { compileAsync: holdCompile, renderTarget: null }, dispose: () => {} }),
}));
vi.mock('../../src/scene/courtModels', () => ({
  loadCourtModel: async () => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    m.name = 'MODEL';
    g.add(m);
    return g;
  },
}));

vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), addEventListener() {}, removeEventListener() {} }));

const { createHallScene, compileTuning } = await import('../../src/scene/hall');
compileTuning.slice = Infinity;
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
const wait = (ms = 20): Promise<void> => new Promise((r) => setTimeout(r, ms));

let root: THREE.Scene | null = null;
let clock = 1000;
afterEach(() => vi.restoreAllMocks());

function counts(): { models: number; codedBalls: number } {
  const sc = root as THREE.Scene;
  sc.updateMatrixWorld(true);
  let models = 0;
  let codedBalls = 0;
  sc.traverseVisible((o) => {
    if (o.name === 'MODEL') models++;
    else if ((o as THREE.Mesh).isMesh) {
      const p = o.getWorldPosition(new THREE.Vector3());
      if (Math.hypot(p.x - BALL_AT.x, p.y - 0.12, p.z - BALL_AT.z) < 0.05) codedBalls++;
    }
  });
  return { models, codedBalls };
}

/** The tick for `ms` of simulated time at 60 fps. */
async function run(ms: number): Promise<void> {
  for (let t = 0; t < ms; t += 16) {
    clock += 16;
    loop?.();
    if (t % 160 === 0) await wait(1);
  }
}

async function directLink() {
  gate.mode = 'hold';
  gate.release = null;
  gate.fail = null;
  loop = null;
  clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const orig = THREE.Scene.prototype.add;
  THREE.Scene.prototype.add = function (this: THREE.Scene, ...o: THREE.Object3D[]) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- the hall builds its own scene: this is how the test finds it
    root = this;
    return orig.apply(this, o);
  } as typeof orig;
  const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
  s.setPaused(true);
  await s.init(canvas, 'low');
  THREE.Scene.prototype.add = orig;
  await s.attachRoom('court');
  s.setPaused(false);
  void s.renderNow(); // waits for the compile, like main.ts's
  return s;
}

describe('the phone direct link: models in whatever the compile does', () => {
  it('the compile ends after all the models have landed (1.5 s): models in, no coded ball', async () => {
    const s = await directLink();
    await run(1500);
    expect(counts().models).toBe(0); // nothing swaps while the compile runs
    gate.mode = 'free';
    gate.release?.();
    await wait(20);
    await run(3000);
    expect(counts()).toEqual({ models: expect.any(Number), codedBalls: 0 });
    expect(counts().models).toBeGreaterThan(0);
    s.dispose();
  });

  it('the compile fails: the models still come in', async () => {
    const s = await directLink();
    await run(800);
    gate.mode = 'free';
    gate.fail?.();
    await wait(20);
    await run(3000);
    expect(counts().models).toBeGreaterThan(0);
    expect(counts().codedBalls).toBe(0);
    s.dispose();
  });

  it('the compile ends late (3 s, past the hold): the models come in with the compile, not never', async () => {
    const s = await directLink();
    await run(3000);
    gate.mode = 'free';
    gate.release?.();
    await wait(20);
    await run(3000);
    expect(counts().models).toBeGreaterThan(0);
    expect(counts().codedBalls).toBe(0);
    s.dispose();
  });
});
