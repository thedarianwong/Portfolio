import type { FrontDoorBeat } from './frontdoor';
import type { PathId } from './paths';
import type { HallState, Mode } from './state';

/** window.__hall: dev and local preview builds only (VITE_HALL_DEBUG=1), never production. */
export interface HallDebug {
  /** Resolves after the frame at that label has rendered. */
  seek(label: string, path?: PathId): Promise<void>;
  state(): HallState;
  mode(): Mode;
  labels(path?: PathId): string[];
  /** Front-door stills (dev and preview builds only). */
  door(beat: FrontDoorBeat): Promise<void>;
}

declare global {
  interface Window {
    __hall?: HallDebug;
  }
}
