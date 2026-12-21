import type { Category, RoomId } from './exhibit';

export type Mode = 'motion' | 'simple';
export type QualityTier = 'high' | 'medium' | 'low';

export type PickTarget =
  | { kind: 'room'; room: RoomId }
  /** Walk of Fame frames. */
  | { kind: 'category'; category: Category }
  /** Lockers, tapes. */
  | { kind: 'exhibit'; id: string }
  | { kind: 'jersey' | 'spot'; id: string };

/** PRD "State machine". Simple mode skips frontDoor, reveal and walkIn. */
export type HallState =
  | { name: 'frontDoor' }
  | { name: 'reveal' }
  | { name: 'court' }
  | { name: 'walkIn'; room: RoomId }
  | { name: 'room'; room: RoomId; category?: Category }
  | { name: 'exhibit'; room: RoomId; id: string };

export type HallEvent =
  | { type: 'SHOT_MADE' }
  | { type: 'SKIP' }
  | { type: 'TIMELINE_END' }
  | { type: 'PICK'; target: PickTarget }
  | { type: 'OPEN'; id: string }
  | { type: 'CLOSE' }
  | { type: 'BACK' }
  | { type: 'NAVIGATE'; path: string }
  | { type: 'SET_MODE'; mode: Mode };

export interface HallMachine {
  state(): HallState;
  send(event: HallEvent): void;
  /** Runs after every transition; returns an unsubscribe function. */
  subscribe(fn: (next: HallState, prev: HallState) => void): () => void;
}
