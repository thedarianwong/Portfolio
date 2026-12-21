import { describe, expect, it, vi } from 'vitest';
import { createBus } from '../../src/state/events';

describe('event bus (FR-25)', () => {
  it('delivers payloads, and unsubscribe stops delivery', () => {
    const bus = createBus();
    const fn = vi.fn();
    const off = bus.on('exhibit:opened', fn);
    bus.emit('exhibit:opened', { id: 'munch' });
    off();
    bus.emit('exhibit:opened', { id: 'bci' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ id: 'munch' });
  });

  it('keeps emitting when a listener throws', () => {
    const bus = createBus();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const after = vi.fn();
    bus.on('mode:changed', () => {
      throw new Error('boom');
    });
    bus.on('mode:changed', after);
    bus.emit('mode:changed', { mode: 'simple' });
    expect(after).toHaveBeenCalledWith({ mode: 'simple' });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('lets a listener unsubscribe itself during emit', () => {
    const bus = createBus();
    const second = vi.fn();
    const off = bus.on('shot:made', () => off());
    bus.on('shot:made', second);
    bus.emit('shot:made', { tries: 1 });
    expect(second).toHaveBeenCalledTimes(1);
  });
});
