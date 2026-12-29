import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { buildArena, COURT_WIDTH } from '../../src/scene/arena';
import { HOOP, STAND, TUNNELS } from '../../src/scene/courtLayout';
import { createAudience } from '../../src/scene/courtAudienceMesh';
import { audienceSeats } from '../../src/scene/courtAudience';
import { createPicker } from '../../src/scene/picking';
import { createSwapper, type ModelSlot } from '../../src/scene/modelSwap';
import { FIXTURE_EXHIBITS } from './fixtures';

const later = <T,>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: Error) => void } => {
  let resolve!: (v: T) => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('the swapper', () => {
  it('never swaps while the court is in view, and swaps at the next covered moment', async () => {
    let covered = false;
    const applied: string[] = [];
    const slots: ModelSlot<string>[] = [{ name: 'hoop', apply: (m) => applied.push(m) }];
    const d = later<string>();
    const s = createSwapper({ slots, load: () => d.promise, covered: () => covered });
    s.start();
    d.resolve('hoop-model');
    await tick();
    expect(applied).toEqual([]);
    expect(s.waiting()).toBe(1);
    s.check();
    expect(applied).toEqual([]);
    covered = true;
    s.check();
    expect(applied).toEqual(['hoop-model']);
    expect(s.waiting()).toBe(0);
    expect(s.swapped()).toEqual(['hoop']);
    s.check();
    expect(applied).toHaveLength(1);
  });

  it('swaps on arrival when already covered, and tells the hall', async () => {
    const done: string[][] = [];
    const s = createSwapper({ slots: [{ name: 'ball', apply: () => {} }], load: async () => 'm', covered: () => true, onSwapped: (n) => done.push([...n]) });
    s.start();
    await tick();
    expect(done).toEqual([['ball']]);
  });

  it('a failed or missing model leaves its shape, and the others still swap; start is once', async () => {
    let loads = 0;
    const applied: string[] = [];
    const slots: ModelSlot<string>[] = [{ name: 'a', apply: (m) => void applied.push(m) }, { name: 'b', apply: (m) => void applied.push(m) }];
    const s = createSwapper({
      slots,
      load: (n) => {
        loads++;
        return n === 'a' ? Promise.reject(new Error('404')) : Promise.resolve('b-model');
      },
      covered: () => true,
    });
    s.start();
    s.start();
    await tick();
    expect(loads).toBe(2);
    expect(applied).toEqual(['b-model']);
  });

  it('an apply that throws leaves the coded shape and does not stop the rest; nothing happens after dispose', async () => {
    const applied: string[] = [];
    const d = later<string>();
    const s = createSwapper({
      slots: [{ name: 'a', apply: () => { throw new Error('bad'); } }, { name: 'b', apply: (m: string) => void applied.push(m) }] as ModelSlot<string>[],
      load: (n: string) => (n === 'a' ? Promise.resolve('x') : d.promise),
      covered: () => true,
    });
    s.start();
    await tick();
    s.dispose();
    d.resolve('late');
    await tick();
    expect(applied).toEqual([]);
  });
});

describe('the arena slots', () => {
  const make = () => buildArena({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.court, palettes: PALETTES });
  const fake = (): THREE.Group => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardNodeMaterial()));
    return g;
  };

  it('both hoops face the court: each rim is nearer the centre spot than its pole', () => {
    const set = make();
    const model = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.2), new THREE.MeshStandardNodeMaterial());
    pole.name = 'hoop_body';
    pole.position.set(0, 1.5, 0);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), new THREE.MeshStandardNodeMaterial());
    rim.name = 'rim';
    rim.position.set(0, 3.05, -2.18); // the model's board and rim are on -z
    model.add(pole, rim);
    const before = set.group.children.length;
    set.models!.find((m) => m.name === 'hoop')!.apply(model);
    set.group.updateMatrixWorld(true);
    const hoops = set.group.children.slice(before);
    expect(hoops).toHaveLength(2);
    for (const h of hoops) {
      const a = h.getObjectByName('hoop_body')!.getWorldPosition(new THREE.Vector3());
      const r = h.getObjectByName('rim')!.getWorldPosition(new THREE.Vector3());
      expect(Math.hypot(r.x, r.z)).toBeLessThan(Math.hypot(a.x, a.z));
      expect(Math.abs(r.x)).toBeLessThan(1e-6);
    }
    expect(hoops.map((h) => Math.sign(h.position.z)).sort()).toEqual([-1, 1]);
  });

  it('the hoop model stands on both baselines facing the court, and hides the coded hoops', () => {
    const set = make();
    const slot = set.models!.find((m) => m.name === 'hoop')!;
    const before = set.group.children.length;
    slot.apply(fake());
    expect(set.group.children.length).toBe(before + 2);
    const added = set.group.children.slice(before);
    expect(added.map((o) => [o.position.z, Math.round(Math.cos(o.rotation.y))]).sort()).toEqual([[-HOOP.baseline, -1], [HOOP.baseline, 1]]);
    // The coded hoops are hidden: the turned group holds lines and two hoops, the hoops now invisible.
    const turned = set.group.children.find((o) => o.rotation.y === Math.PI / 2)!;
    expect(turned.children.filter((c) => !c.visible)).toHaveLength(2);
  });

  it('the ball model replaces the coded ball but the coded ball stays the pick target', () => {
    const set = make();
    const ball = set.pickables.find((m) => !m.userData.pickProxy && m.userData.pick?.room === 'personal')!;
    set.models!.find((m) => m.name === 'ball')!.apply(fake());
    expect(ball.visible).toBe(false);
    expect(set.pickables).toContain(ball);
  });

  it('the portal model is the cut of the right half, mirrored for the left, with a glowing cap at each corridor end, and hides the coded set', () => {
    const set = make();
    const before = set.group.children.length;
    const model = new THREE.Group();
    for (const n of ['front_body', 'front_strips', 'back_body', 'back_strips']) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardNodeMaterial());
      m.name = n;
      model.add(m);
    }
    set.models!.find((m) => m.name === 'portal')!.apply(model);
    // Four caps (one per corridor), the model and its mirror image.
    const all = set.group.children.slice(before);
    expect(all).toHaveLength(6);
    const halves = all.filter((o) => o.type === 'Group');
    expect(halves.map((o) => o.scale.x).sort()).toEqual([-1, 1]);
    // The painted plate is the picking target and stays.
    expect(set.pickables.filter((p) => p.userData.pick?.kind === 'room').length).toBeGreaterThanOrEqual(4);
  });

  it('the bowl is two halves, the left mirrored, and the coded bowl is gone', () => {
    const set = make();
    const before = set.group.children.length;
    set.models!.find((m) => m.name === 'bowl_half')!.apply(fake());
    // Two halves in, the coded bowl out (removed, so a warm-up draw cannot show it again).
    expect(set.group.children.length).toBe(before + 1);
    const added = set.group.children.slice(-2);
    expect(added.map((o) => o.scale.x).sort()).toEqual([-1, 1]);
  });

  it('the jersey slot hands the hangs to the Retirement chunk; the coded shapes stay as the hit targets', () => {
    const set = make();
    const jerseys = set.pickables.filter((p) => p.userData.pick?.kind === 'jersey');
    expect(jerseys).toHaveLength(3);
    let handed = 0;
    const model = fake();
    model.userData.createRetirement = (o: { hangs: unknown[] }): { setPose(): void; setRise(): void; setSpot(): void } => {
      handed = o.hangs.length;
      return { setPose: () => {}, setRise: () => {}, setSpot: () => {} };
    };
    set.models!.find((m) => m.name === 'jersey')!.apply(model);
    expect(handed).toBe(3);
    expect(jerseys.every((j) => !j.visible && j.userData.pickProxy === true)).toBe(true);
    // Without the chunk (a failed load) the plain coded jerseys stay on show.
    const plain = make();
    plain.models!.find((m) => m.name === 'jersey')!.apply(fake());
    expect(plain.pickables.filter((p) => p.userData.pick?.kind === 'jersey').every((j) => j.visible)).toBe(true);
  });

  it('with the jersey model in, a tap on each rafters jersey still picks that jersey', () => {
    const set = make();
    set.models!.find((m) => m.name === 'jersey')!.apply(fake());
    set.group.updateMatrixWorld(true);
    const jerseys = set.pickables.filter((p) => p.userData.pick?.kind === 'jersey');
    expect(jerseys.length).toBeGreaterThan(0);
    const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }), addEventListener: () => {}, removeEventListener: () => {}, style: {} } as unknown as HTMLCanvasElement;
    const camera = new THREE.PerspectiveCamera(60, 1280 / 800, 0.1, 200);
    camera.position.set(STAND.x, STAND.y, STAND.z);
    const picker = createPicker({ canvas, camera, bus: { emit: () => {} }, pickables: () => set.pickables });
    for (const j of jerseys) {
      camera.lookAt(j.getWorldPosition(new THREE.Vector3()));
      camera.updateMatrixWorld(true);
      expect(picker.pick(640, 400)).toEqual(j.userData.pick);
    }
  });

  it('the audience slots seat a chair mesh and four tinted figures, and a tier change only counts them', () => {
    const set = make();
    const part = (name: string): THREE.Mesh => {
      const g = new THREE.BoxGeometry(0.4, 0.4, 0.4);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 4).fill(1), 4));
      const m = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial());
      m.name = name;
      return m;
    };
    const model = (names: string[]): THREE.Group => {
      const g = new THREE.Group();
      names.forEach((n) => g.add(part(n)));
      g.userData.createAudience = createAudience;
      return g;
    };
    const before = set.group.children.length;
    set.models!.find((m) => m.name === 'courtside_chair')!.apply(model(['chair']));
    set.models!.find((m) => m.name === 'courtside_people')!.apply(model(['p0', 'p1', 'p2', 'p3'].flatMap((p) => [`${p}_skin`, `${p}_hair`, `${p}_clothes`])));
    const added = set.group.children.slice(before).filter((o) => o.type === 'Group');
    expect(added).toHaveLength(2);
    const draws = added.flatMap((g) => g.children as THREE.InstancedMesh[]);
    expect(draws.length).toBe(1 + 1 + 4); // a chair mesh, its contact shadows and one mesh per figure variant
    const blob = draws[1] as unknown as THREE.Mesh;
    draws.splice(1, 1);
    set.onTier!('low');
    const seats = audienceSeats('low');
    expect(blob.geometry.drawRange.count).toBe(seats.length * 6);
    expect(draws[0]!.count).toBe(seats.length);
    expect(draws.slice(1).reduce((n, m) => n + m.count, 0)).toBe(seats.filter((x) => x.person).length);
    set.onTier!('high');
    expect(draws[0]!.count).toBe(audienceSeats('high').length);
  });

  it('tables and benches stand outside the sidelines, clear of every walk to a tunnel', () => {
    const set = make();
    const before = set.group.children.length;
    for (const n of ['scorer_table', 'announcer_table', 'bench']) set.models!.find((m) => m.name === n)!.apply(fake());
    const added = set.group.children.slice(before);
    expect(added).toHaveLength(4);
    for (const o of added) {
      expect(Math.abs(o.position.x)).toBeGreaterThan(COURT_WIDTH / 2);
      // The stand's walk to each tunnel (a straight line from the visitor's spot) stays 1 m from the furniture's middle.
      for (const t of TUNNELS) {
        const d = Math.hypot(t.x - STAND.x, t.z - STAND.z);
        const k = Math.max(0, Math.min(1, ((o.position.x - STAND.x) * (t.x - STAND.x) + (o.position.z - STAND.z) * (t.z - STAND.z)) / (d * d)));
        const near = Math.hypot(STAND.x + (t.x - STAND.x) * k - o.position.x, STAND.z + (t.z - STAND.z) * k - o.position.z);
        expect(near).toBeGreaterThan(3);
      }
    }
  });

  it('the jumbotron model: coded jumbotron hidden, screens on the jumbotron level, frame on the house', () => {
    const set = make();
    const slot = set.models!.find((m) => m.name === 'jumbotron')!;
    const model = new THREE.Group();
    const names = ['jumbo_frame', 'light_bar', 'screen_n', 'screen_ring'];
    for (const n of names) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardNodeMaterial());
      m.name = n;
      model.add(m);
    }
    const before = set.group.children.filter((o) => o.visible).length;
    slot.apply(model);
    expect(set.group.children.filter((o) => o.visible).length).toBe(before);
    const part = (n: string): unknown => ((model.getObjectByName(n) as THREE.Mesh).material as THREE.Material).userData.revealPart;
    expect(part('screen_n')).toEqual({ kind: 'light', light: 'jumbotron' });
    expect(part('light_bar')).toEqual({ kind: 'light', light: 'jumbotron' });
    expect(part('jumbo_frame')).toEqual({ kind: 'house' });
    expect(model.position.y).toBeCloseTo(7 - 0.2, 6);
    set.setFaced!('work');
    set.setFaced!(null);
  });

  it('model materials take the house level from the reveal', () => {
    const set = make();
    const model = fake();
    set.models!.find((m) => m.name === 'hoop')!.apply(model);
    const mat = (model.children[0] as THREE.Mesh).material as THREE.Material;
    expect(mat.userData.revealPart).toEqual({ kind: 'house' });
  });
});
