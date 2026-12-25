// The front-door skip link (ADR-002, FR-5): "Skip to the court", top left, visible from the
// first frame and during the reveal, first in the tab order. It is a real link to /court, so it
// also works as a plain page if the script has not run.
import type { HallMachine, HallState, Mode } from '../types';

export interface Skip {
  el: HTMLAnchorElement;
  destroy(): void;
  sync(state: HallState, mode: Mode): void;
}

export function createSkip(machine: HallMachine): Skip {
  const link = document.createElement('a');
  link.className = 'skip-court';
  link.href = '/court';
  // Visible "Skip ›" (the arrow is CSS); the accessible name stays the full "Skip to the court".
  link.innerHTML = 'Skip<span class="sr-only"> to the court</span>';
  link.hidden = true;
  link.addEventListener('click', (event) => {
    // The machine moves to the court and the router writes the URL; no reload.
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    machine.send({ type: 'SKIP' });
  });
  // First in the tab order: before the bar and the shoot control.
  document.body.prepend(link);

  return {
    el: link,
    destroy: () => link.remove(),
    sync(state, mode) {
      link.hidden = !(mode === 'motion' && (state.name === 'frontDoor' || state.name === 'reveal'));
    },
  };
}
