// Motion or simple mode (FR-16, FR-17). The choice lives in sessionStorage: kept for the tab, gone on close.
import type { Mode } from '../types';

export const MODE_KEY = 'hall:mode';

function asMode(value: string | null | undefined): Mode | null {
  return value === 'simple' || value === 'motion' ? value : null;
}

/** Order: ?mode=simple|motion, then the stored choice, then prefers-reduced-motion, then motion. */
export function initialMode(input: { search: string; reducedMotion: boolean; stored: string | null }): Mode {
  const fromUrl = asMode(new URLSearchParams(input.search).get('mode'));
  if (fromUrl !== null) return fromUrl;
  const stored = asMode(input.stored);
  if (stored !== null) return stored;
  return input.reducedMotion ? 'simple' : 'motion';
}

/** Storage can throw (privacy modes, sandboxed frames); a missing choice is fine. */
export function readStoredMode(storage: Pick<Storage, 'getItem'> | undefined = safeSession()): string | null {
  try {
    return storage?.getItem(MODE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function storeMode(mode: Mode, storage: Pick<Storage, 'setItem'> | undefined = safeSession()): void {
  try {
    storage?.setItem(MODE_KEY, mode);
  } catch {
    // Not remembered; the visit still works.
  }
}

function safeSession(): Storage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}
