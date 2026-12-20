import type { RoomId } from './exhibit';
import type { CameraPose } from './scene';

/**
 * Camera timelines by id. 'frontdoor' is the follow-through after the shot (the front door itself is a
 * 2D canvas, see FrontDoorApi). The court has no timeline of its own: its pose is endPose('reveal'),
 * used for "back to the court" from any room.
 */
export type PathId = 'frontdoor' | 'reveal' | RoomId;

/**
 * Camera timelines (FR-10, FR-11). Every timeline ends on the label 'end'.
 * Implementations drive the camera only through SceneApi.setCameraPose, injected by src/main.ts,
 * e.g. createPaths(scene: Pick<SceneApi, 'setCameraPose'>): PathApi.
 */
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
