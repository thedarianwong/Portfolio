// The Retirement, scene side: who hangs where, the lift, the standing light and the painted words.
import { describe, expect, it } from 'vitest';
import { FIXTURE_EXHIBITS } from './fixtures';
import { HANG, LIFT, liftPose, lowestPoint, retireSlots, RETIRE_LEVELS, RETIRE_REST, SPOT_AT, swayOf } from '../../src/scene/retireLayout';
import { JERSEY_LIFT } from '../../src/paths/jerseyLift';
import { STANDING_LIGHT, END_FRAMES, END_FRAMES_TALL } from '../../src/scene/rig';
import { contrast, paintJersey } from '../../src/scene/retirement';
import { JERSEYS, WALK_TUNING } from '../../src/paths/tuning';
import { EXHIBITS } from '../../src/data/exhibits';

describe('who hangs where', () => {
  it('the highest number takes the middle; the others go left then right, oldest first', () => {
    const slots = retireSlots(EXHIBITS);
    expect(slots.map((s) => [s.slot, s.number])).toEqual([['middle', '26'], ['left', '16'], ['right', '18']]);
    expect(slots.find((s) => s.slot === 'middle')!.lettering).toBe('SFU');
  });

  it('a fourth school hangs further out and needs no code', () => {
    const extra = { ...EXHIBITS.find((e) => e.number === '16')!, id: 'x', year: '2014', number: '9' };
    const slots = retireSlots([...EXHIBITS, extra]);
    expect(slots).toHaveLength(4);
    const x = slots.find((s) => s.id === 'x')!;
    expect(x.slot).toBe('left'); // the oldest takes the first left place; CHMS (2016) moves out
    expect(slots.filter((s) => s.slot === 'left').map((s) => s.x).sort((a, b) => a - b)).toEqual([-5.8, -2.9]);
  });

  it('the hanging places are the paths\' JERSEYS', () => {
    expect(HANG).toEqual(JERSEYS);
  });

  it('no education exhibits, no jerseys', () => {
    expect(retireSlots(FIXTURE_EXHIBITS.filter((e) => e.room !== 'education'))).toEqual([]);
  });
});

describe('the lift', () => {
  it('the bar rises evenly from camera-dev\'s start height to 11.4 m over 0 to 0.9, then settles', () => {
    expect(LIFT.barFrom).toBe(JERSEY_LIFT.barFrom);
    expect(liftPose(0).bar).toBeCloseTo(3.8, 6);
    expect(liftPose(0.9).bar).toBeCloseTo(11.4, 6);
    expect(liftPose(1).bar).toBeCloseTo(11.4, 6);
    expect(liftPose(1).swing).toBeCloseTo(0, 9);
    // Even: the bar's height is linear in the level up to 0.9 (the bounce only starts after).
    expect(liftPose(0.45).bar).toBeCloseTo((3.8 + 11.4) / 2, 6);
  });
  it('the hem never touches the floor in any frame: its lowest point stays at least 0.7 m up, at every level', () => {
    let lowest = Infinity;
    for (let r = 0; r <= 1.00001; r += 0.0005) lowest = Math.min(lowest, lowestPoint(liftPose(r)));
    expect(lowest).toBeGreaterThanOrEqual(0.7);
    expect(lowestPoint(liftPose(0))).toBeCloseTo(0.8, 6);
  });
  it('a small sway on the way up, a 6 cm bounce and a swing of at most 4 degrees in the settle, none left at the end', () => {
    let sway = 0;
    for (let r = 0; r < 0.9; r += 0.001) sway = Math.max(sway, Math.abs(liftPose(r).swing));
    expect(sway).toBeGreaterThan(0.005);
    expect(sway).toBeLessThanOrEqual((1.2 * Math.PI) / 180 + 1e-9);
    let bounce = 0;
    let swing = 0;
    for (let r = 0.9; r <= 1; r += 0.001) {
      bounce = Math.max(bounce, Math.abs(liftPose(r).bar - 11.4));
      swing = Math.max(swing, Math.abs(liftPose(r).swing));
    }
    expect(bounce).toBeLessThanOrEqual(0.06 + 1e-9);
    expect(bounce).toBeGreaterThan(0.02);
    expect(swing).toBeLessThanOrEqual((4 * Math.PI) / 180 + 1e-9);
    expect(liftPose(0.99).swing).toBeLessThan(0.002);
  });
  it('a seek is a pure function of the level', () => {
    expect(liftPose(0.95)).toEqual(liftPose(0.95));
    expect(swayOf(0.4)).toBe(swayOf(0.4));
  });
  it('the other two sway very slightly as their light finds them, and are still at both ends', () => {
    expect(swayOf(0)).toBe(0);
    expect(Math.abs(swayOf(1))).toBeLessThan(1e-12);
    let m = 0;
    for (let l = 0; l <= 1; l += 0.01) m = Math.max(m, Math.abs(swayOf(l)));
    expect(m).toBeGreaterThan(0.001);
    expect(m).toBeLessThan((1 * Math.PI) / 180);
  });
});

describe('standing light and end frames', () => {
  const T = WALK_TUNING.education;
  it('STANDING_LIGHT.education equals the tuning, level by level', () => {
    const s = STANDING_LIGHT.education!;
    for (const l of ['house:1', 'house:2', 'house:3', 'house:4'] as const) expect(s[l]).toBe(T.light.house);
    expect(s.jumbotron).toBe(T.light.jumbotron);
    for (const l of ['sign:projects', 'sign:work', 'sign:research', 'sign:press'] as const) expect(s[l]).toBe(T.light.signs);
    // A level not listed rests at 1 (the spot at 0).
    const at = (l: Parameters<typeof Object.keys>[0] extends never ? never : keyof typeof s, rest = 1): number => (s as Record<string, number | undefined>)[l] ?? rest;
    expect([at('crowd'), at('rafters'), at('tunnel')]).toEqual([T.light.crowd, T.light.rafters, T.light.tunnel]);
    expect([at('retire:left'), at('retire:right'), at('retire:middle'), at('retire:spot', 0), at('retire:rise')]).toEqual([T.light.left, T.light.right, T.light.middle, T.light.spot, T.light.rise]);
  });
  it('END_FRAMES.education and the tall one are the tuning\'s end views', () => {
    for (const [pose, want] of [[END_FRAMES.education, T.end], [END_FRAMES_TALL.education!, T.endTall]] as const) {
      expect(pose.position).toEqual(want.position);
      expect(pose.target).toEqual(want.target);
      expect(pose.fov).toBe(want.lens);
    }
  });
  it('the court at rest has every jersey level at 1 and no spotlight', () => {
    expect(RETIRE_LEVELS.map((l) => RETIRE_REST[l])).toEqual([1, 1, 1, 0, 1]);
    expect(SPOT_AT.z).toBeGreaterThan(5); // behind the visitor
  });
});

describe('the painted words', () => {
  const stub = (): { texts: Array<{ text: string; px: number; y: number; stroked: boolean }>; g: CanvasRenderingContext2D } => {
    const texts: Array<{ text: string; px: number; y: number; stroked: boolean }> = [];
    let px = 0;
    const g = {
      set font(v: string) {
        px = Number(/(\d+)px/.exec(v)![1]);
      },
      get font() {
        return `${px}px`;
      },
      measureText: (t: string) => ({ width: t.length * px * 0.62 }),
      strokeText: (t: string) => {
        const l = [...texts].reverse().find((x: { text: string }) => x.text === t);
        if (l) l.stroked = true;
        else texts.push({ text: t, px, y: 0, stroked: true });
      },
      fillText: (t: string, _x: number, y: number) => {
        const l = texts.find((x) => x.text === t && x.y === 0);
        if (l) l.y = y;
        else texts.push({ text: t, px, y, stroked: false });
      },
    } as unknown as CanvasRenderingContext2D;
    return { texts, g };
  };
  it('short name across the chest, the number big under it', () => {
    const { texts, g } = stub();
    paintJersey(g, 0, { lettering: 'SFU', number: '26', jersey: '#A6192E', trim: '#FFFFFF' });
    const name = texts.find((t) => t.text === 'SFU')!;
    const num = texts.find((t) => t.text === '26')!;
    expect(num.y).toBeGreaterThan(name.y);
    expect(num.px).toBeGreaterThan(name.px);
  });
  it('a trim too close to the body gets an outline, a clear one does not', () => {
    expect(contrast('#17181C', '#C3C7CC')).toBeGreaterThan(3);
    expect(contrast('#F26A1B', '#0B6B3A')).toBeLessThan(3);
    const close = stub();
    paintJersey(close.g, 0, { lettering: 'CHMS', number: '16', jersey: '#F26A1B', trim: '#0B6B3A' });
    expect(close.texts.every((t) => t.stroked)).toBe(true);
    const clear = stub();
    paintJersey(clear.g, 0, { lettering: 'MD', number: '18', jersey: '#17181C', trim: '#C3C7CC' });
    expect(clear.texts.some((t) => t.stroked)).toBe(false);
  });
});
