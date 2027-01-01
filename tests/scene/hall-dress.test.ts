// A coded shape that a Blender model has replaced stays gone, whatever a warm-up, a tier change or a place change does afterwards.
// The deep link's order: the court builds, the models land in the dark hold, and a warm-up that began before the swap ends after it.
// Renderer and model loader mocked; every model is an empty group (the ball's slot only hides the coded ball and adds the model).
import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { REVEAL_LIGHTS } from '../../src/scene/reveal';
import { BALL_AT } from '../../src/scene/courtLayout';
import { FIXTURE_EXHIBITS } from './fixtures';

let release: (() => void) | null = null;
const gate = { hold: true };
// Every tier renders through the film pass, so the compile the test holds is the pass's own.
function holdCompile(): Promise<void> {
  return gate.hold ? new Promise<void>((r) => { release = r; }) : Promise.resolve();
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
      setAnimationLoop: () => {},
      setPixelRatio: () => {},
      setSize: () => {},
      shadowMap: { enabled: false },
      info: { render: { drawCalls: 0, triangles: 0 } },
      getPixelRatio: () => 1,
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(100, 100),
    },
  }),
  createBloomPipeline: () => {
    return { key: 'x', pipeline: { render: () => {} }, scenePass: { compileAsync: holdCompile, renderTarget: null }, dispose: () => {} };
  },
}));
vi.mock('../../src/scene/courtModels', () => ({ loadCourtModel: async () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))); g.children[0]!.name = 'MODEL'; return g; } }));

vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), addEventListener() {}, removeEventListener() {} }));

const { createHallScene, compileTuning } = await import('../../src/scene/hall');
compileTuning.slice = Infinity; // one compile call per warm-up
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
const wait = (ms = 20): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Visible meshes standing where the coded ball stands. */
function codedBallsDrawn(): number {
  let n = 0;
  const root = scene();
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const p = o.getWorldPosition(new THREE.Vector3());
    if (Math.hypot(p.x - BALL_AT.x, p.y - 0.12, p.z - BALL_AT.z) < 0.05) n++;
  });
  return n;
}
/** Model meshes drawn (the mock models each carry one named MODEL). */
function modelsDrawn(): number {
  let n = 0;
  scene().traverseVisible((o) => {
    if (o.name === 'MODEL') n++;
  });
  return n;
}
let root: THREE.Scene | null = null;
const scene = (): THREE.Scene => root as THREE.Scene;

async function deepLink(tier: 'low' | 'high') {
  gate.hold = true;
  release = null;
  const s = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
  root = null;
  const THREE_Scene = THREE.Scene;
  const origAdd = THREE_Scene.prototype.add;
  THREE_Scene.prototype.add = function (this: THREE.Scene, ...o: THREE.Object3D[]) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- the hall builds its own scene: this is how the test finds it
    root = this;
    return origAdd.apply(this, o);
  } as typeof origAdd;
  await s.init(canvas, tier);
  THREE_Scene.prototype.add = origAdd;
  // A deep link holds the court dark until the models are in.
  for (const l of REVEAL_LIGHTS) s.setLightLevel(l, 0);
  return s;
}

describe('a replaced coded shape stays gone', () => {
  it('no swap while the first compile runs; the models come in the moment it ends', async () => {
    const s = await deepLink('low');
    await wait();
    expect(release).toBeTypeOf('function'); // the compile is in flight
    expect(modelsDrawn()).toBe(0); // nothing swapped yet
    gate.hold = false;
    release?.();
    await wait();
    expect(modelsDrawn()).toBeGreaterThan(0);
    expect(codedBallsDrawn()).toBe(0);
    s.dispose();
  });

  it('deep link order: even if a swap lands inside a warm-up, the warm-up ending does not bring the coded ball back', async () => {
    const s = await deepLink('low');
    await wait();
    gate.hold = false;
    release?.();
    await wait(50);
    expect(codedBallsDrawn()).toBe(0);
    // What a warm-up that collected its parts before the swap does when it ends: every part shown again.
    scene().traverse((o) => {
      o.visible = true;
    });
    expect(codedBallsDrawn()).toBe(0);
    s.dispose();
  });

  it('a tier change after the swap leaves the coded ball hidden', async () => {
    const s = await deepLink('high');
    gate.hold = false;
    release?.();
    await wait(50);
    expect(codedBallsDrawn()).toBe(0);
    s.setQuality('low');
    await wait(50);
    s.setQuality('medium');
    await wait(50);
    scene().traverse((o) => {
      o.visible = true;
    });
    expect(codedBallsDrawn()).toBe(0);
    s.dispose();
  });
});
