// The sound toggle (FR-21): visible in every state and both modes, starts muted, remembered for the visit.
import { readMuted, storeMuted } from '../state/mute';

export interface Mute {
  el: HTMLButtonElement;
  muted(): boolean;
  destroy(): void;
  /** Updates aria-pressed and the visible state. */
  sync(muted: boolean): void;
  /** Puts the button into `.hall-controls`, keeping focus if it had it. */
  attach(container: Element | null): void;
}

export interface MuteDeps {
  /** Applies the choice to the audio. The choice is stored here either way. */
  onChange?: (muted: boolean) => void;
  initial?: boolean;
}

export function createMute({ onChange, initial = readMuted() }: MuteDeps = {}): Mute {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'hall-btn mute-toggle';
  el.innerHTML = '<span>Sound</span> <span class="state" aria-hidden="true"></span>';
  let muted = initial;

  const sync = (next: boolean) => {
    muted = next;
    // Pressed means sound is on, like the Motion toggle.
    el.setAttribute('aria-pressed', String(!next));
    const state = el.querySelector('.state');
    if (state !== null) state.textContent = next ? 'Off' : 'On';
  };
  el.addEventListener('click', () => {
    sync(!muted);
    storeMuted(muted);
    onChange?.(muted);
  });
  sync(initial);

  return {
    el,
    muted: () => muted,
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
