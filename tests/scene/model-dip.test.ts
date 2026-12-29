// The court's late models go in during ONE dip of the lights: not one per model. A failed or never-ending load must not hold the
// others back forever, and a model after the dip waits for a covered moment instead of starting another.
import { describe, expect, it } from 'vitest';
import { createDipPlan, createSwapper, dipDue, SETTLE_MS } from '../../src/scene/modelSwap';

interface Deferred { resolve(): void; reject(): void }

function rig(names: string[]) {
  const gates = new Map<string, Deferred>();
  const slots = names.map((name) => ({ name, apply: () => {} }));
  const swapper = createSwapper({
    slots,
    load: (name) => new Promise<string>((res, rej) => gates.set(name, { resolve: () => res(name), reject: () => rej(new Error('x')) })),
    covered: () => false, // the visitor is looking: nothing swaps until a dip
  });
  swapper.start();
  return { swapper, gates };
}
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** The hall's idle branch, one call per second of a 40 s visit: counts the dips it would start. */
async function dipsOver(names: string[], schedule: Record<string, { at: number; fail?: boolean }>): Promise<number> {
  const { swapper, gates } = rig(names);
  let dipped = false;
  let dips = 0;
  for (let sec = 0; sec <= 40; sec++) {
    for (const [name, p] of Object.entries(schedule)) {
      if (p.at === sec) {
        if (p.fail) gates.get(name)?.reject();
        else gates.get(name)?.resolve();
      }
    }
    await flush();
    const due = dipDue({ dipped, done: false, waiting: swapper.waiting(), pending: swapper.pending(), sinceStartMs: sec * 1000 });
    if (due) {
      dipped = true;
      dips++;
    }
  }
  return dips;
}

describe('one dip for the late models', () => {
  const names = Array.from({ length: 11 }, (_, i) => `m${i}`);

  it('eleven models landing a second apart start one dip, after the last', async () => {
    const schedule = Object.fromEntries(names.map((n, i) => [n, { at: i + 1 }]));
    expect(await dipsOver(names, schedule)).toBe(1);
  });

  it('one failure among them does not stop the dip or repeat it', async () => {
    const schedule = Object.fromEntries(names.map((n, i) => [n, { at: i + 1, fail: i === 4 }]));
    expect(await dipsOver(names, schedule)).toBe(1);
  });

  it('a load that never settles holds the others back only for the settle limit', async () => {
    const schedule = Object.fromEntries(names.slice(0, 10).map((n, i) => [n, { at: i + 1 }])); // m10 never answers
    const { swapper, gates } = rig(names);
    for (const n of Object.keys(schedule)) gates.get(n)?.resolve();
    await flush();
    expect(swapper.waiting()).toBe(10);
    expect(swapper.pending()).toBe(1);
    const at = (ms: number) => dipDue({ dipped: false, done: false, waiting: swapper.waiting(), pending: swapper.pending(), sinceStartMs: ms });
    expect(at(SETTLE_MS - 1)).toBe(false);
    expect(at(SETTLE_MS + 1)).toBe(true);
    expect(await dipsOver(names, schedule)).toBe(1);
  });

  it('a model after the dip starts no second one', () => {
    expect(dipDue({ dipped: true, done: false, waiting: 1, pending: 0, sinceStartMs: 20000 })).toBe(false);
  });

  it('nothing waiting, nothing to dip for', () => {
    expect(dipDue({ dipped: false, done: false, waiting: 0, pending: 0, sinceStartMs: 20000 })).toBe(false);
  });

  it('pending counts loads in flight, and drops on both success and failure', async () => {
    const { swapper, gates } = rig(['a', 'b', 'c']);
    expect(swapper.pending()).toBe(3);
    gates.get('a')?.resolve();
    gates.get('b')?.reject();
    await flush();
    expect(swapper.pending()).toBe(1);
  });
});

describe('a turn during the dip', () => {
  const state = { done: false, waiting: 3, pending: 0, sinceStartMs: 1000 };

  it('cancels it without losing it: the dip is due again once the visitor is still, and runs once in all', () => {
    const plan = createDipPlan();
    let dips = 0;
    // Still: the dip starts. A turn aborts it. Still again: it starts once more and completes. Nothing after.
    if (plan.due(state)) { plan.begin(); dips++; }
    plan.abort();
    expect(plan.due(state)).toBe(true);
    plan.begin();
    dips++;
    expect(plan.due(state)).toBe(false);
    expect(plan.due({ ...state, waiting: 1 })).toBe(false);
    expect(dips).toBe(2); // one aborted, one completed
  });

  it('a dip that completed is not owed again', () => {
    const plan = createDipPlan();
    plan.begin();
    expect(plan.due(state)).toBe(false);
  });
});
