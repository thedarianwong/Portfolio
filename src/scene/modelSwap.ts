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
  /** How many loads have neither arrived nor failed yet. */
  pending(): number;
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
  let inFlight = 0;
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
      for (const slot of opts.slots) {
        inFlight++;
        opts
          .load(slot.name)
          .then((m) => {
            inFlight--;
            if (disposed) return;
            loaded.set(slot.name, m);
            check();
          })
          .catch(() => {
            // failed: the coded shape stays
            inFlight--;
          });
      }
    },
    check,
    waiting: () => loaded.size,
    pending: () => inFlight,
    swapped: () => done,
    dispose() {
      disposed = true;
      loaded.clear();
    },
  };
}

/** A load that has not settled this long after the first request stops holding the others back from their one dip. */
export const SETTLE_MS = 6000;

/**
 * Whether the court's one dip of the lights should start now: models are waiting, none has been dipped for yet, and every load has
 * either arrived or failed, or the slow ones have had SETTLE_MS (a failed or never-ending load must not hold the rest back forever).
 * Models that land after the dip wait for the next covered moment instead of starting another dip.
 */
export function dipDue(s: { dipped: boolean; done: boolean; waiting: number; pending: number; sinceStartMs: number }): boolean {
  return !s.dipped && !s.done && s.waiting > 0 && (s.pending === 0 || s.sinceStartMs > SETTLE_MS);
}

/** The one dip's bookkeeping: `begin` when it starts, `abort` when a turn cancels it (it is still owed), so it runs once in all. */
export function createDipPlan(): {
  due(s: { done: boolean; waiting: number; pending: number; sinceStartMs: number }): boolean;
  begin(): void;
  abort(): void;
} {
  let dipped = false;
  return {
    due: (s) => dipDue({ ...s, dipped }),
    begin: () => {
      dipped = true;
    },
    abort: () => {
      dipped = false;
    },
  };
}
