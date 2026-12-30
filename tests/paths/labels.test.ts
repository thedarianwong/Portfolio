// Labels, durations, deterministic seeks and the jumbotron flicker limits.
import { describe, expect, it } from 'vitest';
import { buildFrontdoor, FRONTDOOR_BEATS } from '../../src/paths/frontdoor';
import { buildReveal } from '../../src/paths/reveal';
import { labelsOf } from '../../src/paths/track';
import { ALL_LIGHTS, rig } from './support';

const FRONTDOOR = ['make', 'through-net', 'hold', 'crossfade', 'drop', 'end'];
const REVEAL = ['dark', 'house', 'jumbotron', 'rafters', 'sign-projects', 'sign-work', 'sign-research', 'sign-press', 'end'];

describe.each([false, true])('labels (reducedMotion=%s)', (reducedMotion) => {
  it('are exactly the listed order, with end last, at strictly increasing times', async () => {
    const { paths } = await rig({ reducedMotion });
    expect(paths.labels('frontdoor')).toEqual(FRONTDOOR);
    expect(paths.labels('reveal')).toEqual(REVEAL);
    for (const tl of [buildFrontdoor(reducedMotion).tl, buildReveal(reducedMotion).tl]) {
      const times = labelsOf(tl).map((l) => tl.labels[l] as number);
      for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1] as number);
      expect(tl.duration()).toBeCloseTo(tl.labels.end as number, 9);
    }
  });

  it('durations: reveal 2.6 to 3.4 s, follow-through without the hold <= 1.6 s, intro about 4.6 s', () => {
    const fd = buildFrontdoor(reducedMotion).tl.duration();
    const rv = buildReveal(reducedMotion).tl.duration();
    expect(rv).toBeGreaterThanOrEqual(2.6);
    expect(rv).toBeLessThanOrEqual(3.4);
    expect(fd).toBeLessThanOrEqual(1.6);
    expect(fd + rv).toBeCloseTo(4.58, 2);
  });

  it('all six rooms have their walk-in', async () => {
    const { paths } = await rig({ reducedMotion });
    expect(paths.labels('projects')).toEqual(['turn', 'pull', 'tunnel', 'hold', 'hit', 'glide', 'crown', 'end']);
    expect(paths.labels('work')).toEqual(['turn', 'pull', 'tunnel', 'hold', 'buzz', 'door', 'locker', 'end']);
    expect(paths.labels('research')).toEqual(['turn', 'pull', 'tunnel', 'hold', 'drive', 'layup', 'score', 'freeze', 'reveal', 'end']);
    expect(paths.labels('education')).toEqual(['dim', 'sixteen', 'eighteen', 'rise', 'retired', 'end']);
    expect(paths.labels('press')).toEqual(['turn', 'pull', 'tunnel', 'hold', 'stairs', 'flash', 'sit', 'question', 'end']);
    expect(paths.labels('personal')).toEqual(['alone', 'dribble', 'stepback', 'release', 'flight', 'swish', 'end']);
  });

  it('seek is deterministic: the same label twice gives identical poses and lights, in any order', async () => {
    const r = await rig({ reducedMotion });
    const shots = new Map<string, string>();
    const order = [...FRONTDOOR.map((l) => ['frontdoor', l]), ...REVEAL.map((l) => ['reveal', l])] as Array<['frontdoor' | 'reveal', string]>;
    const snap = (id: 'frontdoor' | 'reveal', label: string) => {
      r.paths.seek(id, label);
      return JSON.stringify({ pose: r.scene.last(), lights: ALL_LIGHTS.map((l) => r.scene.levels[l]), opacity: r.layer.style.opacity, door: r.door.calls.at(-1) });
    };
    for (const [id, l] of order) shots.set(`${id}:${l}`, snap(id, l));
    for (const [id, l] of [...order].reverse()) expect(snap(id, l)).toBe(shots.get(`${id}:${l}`));
    for (let i = 0; i < 20; i++) {
      const [id, l] = order[(i * 7) % order.length] as ['frontdoor' | 'reveal', string];
      expect(snap(id, l)).toBe(shots.get(`${id}:${l}`));
    }
  });

  it('seek rejects an unknown label', async () => {
    const { paths } = await rig({ reducedMotion });
    expect(() => paths.seek('reveal', 'nope')).toThrow(/no label/);
  });
});

describe('beat values', () => {
  it('frontdoor: the door covers the court until crossfade, gone by drop + 0.12 s; lights stay dark', async () => {
    const r = await rig();
    r.paths.seek('frontdoor', 'make');
    expect(r.door.calls.at(-1)).toBe(0);
    expect(r.layer.style.opacity).toBe('1');
    r.paths.seek('frontdoor', 'hold');
    expect(r.door.calls.at(-1)).toBe(1);
    expect(r.layer.style.opacity).toBe('1');
    r.paths.seek('frontdoor', 'end');
    expect(r.layer.style.opacity).toBe('0');
    expect(r.scene.last().position.y).toBeCloseTo(1.6, 9);
    for (const l of ALL_LIGHTS) expect(r.scene.levels[l]).toBe(l.startsWith('house') ? 0.1 : 0);
  });

  it('reveal: dark keeps only the work light; each beat turns its light on; end is all lit', async () => {
    const r = await rig();
    const tl = buildReveal(false).tl;
    r.paths.seek('reveal', 'dark');
    for (const l of ALL_LIGHTS) expect(r.scene.levels[l]).toBe(l.startsWith('house') ? 0.1 : 0);
    r.paths.seek('reveal', 'sign-projects');
    for (const l of ['house:1', 'house:2', 'house:3', 'house:4', 'rafters'] as const) expect(r.scene.levels[l]).toBeGreaterThan(0.9);
    expect(r.scene.levels['sign:projects']).toBe(0);
    r.paths.seek('reveal', 'end');
    for (const l of ALL_LIGHTS) expect(r.scene.levels[l]).toBe(1);
    expect(tl.labels['sign-press']).toBeLessThan(tl.labels.end as number);
  });
});

/** Jumbotron level sampled every 1 ms over the reveal. */
function jumbotronSamples(reducedMotion: boolean): Array<[number, number]> {
  const { tl, state } = buildReveal(reducedMotion);
  const out: Array<[number, number]> = [];
  for (let ms = 0; ms <= 3000; ms++) {
    tl.time(ms / 1000);
    out.push([ms / 1000, state.jumbotron]);
  }
  return out;
}

/** Turning points with a swing of at least `min`: alternating rises and falls. */
function swings(samples: Array<[number, number]>, min = 0.05): Array<{ t: number; dir: 1 | -1 }> {
  const out: Array<{ t: number; dir: 1 | -1 }> = [];
  let lo = samples[0]![1];
  let hi = lo;
  let dir: 0 | 1 | -1 = 0;
  for (const [t, v] of samples) {
    if (dir !== 1 && v > lo + min) {
      out.push({ t, dir: 1 });
      dir = 1;
      hi = v;
    } else if (dir !== -1 && v < hi - min) {
      out.push({ t, dir: -1 });
      dir = -1;
      lo = v;
    }
    hi = Math.max(hi, v);
    lo = Math.min(lo, v);
    if (dir === 1) lo = v;
    if (dir === -1) hi = v;
  }
  return out;
}

describe('jumbotron flicker', () => {
  it('three steps over at least 1 s, at most 3 flashes in any 1 s', () => {
    const s = jumbotronSamples(false);
    const sw = swings(s);
    const rises = sw.filter((x) => x.dir === 1);
    expect(rises).toHaveLength(3);
    for (const a of sw) {
      const inWindow = sw.filter((b) => b.t >= a.t && b.t < a.t + 1);
      // A flash is a rise and a fall; never more than 3 of either in a second.
      expect(inWindow.filter((x) => x.dir === 1).length).toBeLessThanOrEqual(3);
      expect(inWindow.filter((x) => x.dir === -1).length).toBeLessThanOrEqual(3);
    }
    const first = s.find(([, v]) => v > 0.01)![0];
    const lit = s.find(([, v]) => v >= 0.999)![0];
    expect(lit - first).toBeGreaterThanOrEqual(1);
  });

  it('reduced motion: a single fade, never dimming', () => {
    const s = jumbotronSamples(true);
    for (let i = 1; i < s.length; i++) expect(s[i]![1]).toBeGreaterThanOrEqual(s[i - 1]![1] - 1e-12);
    expect(s.at(-1)![1]).toBe(1);
    expect(swings(s).filter((x) => x.dir === 1)).toHaveLength(1);
  });

  it('reduced motion keeps the camera still through both paths', async () => {
    const r = await rig({ reducedMotion: true });
    const poses = [...r.paths.labels('frontdoor').map((l) => ['frontdoor', l]), ...r.paths.labels('reveal').map((l) => ['reveal', l])] as Array<['frontdoor' | 'reveal', string]>;
    for (const [id, l] of poses) {
      r.paths.seek(id, l);
      expect(r.scene.last()).toEqual(r.paths.endPose('reveal'));
    }
    r.paths.seek('frontdoor', 'end');
    expect(r.door.calls.every((p) => p === 0)).toBe(true);
    expect(FRONTDOOR_BEATS.end).toBe(1.58);
  });
});
