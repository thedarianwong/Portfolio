// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import type { HallState } from '../../src/types';
import { createMute } from '../../src/ui/mute';
import { createShotControls } from '../../src/ui/shotControls';
import { createSkip } from '../../src/ui/skip';
import { MUTE_KEY } from '../../src/state/mute';
import { createFixtureContent } from './fixtures';

const content = createFixtureContent();
const flush = async () => {
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0));
};

beforeEach(() => {
  sessionStorage.clear();
  document.body.innerHTML = '<a class="skip-link" href="#simple">Skip to content</a>';
  window.history.replaceState({}, '', '/');
});
afterEach(() => {
  document.body.innerHTML = '';
});

function door() {
  const bus = createBus();
  const machine = createMachine({ content, mode: 'motion', path: '/', bus });
  const stop = startRouter({ machine, content });
  return { bus, machine, stop };
}

describe('skip link (FR-5)', () => {
  it('is a link to /court, first in the tab order, visible in the same tick on the front door', () => {
    const { machine, stop } = door();
    const controls = createShotControls({ bus: createBus() });
    const skip = createSkip(machine);
    skip.sync(machine.state(), 'motion');
    expect(skip.el.tagName).toBe('A');
    expect(skip.el.getAttribute('href')).toBe('/court');
    expect(skip.el.textContent).toBe('Skip to the court');
    expect(skip.el.hidden).toBe(false);
    expect(document.body.firstElementChild).toBe(skip.el);
    expect(document.body.contains(controls.el)).toBe(true);
    stop();
  });

  it('shows during the reveal, and hides on the court and in simple mode', () => {
    const { machine, stop } = door();
    const skip = createSkip(machine);
    const states: HallState[] = [{ name: 'frontDoor' }, { name: 'reveal' }];
    for (const s of states) {
      skip.sync(s, 'motion');
      expect(skip.el.hidden, s.name).toBe(false);
    }
    skip.sync({ name: 'court' }, 'motion');
    expect(skip.el.hidden).toBe(true);
    skip.sync({ name: 'frontDoor' }, 'simple');
    expect(skip.el.hidden).toBe(true);
    stop();
  });

  it('a click, which Enter and a tap also make, sends SKIP and lands on the court without a reload', async () => {
    const { machine, stop } = door();
    const skip = createSkip(machine);
    skip.sync(machine.state(), 'motion');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    skip.el.dispatchEvent(click);
    await flush();
    expect(click.defaultPrevented).toBe(true);
    expect(machine.state().name).toBe('court');
    expect(window.location.pathname).toBe('/court');
    stop();
  });

  it('leaves a modified click to the browser', () => {
    const { machine, stop } = door();
    const skip = createSkip(machine);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ctrlKey: true });
    skip.el.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(machine.state().name).toBe('frontDoor');
    stop();
  });
});

describe('mute toggle (FR-21)', () => {
  it('starts muted: aria-pressed false, state Off', () => {
    const mute = createMute();
    expect(mute.muted()).toBe(true);
    expect(mute.el.getAttribute('aria-pressed')).toBe('false');
    expect(mute.el.textContent).toContain('Sound');
    expect(mute.el.querySelector('.state')?.textContent).toBe('Off');
  });

  it('toggles, stores the choice for the visit and calls onChange', () => {
    const onChange = vi.fn();
    const mute = createMute({ onChange });
    mute.el.click();
    expect(mute.el.getAttribute('aria-pressed')).toBe('true');
    expect(sessionStorage.getItem(MUTE_KEY)).toBe('0');
    expect(onChange).toHaveBeenLastCalledWith(false);
    mute.el.click();
    expect(sessionStorage.getItem(MUTE_KEY)).toBe('1');
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it('reads the stored choice on reload', () => {
    sessionStorage.setItem(MUTE_KEY, '0');
    expect(createMute().muted()).toBe(false);
  });

  it('attach keeps focus and does not move twice', () => {
    const bar = document.createElement('div');
    const other = document.createElement('div');
    document.body.append(bar, other);
    const mute = createMute();
    mute.attach(bar);
    mute.el.focus();
    mute.attach(other);
    expect(mute.el.parentElement).toBe(other);
    expect(document.activeElement).toBe(mute.el);
    mute.attach(null);
    expect(mute.el.parentElement).toBe(other);
  });
});
