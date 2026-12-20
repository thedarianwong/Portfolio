import type { Category, RoomId } from './exhibit';

export type Mode = 'motion' | 'simple';
export type QualityTier = 'high' | 'medium' | 'low';

export type PickTarget = { kind: 'room'; room: RoomId } | { kind: 'jersey' | 'spot'; id: string };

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
  | { type: 'NAVIGATE'; path: string };
