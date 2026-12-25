// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import type { ShotGesture, ShotInputApi } from '../../src/types';
import { HINT_AFTER_MISSES, createShotControls } from '../../src/ui/shotControls';

afterEach(() => {
  document.body.innerHTML = '';
});

function rig() {
  const bus = createBus();
  const sc = createShotControls({ bus });
  sc.sync({ name: 'frontDoor' }, 'motion');
  return { bus, sc };
}
const taken = (misses: number) => ({ result: 'miss' as const, tries: misses + 1, misses, source: 'pointer' as const });

describe('shot controls (FR-1, FR-4)', () => {
  it('has a focusable shoot control, visible instructions and a power meter', () => {
    const { sc } = rig();
    expect(sc.control.tagName).toBe('BUTTON');
    expect(sc.control.getAttribute('aria-describedby')).toBe('door-help');
    expect(document.getElementById('door-help')?.textContent).toContain('Hold Space to shoot, arrows to aim');
    const meter = document.querySelector('[role="meter"]') as HTMLElement;
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('100');
    expect(meter.getAttribute('aria-label')).toBe('Shot power');
  });

  it('announces the result politely when the ball lands', () => {
    const { bus } = rig();
    const live = document.querySelector('[aria-live="polite"]') as HTMLElement;
    const say = (result: 'swish' | 'rim-in' | 'miss') => {
      bus.emit('shot:landed', { result });
      return live.textContent?.replace('\u200b', '');
    };
    expect(say('swish')).toBe('Swish');
    expect(say('rim-in')).toBe('In off the rim');
    expect(say('miss')).toBe('Missed, try again');
    // The same text twice is made new so it is read again.
    const first = (bus.emit('shot:landed', { result: 'miss' }), live.textContent);
    const second = (bus.emit('shot:landed', { result: 'miss' }), live.textContent);
    expect(first).not.toBe(second);
  });

  it('shows the hint (role=status) only at five misses or more, and clears it on a make', () => {
    const { bus } = rig();
    const hint = document.querySelector('.door-hint') as HTMLElement;
    expect(hint.getAttribute('role')).toBe('status');
    bus.emit('shot:taken', taken(HINT_AFTER_MISSES - 1));
    expect(hint.textContent).toBe('');
    bus.emit('shot:taken', taken(HINT_AFTER_MISSES));
    expect(hint.textContent).not.toBe('');
    bus.emit('shot:made', { tries: 6 });
    expect(hint.textContent).toBe('');
  });

  it('follows keyboard aim into the meter and clears it on release and cancel', () => {
    const { sc } = rig();
    const fns: { aim?: (g: ShotGesture) => void; release?: (g: ShotGesture) => void; cancel?: () => void } = {};
    const input: Pick<ShotInputApi, 'onAim' | 'onRelease' | 'onCancel'> = {
      onAim: (fn) => ((fns.aim = fn), () => undefined),
      onRelease: (fn) => ((fns.release = fn), () => undefined),
      onCancel: (fn) => ((fns.cancel = fn), () => undefined),
    };
    sc.bindInput(input);
    const meter = document.querySelector('[role="meter"]') as HTMLElement;
    fns.aim?.({ angle: 0, power: 0.42, source: 'keyboard' });
    expect(meter.getAttribute('aria-valuenow')).toBe('42');
    expect(meter.getAttribute('aria-valuetext')).toBe('42 percent');
    fns.aim?.({ angle: 0, power: 0.9, source: 'pointer' });
    expect(meter.getAttribute('aria-valuenow')).toBe('42');
    fns.release?.({ angle: 0, power: 0.4, source: 'keyboard' });
    expect(meter.getAttribute('aria-valuenow')).toBe('0');
    fns.aim?.({ angle: 0, power: 0.5, source: 'keyboard' });
    fns.cancel?.();
    expect(meter.getAttribute('aria-valuenow')).toBe('0');
  });

  it('the panel leaves the page off the front door and in simple mode, and the live region stays', () => {
    const { sc } = rig();
    expect(document.querySelector('.door-shoot')).not.toBeNull();
    sc.sync({ name: 'reveal' }, 'motion');
    expect(document.querySelector('.door-shoot')).toBeNull();
    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull();
    sc.sync({ name: 'frontDoor' }, 'simple');
    expect(document.querySelector('.door-shoot')).toBeNull();
    sc.destroy();
    expect(document.querySelector('.door-layer')).toBeNull();
  });
});
