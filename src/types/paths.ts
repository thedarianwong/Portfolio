import type { RoomId } from './exhibit';
import type { FrontDoorApi } from './frontdoor';
import type { CameraPose, SceneApi, SceneLighting } from './scene';

/**
 * Camera timelines by id. 'frontdoor' is the follow-through after the shot (the front door itself is a
 * 2D canvas, see FrontDoorApi). The court has no timeline of its own: its pose is endPose('reveal'),
 * used for "back to the court" from any room.
 */
export type PathId = 'frontdoor' | 'reveal' | RoomId;

/** Which way round a turn goes (M5-C): 1 right, -1 left, 'short' the shorter way. */
export type TurnWay = -1 | 1 | 'short';

/**
 * Camera timelines (FR-10, FR-11). Every timeline ends on the label 'end'.
 * Implementations drive the camera and lights only through the injected scene (see PathDeps).
 */
export interface PathApi {
  /**
   * Resolves when the timeline reaches 'end'. `from`: where the visitor stands on the court (M5-C); left out,
   * endPose('reveal'). A running turn's live pose wins over both.
   */
  play(id: PathId, from?: CameraPose): Promise<void>;
  /** 'frontdoor' then 'reveal'; resolves at reveal 'end'. skipToEnd() during either ends both. */
  playIntro(): Promise<void>;
  seek(id: PathId, label: string): void;
  /** Any input jumps the playing timeline to 'end'. */
  skipToEnd(): void;
  /**
   * Turns the standing camera (M5). `from` is where it stands; ignored if a turn is already running, which
   * carries on from where it is. Resolves when it settles; skipToEnd() lands it at once. `way` left out: past
   * the middle and never the door, as in a room.
   */
  turnTo(to: CameraPose, from: CameraPose, way?: TurnWay): Promise<void>;
  /**
   * Room to court in under 1 s, ending on endPose('reveal') with every light at 1 (M4). `pose` is where the
   * visitor stands now; left out, the room's end pose. `to` is the court pose to land on (M5-C); left out,
   * endPose('reveal').
   */
  back(from: RoomId, pose?: CameraPose, to?: CameraPose): Promise<void>;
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
