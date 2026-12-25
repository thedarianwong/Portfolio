// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ANGLE_STEP, MAX_KEY_ANGLE, MIN_HOLD_MS, QUICK_POWER, chargePower, createKeyboardShot } from '../../src/input/keyboard';
import type { ShotGesture } from '../../src/types';

let control: HTMLButtonElement;
let other: HTMLButtonElement;
let clock = 0;
let frames: (() => void)[] = [];

function key(type: 'keydown' | 'keyup', k: string, init: KeyboardEventInit = {}) {
  const e = new KeyboardEvent(type, { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true, ...init });
  document.dispatchEvent(e);
  return e;
}
const tick = () => {
  const run = frames;
  frames = [];
  run.forEach((f) => f());
};

function rig() {
  const out = { aims: [] as ShotGesture[], releases: [] as ShotGesture[], cancels: 0 };
  const kb = createKeyboardShot({
    control,
    now: () => clock,
    frame: (fn) => {
      frames.push(fn);
      return () => {
        frames = frames.filter((f) => f !== fn);
      };
    },
    onAim: (g) => out.aims.push(g),
    onRelease: (g) => out.releases.push(g),
    onCancel: () => out.cancels++,
  });
  return { kb, out };
}

beforeEach(() => {
  control = document.createElement('button');
  other = document.createElement('button');
  document.body.append(control, other);
  clock = 0;
  frames = [];
});
afterEach(() => {
  control.remove();
  other.remove();
});

describe('chargePower', () => {
  it('rises over a second, falls over the next, and repeats', () => {
    expect(chargePower(0)).toBe(0);
    expect(chargePower(500)).toBeCloseTo(0.5);
    expect(chargePower(1000)).toBeCloseTo(1);
    expect(chargePower(1500)).toBeCloseTo(0.5);
    expect(chargePower(2000)).toBeCloseTo(0);
    expect(chargePower(2250)).toBeCloseTo(0.25);
  });
});

describe('createKeyboardShot (FR-1)', () => {
  it('holding Space charges, and letting go releases once with the power at that moment', () => {
    const { out } = rig();
    key('keydown', ' ');
    clock = 400;
    tick();
    key('keydown', ' ', { repeat: true });
    clock = 700;
    const up = key('keyup', ' ');
    expect(up.defaultPrevented).toBe(true);
    expect(out.releases).toEqual([{ angle: 0, power: 0.7, source: 'keyboard' }]);
    expect(out.aims.at(-1)?.power).toBeCloseTo(0.4);
    // The charge loop stopped.
    expect(frames).toHaveLength(0);
    key('keyup', ' ');
    expect(out.releases).toHaveLength(1);
  });

  it('the power ping-pongs, so a late release is lower than the peak', () => {
    const { out } = rig();
    key('keydown', ' ');
    clock = 1500;
    key('keyup', ' ');
    expect(out.releases[0]?.power).toBeCloseTo(0.5);
  });

  it('Left and Right step the angle and report it, within limits', () => {
    const { out } = rig();
    key('keydown', 'ArrowLeft');
    key('keydown', 'ArrowLeft');
    expect(out.aims.at(-1)?.angle).toBeCloseTo(-2 * ANGLE_STEP);
    for (let i = 0; i < 30; i++) key('keydown', 'ArrowRight');
    expect(out.aims.at(-1)?.angle).toBeCloseTo(MAX_KEY_ANGLE);
    key('keydown', ' ');
    clock = 300;
    key('keyup', ' ');
    expect(out.releases[0]?.angle).toBeCloseTo(MAX_KEY_ANGLE);
  });

  it('Escape cancels a charge and the later keyup does not shoot', () => {
    const { out } = rig();
    key('keydown', ' ');
    key('keydown', 'Escape');
    clock = 500;
    key('keyup', ' ');
    expect(out.cancels).toBe(1);
    expect(out.releases).toHaveLength(0);
    expect(frames).toHaveLength(0);
  });

  it('a tap shorter than the minimum hold is a cancel, not a shot', () => {
    const { out } = rig();
    key('keydown', ' ');
    clock = MIN_HOLD_MS - 1;
    key('keyup', ' ');
    expect(out.cancels).toBe(1);
    expect(out.releases).toHaveLength(0);
  });

  it('works with focus on the page and on the shoot control', () => {
    const { out } = rig();
    key('keydown', ' ');
    clock = 300;
    key('keyup', ' ');
    control.focus();
    key('keydown', ' ');
    clock = 900;
    key('keyup', ' ');
    expect(out.releases).toHaveLength(2);
  });

  it('does nothing, and does not block the key, when another control has focus', () => {
    const { out } = rig();
    other.focus();
    const down = key('keydown', ' ');
    key('keydown', 'ArrowLeft');
    clock = 500;
    key('keyup', ' ');
    expect(down.defaultPrevented).toBe(false);
    expect(out.aims).toHaveLength(0);
    expect(out.releases).toHaveLength(0);
  });

  it('moving focus away mid-charge abandons the shot', () => {
    const { out } = rig();
    control.focus();
    key('keydown', ' ');
    control.dispatchEvent(new FocusEvent('blur'));
    clock = 500;
    key('keyup', ' ');
    expect(out.cancels).toBe(1);
    expect(out.releases).toHaveLength(0);
  });

  it('a click on the shoot control (Enter, or a screen reader) takes a quick shot', () => {
    const { out } = rig();
    key('keydown', 'ArrowRight');
    control.click();
    expect(out.releases).toEqual([{ angle: ANGLE_STEP, power: QUICK_POWER, source: 'keyboard' }]);
  });

  it('a mouse or touch click on the control reports source pointer', () => {
    const { out } = rig();
    control.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(out.releases[0]?.source).toBe('pointer');
  });

  it('setEnabled(false) cancels a charge and ignores keys until enabled again', () => {
    const { kb, out } = rig();
    key('keydown', ' ');
    kb.setEnabled(false);
    expect(out.cancels).toBe(1);
    key('keydown', ' ');
    control.click();
    clock = 500;
    key('keyup', ' ');
    expect(out.releases).toHaveLength(0);
    kb.setEnabled(true);
    key('keydown', ' ');
    clock = 1000;
    key('keyup', ' ');
    expect(out.releases).toHaveLength(1);
  });

  it('ignores Ctrl, Alt and Meta chords', () => {
    const { out } = rig();
    key('keydown', ' ', { ctrlKey: true });
    key('keydown', 'ArrowLeft', { metaKey: true });
    expect(out.aims).toHaveLength(0);
  });
});
