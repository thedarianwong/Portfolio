// The skip link (ADR-002, FR-5): "Skip to the court", top left, visible from the first frame and during
// the reveal, first in the tab order. During a walk-in (M4, M5) the same link names the room: "Skip to Hall of Fame", "Skip to Locker Room" and so on, with the name the page's own jumbotron sign carries (no name is typed here). It is a real link to /court, so it
// also works as a plain page if the script has not run.
import type { HallMachine, HallState, Mode } from '../types';

export interface Skip {
  el: HTMLAnchorElement;
  destroy(): void;
  sync(state: HallState, mode: Mode): void;
}

/** The room's name as the page spells it: the sign in the bar. */
function nameOf(room: string): string {
  return document.querySelector(`nav.jumbotron > a[data-room="${room}"] .sign`)?.textContent?.trim() || 'the room';
}
/** Where the link would go without the script: the room itself. */
const ROOM_PATH: Partial<Record<string, string>> = { projects: '/projects', work: '/work', research: '/research', education: '/education', press: '/press', personal: '/personal' };

export function createSkip(machine: HallMachine): Skip {
  const link = document.createElement('a');
  link.className = 'skip-court';
  link.href = '/court';
  // Visible "Skip ›" (the arrow is CSS); the accessible name stays the full "Skip to the court".
  link.innerHTML = 'Skip<span class="sr-only"> to the court</span>';
  const tail = link.querySelector('.sr-only') as HTMLElement;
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
      const walking = state.name === 'walkIn';
      link.hidden = !(mode === 'motion' && (state.name === 'frontDoor' || state.name === 'reveal' || walking));
      const text = walking ? ` to ${nameOf(state.room)}` : ' to the court';
      if (tail.textContent !== text) tail.textContent = text;
      link.href = walking ? (ROOM_PATH[state.room] ?? '/court') : '/court';
    },
  };
}
