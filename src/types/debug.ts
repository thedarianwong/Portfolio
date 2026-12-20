import type { PathId } from './paths';
import type { HallState, Mode } from './state';

/** window.__hall: dev and local preview builds only (VITE_HALL_DEBUG=1), never production. */
export interface HallDebug {
  /** Resolves after the frame at that label has rendered. */
  seek(label: string, path?: PathId): Promise<void>;
  state(): HallState;
  mode(): Mode;
  labels(path?: PathId): string[];
}

declare global {
  interface Window {
    __hall?: HallDebug;
  }
}
