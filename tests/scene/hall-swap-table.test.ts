// The whole class of "models swap in the wrong light" bugs, as one table: every place the visitor can start (the court, Shoot Around,
// the Retirement, each room, which is also an exhibit's page) x the order things arrive in (models before or after the first compile)
// x the way the visitor gets back to the lit court (the Back button, or a walk-in's black). The mocked renderer's compile and the
// model loader are gated by the test; the scene's real reveal uniforms and Shoot Around's key uniform are read for "anything lit".
// Rules: a model never swaps in while the court is on show and anything is lit, and once the visitor stands on the lit court
// every model is in and no coded ball is under it.
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { BALL_AT } from '../../src/scene/courtLayout';
import { REVEAL_LIGHTS } from '../../src/scene/reveal';
import type { PlaceId } from '../../src/types';
import { FIXTURE_EXHIBITS } from './fixtures';

type Uniforms = Record<string, { value: number }>;
const recorded: Uniforms[] = [];
const compile = { open: false, waiters: [] as Array<() => void> };
const modelsGate = { open: false, waiters: [] as Array<() => void> };
const open = (g: { open: boolean; waiters: Array<() => void> }): void => {
  g.open = true;
  g.waiters.splice(0).forEach((f) => f());
};
const waitOn = (g: { open: boolean; waiters: Array<() => void> }): Promise<void> => (g.open ? Promise.resolve() : new Promise<void>((r) => g.waiters.push(r)));
let loop: (() => void) | null = null;

vi.mock('../../src/scene/renderer', () => ({
  createRenderer: async () => ({
    backend: 'WebGL2',
    renderer: {
      compileAsync: () => waitOn(compile),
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
  createBloomPipeline: () => ({ key: 'x', pipeline: { render: () => {} }, scenePass: { compileAsync: () => Promise.resolve(), renderTarget: null }, dispose: () => {} }),
}));
vi.mock('../../src/scene/revealNodes', async (orig) => {
  const m = await orig<typeof import('../../src/scene/revealNodes')>();
  return {
    ...m,
    createRevealUniforms: () => {
      const u = m.createRevealUniforms();
      recorded.push(u as unknown as Uniforms);
      return u;
    },
  };
});
vi.mock('../../src/scene/courtModels', () => ({
  loadCourtModel: async () => {
    await waitOn(modelsGate);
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
let coarse = true;
vi.stubGlobal('matchMedia', (q: string) => ({ matches: coarse && q.includes('pointer: coarse'), addEventListener() {}, removeEventListener() {} }));

const { createHallScene, compileTuning } = await import('../../src/scene/hall');
const { shootKeyOf } = await import('../../src/scene/revealNodes');
compileTuning.slice = Infinity;
const canvas = { clientWidth: 100, clientHeight: 100, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
const wait = (ms = 1): Promise<void> => new Promise((r) => setTimeout(r, ms));
afterEach(() => vi.restoreAllMocks());

type Start = 'court' | 'personal' | 'education' | 'projects' | 'work' | 'research' | 'press';
type Arrival = 'models-first' | 'compile-first' | 'compile-in-walk';
type Finish = 'stay' | 'back-button' | 'back-walk' | 'walk-shoot' | 'walk-retirement';

async function scenario(start: Start, arrival: Arrival, finish: Finish, dwell = 600): Promise<{ bad: string[]; models: number; coded: number }> {
  recorded.length = 0;
  compile.open = false;
  modelsGate.open = false;
  loop = null;
  let clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  let root: THREE.Scene | null = null;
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
  const sc = root as unknown as THREE.Scene;

  // The court's group: the scene child holding the coded ball.
  let courtGroup: THREE.Object3D | null = null;
  sc.updateMatrixWorld(true);
  sc.traverse((o) => {
    if (courtGroup || !(o as THREE.Mesh).isMesh) return;
    const p = o.getWorldPosition(new THREE.Vector3());
    if (Math.hypot(p.x - BALL_AT.x, p.y - 0.12, p.z - BALL_AT.z) < 0.05) {
      let g: THREE.Object3D = o;
      while (g.parent && g.parent !== sc) g = g.parent;
      courtGroup = g;
    }
  });
  const reveal = recorded[0] as Uniforms;
  const key = shootKeyOf(reveal as never) as unknown as { value: number };
  const lit = (): boolean => REVEAL_LIGHTS.some((l) => (reveal[l]?.value ?? 0) > 0.01) || key.value > 0.01;
  const modelCount = (): number => {
    let n = 0;
    sc.traverse((o) => {
      if (o.name === 'MODEL') n++;
    });
    return n;
  };
  const codedBalls = (): number => {
    let n = 0;
    sc.updateMatrixWorld(true);
    sc.traverseVisible((o) => {
      if (o.name === 'MODEL' || !(o as THREE.Mesh).isMesh) return;
      const p = o.getWorldPosition(new THREE.Vector3());
      if (Math.hypot(p.x - BALL_AT.x, p.y - 0.12, p.z - BALL_AT.z) < 0.05) n++;
    });
    return n;
  };

  const bad: string[] = [];
  let seen = 0;
  let what = 'init';
  const observe = (): void => {
    const now = modelCount();
    if (now > seen && (courtGroup as THREE.Object3D | null)?.visible && lit()) bad.push(`${what}: ${now - seen} model(s) swapped in with the court on show and a light at ${JSON.stringify({ key: key.value, house: REVEAL_LIGHTS.map((l) => reveal[l]?.value) })}`);
    seen = now;
  };
  // compile-in-walk: the first compile ends about a second in, while a walk-in's key light is coming up.
  const at = {
    models: arrival === 'compile-first' ? 2500 : 100,
    compile: arrival === 'compile-first' ? 100 : arrival === 'compile-in-walk' ? 1000 : 2500,
  };
  const t0 = clock;
  /** `ms` of simulated time at 60 fps; the gates open at their times. */
  const run = async (ms: number, label: string): Promise<void> => {
    what = label;
    for (let t = 0; t < ms; t += 32) {
      clock += 32;
      if (clock - t0 >= at.models && !modelsGate.open) open(modelsGate);
      if (clock - t0 >= at.compile && !compile.open) open(compile);
      loop?.();
      observe();
      if (t % 192 === 0) {
        await wait();
        observe();
      }
    }
  };
  const set = (name: string, v: number, label: string): void => {
    what = label;
    s.setLightLevel(name as never, v);
    observe();
  };
  /** Lights ramp over `steps` ticks. */
  const ramp = async (names: readonly string[], from: number, to: number, label: string, steps = 10): Promise<void> => {
    for (let i = 1; i <= steps; i++) {
      for (const n of names) set(n, from + ((to - from) * i) / steps, label);
      await run(16, label);
    }
  };
  const attach = async (p: PlaceId, label: string): Promise<void> => {
    what = label;
    await s.attachRoom(p);
    observe();
  };
  const show = async (p: PlaceId, label: string): Promise<void> => {
    what = label;
    let finished = false;
    const done = s.showPlace(p).then(() => {
      finished = true;
    });
    // The compile it waits for (a gate the test opens at its time) and the settle after it run on while the clock ticks.
    for (let i = 0; i < 2000 && !finished; i++) {
      await run(32, label);
      await wait(3);
    }
    await done;
    observe();
  };

  // main.ts's real order on a direct link.
  await attach(start, `direct ${start}`);
  s.setPaused(false);
  void s.renderNow();
  await run(600, `first frames at ${start}`);
  if (dwell > 600) await run(dwell, `staying at ${start}`);

  const standingLevel = start === 'education' ? 0.35 : start === 'personal' ? 0 : 1;
  const black = (label: string, from = 1): Promise<void> => ramp([...REVEAL_LIGHTS], from, 0, label);
  const light = (label: string): Promise<void> => ramp([...REVEAL_LIGHTS], 0, 1, label);
  if (finish === 'back-button') {
    await attach('court', 'back button');
  } else if (finish === 'back-walk') {
    await black('walk back, black', standingLevel);
    if (start === 'personal') await ramp(['shoot:key'], 1, 0, 'walk back, key down (place is still personal)');
    await show('court', 'walk back, arrive');
    await light('walk back, lights up');
  } else if (finish === 'walk-shoot') {
    await black('walk-in to Shoot Around, black');
    await ramp(['shoot:key'], 0, 1, 'walk-in, key up');
    await run(320, 'walk-in, key held (place is still the court)');
    await show('personal', 'walk-in, arrive');
    await run(300, 'in Shoot Around');
    await ramp(['shoot:key'], 1, 0, 'walk back, key down (place is still personal)');
    await run(200, 'walk back, black');
    await show('court', 'walk back, arrive');
    await light('walk back, lights up');
  } else if (finish === 'walk-retirement') {
    await black('walk-in to the Retirement, black');
    await ramp(REVEAL_LIGHTS.filter((l) => l !== 'crowd'), 0, 0.35, 'retirement light up');
    await show('education', 'walk-in, arrive');
    await run(500, 'in the Retirement');
    await black('walk back, black');
    await show('court', 'walk back, arrive');
    await light('walk back, lights up');
  }
  // Standing on the lit court.
  const standing = (): boolean => REVEAL_LIGHTS.every((l) => (reveal[l]?.value ?? 0) > 0.99) && key.value < 0.01;
  await run(9000, 'standing on the lit court');
  expect(standing(), 'the court ends lit and the Shoot Around key out').toBe(true);
  const out = { bad, models: modelCount(), coded: codedBalls() };
  s.dispose();
  return out;
}

const STARTS: Start[] = ['court', 'personal', 'education', 'projects', 'work', 'research', 'press'];
const FINISHES: Record<Start, Finish[]> = {
  court: ['stay', 'walk-shoot', 'walk-retirement'],
  personal: ['back-button', 'back-walk'],
  education: ['back-button', 'back-walk'],
  projects: ['back-button', 'back-walk'],
  work: ['back-button', 'back-walk'],
  research: ['back-button', 'back-walk'],
  press: ['back-button', 'back-walk'],
};
const ARRIVALS: Arrival[] = ['models-first', 'compile-first', 'compile-in-walk'];
// A short stay, and a long one (long enough for the idle dip of the lights to come due before the visitor leaves).
const CASES = STARTS.flatMap((st) => FINISHES[st].flatMap((f) => ARRIVALS.flatMap((a) => [600, 8000].map((d) => [st, a, f, d] as const))));

describe('models in, whatever the start, the arrival order and the way back', () => {
  let expected = 0;
  it('control: the court direct link brings every model in', async () => {
    const r = await scenario('court', 'models-first', 'stay');
    expected = r.models;
    expect(expected).toBeGreaterThan(5);
    expect(r.bad).toEqual([]);
    expect(r.coded).toBe(0);
  }, 120000);

  it.each(CASES)('start %s, %s, then %s, stay %i ms: no swap while lit; every model in on the lit court', async (start, arrival, finish, dwell) => {
    const r = await scenario(start, arrival, finish, dwell);
    expect(r.bad).toEqual([]);
    expect(r.models).toBe(expected);
    expect(r.coded).toBe(0);
  }, 180000);

  it('the same on a desktop pointer (no first compile hold)', async () => {
    coarse = false;
    try {
      for (const [st, f] of [['personal', 'back-walk'], ['court', 'walk-shoot'], ['education', 'back-button']] as const) {
        const r = await scenario(st, 'compile-first', f);
        expect(r.bad, `${st} ${f}`).toEqual([]);
        expect(r.models, `${st} ${f}`).toBe(expected);
      }
    } finally {
      coarse = true;
    }
  }, 120000);
});
