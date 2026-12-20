// Entry point. The lead wires the lanes together here from M2.
import type { HallDebug } from './types';

// window.__hall: dev and local preview builds only (VITE_HALL_DEBUG=1), never production.
// The whole branch is dropped from the production bundle because both conditions are static.
if (import.meta.env.DEV || import.meta.env.VITE_HALL_DEBUG === '1') {
  // Stubs until M2 wires the real state machine and timelines.
  const hall: HallDebug = {
    seek: () => Promise.resolve(),
    state: () => ({ name: 'frontDoor' }),
    mode: () => 'motion',
    labels: () => [],
  };
  window.__hall = hall;
}
