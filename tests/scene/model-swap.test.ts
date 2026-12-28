import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { buildArena } from '../../src/scene/arena';
import { HOOP } from '../../src/scene/courtLayout';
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
