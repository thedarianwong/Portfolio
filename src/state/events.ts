// The event bus (FR-25). A listener that throws is logged and never stops the others.
import type { EventBus, HallEventName, HallEvents } from '../types';

export function createBus(): EventBus {
  const listeners = new Map<HallEventName, Set<(payload: never) => void>>();

  return {
    on(name, fn) {
      let set = listeners.get(name);
      if (set === undefined) {
        set = new Set();
        listeners.set(name, set);
      }
      set.add(fn as (payload: never) => void);
      return () => {
        set.delete(fn as (payload: never) => void);
      };
    },
    emit<K extends HallEventName>(name: K, payload: HallEvents[K]) {
      const set = listeners.get(name);
      if (set === undefined) return;
      // Copy first: a listener may unsubscribe itself while the event is running.
      for (const fn of [...set]) {
        try {
          (fn as (p: HallEvents[K]) => void)(payload);
        } catch (error) {
          console.error(`[hall] listener for "${name}" threw`, error);
        }
      }
    },
  };
}
