import type { RoomId } from './exhibit';
import type { FrontDoorApi } from './frontdoor';
import type { CameraPose, SceneApi, SceneLighting } from './scene';

/**
 * Camera timelines by id. 'frontdoor' is the follow-through after the shot (the front door itself is a
 * 2D canvas, see FrontDoorApi). The court has no timeline of its own: its pose is endPose('reveal'),
 * used for "back to the court" from any room.
 */
export type PathId = 'frontdoor' | 'reveal' | RoomId;

/**
 * Camera timelines (FR-10, FR-11). Every timeline ends on the label 'end'.
 * Implementations drive the camera and lights only through the injected scene (see PathDeps).
 */
export interface PathApi {
  /** Resolves when the timeline reaches 'end'. */
  play(id: PathId): Promise<void>;
  /** 'frontdoor' then 'reveal'; resolves at reveal 'end'. skipToEnd() during either ends both. */
  playIntro(): Promise<void>;
  seek(id: PathId, label: string): void;
  /** Any input jumps the playing timeline to 'end'. */
  skipToEnd(): void;
  /**
   * Turns the standing camera (M5). `from` is where it stands; ignored if a turn is already running, which
   * carries on from where it is. Resolves when it settles; skipToEnd() lands it at once. Optional only
   * until the M5-A lanes are merged.
   */
  turnTo?(to: CameraPose, from: CameraPose): Promise<void>;
  /**
   * Room to court in under 1 s, ending on endPose('reveal') with every light at 1 (M4). `pose` is where the
   * visitor stands now; left out, the room's end pose.
   */
  back(from: RoomId, pose?: CameraPose): Promise<void>;
  /** End frame, used by skip, repeat visits and deep links. */
  endPose(id: PathId): CameraPose;
  /** Beat labels in order; the last is always 'end'. */
  labels(id: PathId): string[];
}

export interface PathDeps {
  /** Resolves with the scene once the court is ready; rejects if it fails. */
  scene: Promise<Pick<SceneApi, 'setCameraPose' | 'prepareRoom' | 'showPlace'> & SceneLighting>;
  /** null on routes that never show the front door. */
  frontDoor: Pick<FrontDoorApi, 'followThrough'> | null;
  doorLayer: HTMLElement | null;
  reducedMotion: boolean;
  /** Each walk-in beat as it starts, once; `skipped` when a skip jumped to it (M4, for sound). */
  onBeat?: (id: PathId, label: string, skipped: boolean) => void;
}

export type CreatePaths = (deps: PathDeps) => PathApi;
