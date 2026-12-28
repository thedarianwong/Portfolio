// M5-C dressing: a Blender model replaces its coded shape only while the court is covered (behind the front door, in a
// walk-in's black, before the first frame of a deep link), never in view. A model that is late or fails leaves the coded shape
// for the visit. Nothing waits for a model. Pure logic, no three import: the hall supplies `covered`, the arena the slots.
export interface ModelSlot<M = unknown> {
  /** File stem in public/assets/court/. */
  name: string;
  /** Puts the loaded model in the scene and hides the coded shape. Synchronous, so no frame sees half of it. */
  apply(model: M): void;
}

export interface Swapper {
  /** Starts every load once (the loader chunk is fetched here, not before). */
  start(): void;
  /** Swaps whatever has arrived, if the court is covered right now. Cheap: call it often. */
  check(): void;
  /** How many loaded models still wait for a covered moment. */
  waiting(): number;
  /** Names swapped in so far. */
  swapped(): readonly string[];
  dispose(): void;
}

export function createSwapper<M>(opts: {
  slots: readonly ModelSlot<M>[];
  load: (name: string) => Promise<M>;
  covered: () => boolean;
  /** Called after a check that swapped at least one model (the hall compiles the new materials then). */
  onSwapped?: (names: readonly string[]) => void;
}): Swapper {
  const loaded = new Map<string, M>();
  const done: string[] = [];
  let started = false;
  let disposed = false;
  const check = (): void => {
    if (disposed || loaded.size === 0 || !opts.covered()) return;
    const now: string[] = [];
    for (const slot of opts.slots) {
      const model = loaded.get(slot.name);
      if (model === undefined) continue;
      loaded.delete(slot.name);
      try {
        slot.apply(model);
        now.push(slot.name);
      } catch {
        // a model that cannot be applied leaves its coded shape
      }
    }
    done.push(...now);
    if (now.length) opts.onSwapped?.(now);
  };
  return {
    start() {
      if (started || disposed) return;
      started = true;
      for (const slot of opts.slots)
        opts
          .load(slot.name)
          .then((m) => {
            if (disposed) return;
            loaded.set(slot.name, m);
            check();
          })
          .catch(() => {
            // failed: the coded shape stays
          });
    },
    check,
    waiting: () => loaded.size,
    swapped: () => done,
    dispose() {
      disposed = true;
      loaded.clear();
    },
  };
}
