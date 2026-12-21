// Placeholder front door (until M3): "Skip to the court", bottom right, visible from the first frame.
import type { HallMachine, HallState, Mode } from '../types';

export interface Skip {
  sync(state: HallState, mode: Mode): void;
}

export function createSkip(machine: HallMachine): Skip {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'skip-court';
  button.textContent = 'Skip to the court';
  button.hidden = true;
  button.addEventListener('click', () => machine.send({ type: 'SKIP' }));
  document.body.append(button);

  return {
    sync(state, mode) {
      button.hidden = !(mode === 'motion' && (state.name === 'frontDoor' || state.name === 'reveal'));
    },
  };
}
