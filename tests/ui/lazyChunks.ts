// The room labels, the turning controls and the frame labels load on first use (src/ui/index.ts), a few timeouts after
// the call that asks for them, and on a busy machine more than a fixed number of timeouts. Tests load them first so the
// import in mountUi settles in microtasks, and wait for the controls themselves where they press them.
import { vi } from 'vitest';

export const preloadLazyChunks = (): Promise<unknown> =>
  Promise.all([import('../../src/ui/roomLabels'), import('../../src/ui/roomTurn'), import('../../src/ui/frameLabels')]);

/** Resolves once the turning controls are in the page. */
export const controlsReady = (): Promise<void> =>
  vi.waitFor(() => {
    if (document.querySelector('.room-turn') === null) throw new Error('turning controls not loaded yet');
  });
