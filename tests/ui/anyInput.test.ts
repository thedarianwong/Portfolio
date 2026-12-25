// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { onAnyInput } from '../../src/input/anyInput';

const fire = (type: string, init: KeyboardEventInit = {}) =>
  window.dispatchEvent(type.startsWith('key') ? new KeyboardEvent(type, init) : new Event(type, { bubbles: true }));

describe('onAnyInput', () => {
  it('fires once for the next press, wheel or touch, then disarms', () => {
    for (const type of ['pointerdown', 'wheel', 'touchstart']) {
      const fn = vi.fn();
      onAnyInput(fn);
      fire(type);
      fire(type);
      expect(fn, type).toHaveBeenCalledTimes(1);
    }
    const fn = vi.fn();
    onAnyInput(fn);
    fire('keydown', { key: 'a' });
    fire('keydown', { key: 'b' });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("ignores the shot's own release: pointerup, keyup and click never skip", () => {
    const fn = vi.fn();
    const off = onAnyInput(fn);
    fire('pointerup');
    fire('keyup', { key: ' ' });
    fire('touchend');
    fire('click');
    expect(fn).not.toHaveBeenCalled();
    off();
  });

  it('ignores modifier-only keys and held-key repeats', () => {
    const fn = vi.fn();
    const off = onAnyInput(fn);
    for (const key of ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock']) fire('keydown', { key });
    fire('keydown', { key: ' ', repeat: true });
    expect(fn).not.toHaveBeenCalled();
    fire('keydown', { key: 'Escape' });
    expect(fn).toHaveBeenCalledTimes(1);
    off();
  });

  it('the returned function disarms it', () => {
    const fn = vi.fn();
    onAnyInput(fn)();
    fire('pointerdown');
    expect(fn).not.toHaveBeenCalled();
  });

  it('is armed only from creation: an earlier input does not count', () => {
    fire('pointerdown');
    const fn = vi.fn();
    onAnyInput(fn);
    expect(fn).not.toHaveBeenCalled();
    fire('pointerdown');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
