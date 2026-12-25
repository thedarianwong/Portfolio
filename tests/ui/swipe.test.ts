// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createShotInput } from '../../src/input';
import { FULL_POWER_SPEED, MIN_DRAG_PX, angleOf, createSwipe, powerOf } from '../../src/input/swipe';
import type { ShotGesture } from '../../src/types';

let surface: HTMLElement;
let clock = 0;

function ptr(type: string, id: number, x: number, y: number, extra: PointerEventInit = {}, stampAt: number = clock) {
  const e = new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, isPrimary: true, button: 0, bubbles: true, ...extra });
  Object.defineProperty(e, 'timeStamp', { value: stampAt });
  surface.dispatchEvent(e);
}

function rig(shortSide = 400) {
  const out = { aims: [] as ShotGesture[], releases: [] as ShotGesture[], cancels: 0 };
  const swipe = createSwipe({
    surface,
    now: () => clock,
    shortSide: () => shortSide,
    onAim: (g) => out.aims.push(g),
    onRelease: (g) => out.releases.push(g),
    onCancel: () => out.cancels++,
  });
  return { swipe, out };
}

/** A flick straight up, `dist` px in `ms`, in `steps` moves. */
function flick(id: number, x: number, dist: number, ms: number, steps = 4) {
  ptr('pointerdown', id, x, 700);
  for (let i = 1; i <= steps; i++) {
    clock += ms / steps;
    ptr('pointermove', id, x, 700 - (dist * i) / steps);
  }
  ptr('pointerup', id, x, 700 - dist);
}

beforeEach(() => {
  surface = document.createElement('div');
  document.body.append(surface);
  clock = 1000;
});
afterEach(() => surface.remove());

describe('angleOf', () => {
  it('is 0 straight up, negative to the left, positive to the right, clamped to a quarter turn', () => {
    expect(angleOf(0, -100)).toBeCloseTo(0);
    expect(angleOf(-100, -100)).toBeCloseTo(-Math.PI / 4);
    expect(angleOf(100, -100)).toBeCloseTo(Math.PI / 4);
    expect(angleOf(100, 10)).toBeCloseTo(Math.PI / 2);
  });
});

describe('powerOf', () => {
  it('normalises speed by the short side and caps at 1', () => {
    const half = (FULL_POWER_SPEED * 400) / 2; // px per second
    const s = [
      { x: 0, y: 0, t: 0 },
      { x: 0, y: -half * 0.06, t: 60 },
    ];
    expect(powerOf(s, 400)).toBeCloseTo(0.5, 5);
    expect(powerOf([{ x: 0, y: 0, t: 0 }, { x: 0, y: -5000, t: 60 }], 400)).toBe(1);
    expect(powerOf([], 400)).toBe(0);
  });

  it('averages over the last 80 ms, not the last two events', () => {
    // A slow crawl, then one fast final event: the window still sees the whole last 80 ms.
    const crawl = [
      { x: 0, y: 0, t: 0 },
      { x: 0, y: -2, t: 40 },
      { x: 0, y: -4, t: 80 },
      { x: 0, y: -40, t: 90 },
    ];
    const lastTwo = (36 / 20) * 1000; // px per second if only two events counted (min span 20 ms)
    const windowed = (38 / 50) * 1000; // the samples at 40, 80 and 90 ms are inside the 80 ms window
    expect(powerOf(crawl, 400)).toBeCloseTo(Math.min(1, windowed / 400 / FULL_POWER_SPEED), 5);
    expect(powerOf(crawl, 400)).toBeLessThan(Math.min(1, lastTwo / 400 / FULL_POWER_SPEED));
  });
});

describe('createSwipe (FR-1)', () => {
  it('turns one upward flick into one release with angle and power in range', () => {
    const { out } = rig();
    flick(1, 200, 200, 100);
    expect(out.releases).toHaveLength(1);
    const g = out.releases[0] as ShotGesture;
    expect(g.source).toBe('pointer');
    expect(g.angle).toBeCloseTo(0);
    expect(g.power).toBeGreaterThan(0);
    expect(g.power).toBeLessThanOrEqual(1);
    expect(out.cancels).toBe(0);
    expect(out.aims.length).toBeGreaterThan(0);
  });

  it('reads the angle from the drag vector, left negative', () => {
    const { out } = rig();
    ptr('pointerdown', 1, 200, 700);
    clock += 50;
    ptr('pointermove', 1, 150, 600);
    clock += 30;
    ptr('pointerup', 1, 100, 500);
    expect((out.releases[0] as ShotGesture).angle).toBeCloseTo(Math.atan2(-100, 200));
  });

  it('a faster flick is more power than a slower one', () => {
    const { out } = rig();
    flick(1, 200, 200, 400, 20);
    flick(2, 200, 200, 90);
    expect((out.releases[1] as ShotGesture).power).toBeGreaterThan((out.releases[0] as ShotGesture).power);
  });

  it('a drag under 24 px, a downward drag and a tap cancel', () => {
    const { out } = rig();
    flick(1, 200, MIN_DRAG_PX - 1, 50);
    ptr('pointerdown', 2, 200, 500);
    ptr('pointermove', 2, 200, 560);
    ptr('pointerup', 2, 200, 560);
    ptr('pointerdown', 3, 200, 500);
    ptr('pointerup', 3, 200, 500);
    expect(out.releases).toHaveLength(0);
    expect(out.cancels).toBe(3);
  });

  it('pointercancel and Escape cancel, and the later pointerup does nothing', () => {
    const { out } = rig();
    ptr('pointerdown', 1, 200, 700);
    ptr('pointermove', 1, 200, 600);
    ptr('pointercancel', 1, 200, 600);
    expect(out.cancels).toBe(1);
    ptr('pointerdown', 2, 200, 700);
    ptr('pointermove', 2, 200, 600);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    ptr('pointerup', 2, 200, 500);
    expect(out.cancels).toBe(2);
    expect(out.releases).toHaveLength(0);
  });

  it('counts only the first pointer: a second touch is ignored', () => {
    const { out } = rig();
    ptr('pointerdown', 1, 200, 700);
    ptr('pointerdown', 2, 300, 700, { isPrimary: false });
    clock += 50;
    ptr('pointermove', 2, 300, 300, { isPrimary: false });
    ptr('pointerup', 2, 300, 300, { isPrimary: false });
    expect(out.releases).toHaveLength(0);
    clock += 30;
    ptr('pointermove', 1, 200, 600);
    clock += 30;
    ptr('pointerup', 1, 200, 500);
    expect(out.releases).toHaveLength(1);
  });

  it('ignores a non-primary mouse button, and sets touch-action none', () => {
    const { out } = rig();
    expect(surface.style.touchAction).toBe('none');
    ptr('pointerdown', 1, 200, 700, { button: 2, pointerType: 'mouse' });
    ptr('pointermove', 1, 200, 500);
    ptr('pointerup', 1, 200, 500);
    expect(out.releases).toHaveLength(0);
  });

  it('setEnabled(false) stops the drag in progress and every later gesture', () => {
    const { swipe, out } = rig();
    ptr('pointerdown', 1, 200, 700);
    ptr('pointermove', 1, 200, 600);
    swipe.setEnabled(false);
    expect(out.cancels).toBe(1);
    ptr('pointerup', 1, 200, 500);
    flick(2, 200, 200, 100);
    expect(out.releases).toHaveLength(0);
    swipe.setEnabled(true);
    flick(3, 200, 200, 100);
    expect(out.releases).toHaveLength(1);
  });

  it('dispose removes the listeners', () => {
    const { swipe, out } = rig();
    swipe.dispose();
    flick(1, 200, 200, 100);
    expect(out.releases).toHaveLength(0);
  });
});

describe('event timestamps and coalesced samples', () => {
  /** Six moves of 25 px every 15 ms, then release; `deliver` decides when the handlers run. */
  function run(burst: boolean): ShotGesture {
    const { out } = rig();
    clock = 1000;
    ptr('pointerdown', 1, 200, 700);
    for (let i = 1; i <= 6; i++) {
      if (!burst) clock = 1000 + i * 15;
      ptr('pointermove', 1, 200, 700 - i * 25, {}, 1000 + i * 15);
    }
    if (burst) clock = 1000 + 6 * 15 + 500; // the handlers all ran late, at the same moment
    ptr('pointerup', 1, 200, 700 - 150, {}, 1000 + 6 * 15);
    return out.releases[0] as ShotGesture;
  }

  it('a burst of late-delivered moves gives the same power as evenly delivered ones', () => {
    const even = run(false);
    surface.remove();
    surface = document.createElement('div');
    document.body.append(surface);
    const burst = run(true);
    expect(burst.power).toBeCloseTo(even.power, 6);
    expect(burst.power).toBeGreaterThan(0.08);
  });

  it('coalesced events each contribute a sample', () => {
    const { out } = rig();
    clock = 1000;
    ptr('pointerdown', 1, 200, 700);
    const mk = (y: number, t: number) => {
      const c = new PointerEvent('pointermove', { pointerId: 1, clientX: 200, clientY: y, isPrimary: true });
      Object.defineProperty(c, 'timeStamp', { value: t });
      return c;
    };
    const e = new PointerEvent('pointermove', { pointerId: 1, clientX: 200, clientY: 600, isPrimary: true, bubbles: true });
    Object.defineProperty(e, 'timeStamp', { value: 1060 });
    Object.defineProperty(e, 'getCoalescedEvents', { value: () => [mk(680, 1015), mk(650, 1030), mk(620, 1045), mk(600, 1060)] });
    surface.dispatchEvent(e);
    ptr('pointerup', 1, 200, 600, {}, 1060);
    // 100 px over the 60 ms since pointerdown: about 1667 px/s, not the 0 a single late sample would give.
    expect(out.releases).toHaveLength(1);
    expect((out.releases[0] as ShotGesture).power).toBeCloseTo(Math.min(1, 100 / 60 * 1000 / 400 / 3), 5);
  });
});

describe('release and controls', () => {
  it('a drag that stops before the finger lifts is a cancel, not a release', () => {
    const { out } = rig();
    ptr('pointerdown', 1, 200, 700);
    clock += 40;
    ptr('pointermove', 1, 200, 500);
    clock += 200;
    ptr('pointerup', 1, 200, 500);
    expect(out.releases).toHaveLength(0);
    expect(out.cancels).toBe(1);
  });

  it('a press on a control inside the surface is not a swipe: one quick shot, no cancel', () => {
    const control = document.createElement('button');
    surface.append(control);
    document.body.append(surface);
    const input = createShotInput({ surface, control });
    const releases: ShotGesture[] = [];
    let cancels = 0;
    input.onRelease((g) => releases.push(g));
    input.onCancel(() => cancels++);
    const fire = (type: string, init: PointerEventInit = {}) =>
      control.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, button: 0, bubbles: true, clientX: 50, clientY: 50, ...init }));
    fire('pointerdown');
    fire('pointerup');
    control.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(releases).toHaveLength(1);
    expect(releases[0]?.source).toBe('pointer');
    expect(cancels).toBe(0);
    input.dispose();
  });
});

describe('createShotInput', () => {
  it('fans a gesture out to every subscriber, skips a thrower, and unsubscribes', () => {
    const control = document.createElement('button');
    document.body.append(control);
    const input = createShotInput({ surface, control });
    const a: ShotGesture[] = [];
    const b: ShotGesture[] = [];
    input.onRelease(() => {
      throw new Error('boom');
    });
    input.onRelease((g) => a.push(g));
    const off = input.onRelease((g) => b.push(g));
    const quiet = console.error;
    console.error = () => undefined;
    try {
      flick(1, 200, 200, 100);
      off();
      flick(2, 200, 200, 100);
    } finally {
      console.error = quiet;
    }
    expect(a).toHaveLength(2);
    expect(b).toHaveLength(1);
    input.setEnabled(false);
    flick(3, 200, 200, 100);
    expect(a).toHaveLength(2);
    input.dispose();
    control.remove();
  });
});
