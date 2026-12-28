import { describe, expect, it } from 'vitest';
import { createGovernor, dprCapFor } from '../../src/scene/quality';

describe('pixel ratio on touch screens', () => {
  it('starts at 2.5 whatever the tier, and mice keep the tier cap', () => {
    for (const t of ['low', 'medium', 'high'] as const) expect(dprCapFor(t, true)).toBe(2.5);
    expect(dprCapFor('low', false)).toBe(1.5);
    expect(dprCapFor('high', false)).toBe(2);
  });
  it('steps 2.5, 2, 1.5 and stops there', () => {
    expect([0, 1, 2, 5].map((i) => dprCapFor('low', true, i))).toEqual([2.5, 2, 1.5, 1.5]);
  });
});

describe('the governor', () => {
  const run = (g: ReturnType<typeof createGovernor>, ms: number, n: number, calm = true) => {
    let last: number | null = null;
    for (let i = 0; i < n; i++) last = g.feed(ms, calm) ?? last;
    return last;
  };
  it('stays put while frames are fast', () => {
    const g = createGovernor();
    expect(run(g, 16.7, 500)).toBeNull();
    expect(g.step).toBe(0);
  });
  it('steps down after a window of slow calm frames, then again, never past the last step, never up', () => {
    const g = createGovernor();
    expect(run(g, 40, 90)).toBe(1);
    expect(run(g, 40, 90)).toBe(2);
    expect(run(g, 40, 900)).toBeNull();
    run(g, 8, 900);
    expect(g.step).toBe(2);
  });
  it('never steps during motion, and a motion frame restarts the window', () => {
    const g = createGovernor();
    expect(run(g, 40, 500, false)).toBeNull();
    run(g, 40, 80);
    g.feed(40, false);
    expect(run(g, 40, 80)).toBeNull();
    expect(g.step).toBe(0);
  });
  it('ignores a hitch of 200 ms or more', () => {
    const g = createGovernor();
    run(g, 40, 80);
    g.feed(500, true);
    expect(run(g, 40, 80)).toBeNull();
  });
});
