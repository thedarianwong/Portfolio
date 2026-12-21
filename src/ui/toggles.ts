// The motion toggle (FR-16): on every screen, in both modes, with aria-pressed.
import type { Mode } from '../types';

export interface Toggle {
  el: HTMLButtonElement;
  destroy(): void;
  /** Updates aria-pressed and the visible state. */
  sync(mode: Mode): void;
  /** Puts the button into `.hall-controls`, keeping focus if it had it. */
  attach(container: Element | null): void;
}

export function createToggle(onChange: (next: Mode) => void, initial: Mode): Toggle {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'hall-btn mode-toggle';
  el.innerHTML = '<span>Motion</span> <span class="state" aria-hidden="true"></span>';
  let mode = initial;

  const sync = (next: Mode) => {
    mode = next;
    el.setAttribute('aria-pressed', String(next === 'motion'));
    const state = el.querySelector('.state');
    if (state !== null) state.textContent = next === 'motion' ? 'On' : 'Off';
  };
  el.addEventListener('click', () => onChange(mode === 'motion' ? 'simple' : 'motion'));
  sync(initial);

  return {
    el,
    sync,
    destroy: () => el.remove(),
    attach(container) {
      if (container === null || el.parentElement === container) return;
      const hadFocus = document.activeElement === el;
      container.append(el);
      if (hadFocus) el.focus();
    },
  };
}
