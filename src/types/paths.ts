import type { RoomId } from './exhibit';
import type { CameraPose } from './scene';

export type PathId = 'frontdoor' | 'reveal' | RoomId;

/** Camera timelines (FR-10, FR-11). Every timeline ends on the label 'end'. */
export interface PathApi {
  /** Resolves when the timeline reaches 'end'. */
  play(id: PathId): Promise<void>;
  seek(id: PathId, label: string): void;
  /** Any input jumps the playing timeline to 'end'. */
  skipToEnd(): void;
  /** End frame, used by skip, repeat visits and deep links. */
  endPose(id: PathId): CameraPose;
  /** Beat labels in order; the last is always 'end'. */
  labels(id: PathId): string[];
}
