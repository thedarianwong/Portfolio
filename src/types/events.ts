import type { RoomId } from './exhibit';
import type { ShotGesture, ShotResult } from './shot';
import type { Mode, PickTarget, QualityTier } from './state';

/** Event bus payloads (FR-25). Add events here; rooms never depend on listeners. */
export interface HallEvents {
  'shot:made': { tries: number };
  'shot:taken': { result: ShotResult; tries: number; misses: number; source: ShotGesture['source'] };
  /** Rim or net contact frame, for sound sync. */
  'shot:landed': { result: ShotResult };
  'room:entered': { room: RoomId; viaWalkIn: boolean };
  /** A walk-in beat started (M4), or `beat: 'interrupted'` when the visitor left before its end. */
  'walkin:beat': { room: RoomId; beat: string; skipped: boolean };
  'exhibit:opened': { id: string };
  'scene:picked': { target: PickTarget };
  'mode:changed': { mode: Mode };
  'quality:changed': { tier: QualityTier };
}

export type HallEventName = keyof HallEvents;

export interface EventBus {
  /** Returns an unsubscribe function. */
  on<K extends HallEventName>(name: K, fn: (payload: HallEvents[K]) => void): () => void;
  emit<K extends HallEventName>(name: K, payload: HallEvents[K]): void;
}
