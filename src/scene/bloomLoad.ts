// The bloom node comes in its own small chunk. Only a tier that draws bloom asks for it, and the scene never waits long for it: a failed
// or stalled download means no bloom (the film pass still grades the picture), never a held first frame.
export const BLOOM_WAIT_MS = 1500;

/** Starts `importer` only when `wanted`. Resolves with the module's export, or null when not wanted, failed, or not in within `waitMs`. */
export function loadBloom<T>(wanted: boolean, importer: () => Promise<T | null>, waitMs: number = BLOOM_WAIT_MS): { started: boolean; ready: Promise<T | null>; late: Promise<T | null> } {
  if (!wanted) return { started: false, ready: Promise.resolve(null), late: Promise.resolve(null) };
  const late = importer().catch(() => null);
  const ready = new Promise<T | null>((resolve) => {
    const t = setTimeout(() => resolve(null), waitMs);
    void late.then((v) => {
      clearTimeout(t);
      resolve(v);
    });
  });
  return { started: true, ready, late };
}
