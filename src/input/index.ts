// createShotInput: one ShotInputApi over the swipe and the keyboard path (contract in src/types/shot.ts).
// Input only reports gestures. It never decides a result.
import type { ShotGesture, ShotInputApi } from '../types';
import { createKeyboardShot } from './keyboard';
import { createSwipe } from './swipe';

export { onAnyInput } from './anyInput';
export { classifySwipe, createCourtSwipe, type CourtDirection } from './courtSwipe';

export interface ShotInputDeps {
  /** The front-door canvas (or a layer over it) that takes the drag. */
  surface: HTMLElement;
  /** The focusable shoot control; Space and arrows work while it, or the page, has focus. */
  control: HTMLElement;
}

export function createShotInput({ surface, control }: ShotInputDeps): ShotInputApi {
  const aim = new Set<(g: ShotGesture) => void>();
  const release = new Set<(g: ShotGesture) => void>();
  const cancel = new Set<() => void>();
  let enabled = true;

  // A listener that throws must not stop the others, or the gesture.
  const each = <T extends unknown[]>(set: Set<(...a: T) => void>, ...args: T) => {
    for (const fn of [...set]) {
      try {
        fn(...args);
      } catch (error) {
        console.error('[hall] shot input listener threw', error);
      }
    }
  };

  const handlers = {
    onAim: (g: ShotGesture) => {
      if (enabled) each(aim, g);
    },
    onRelease: (g: ShotGesture) => {
      if (enabled) each(release, g);
    },
    onCancel: () => each(cancel),
  };
  const swipe = createSwipe({ surface, ...handlers });
  const keys = createKeyboardShot({ control, ...handlers });

  const subscribe = <T>(set: Set<T>, fn: T) => {
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  };

  return {
    onAim: (fn) => subscribe(aim, fn),
    onRelease: (fn) => subscribe(release, fn),
    onCancel: (fn) => subscribe(cancel, fn),
    setEnabled(next) {
      swipe.setEnabled(next);
      keys.setEnabled(next);
      enabled = next;
    },
    dispose() {
      swipe.dispose();
      keys.dispose();
      aim.clear();
      release.clear();
      cancel.clear();
    },
  };
}
