import type { Exhibit, RoomId } from './exhibit';
import type { EventBus } from './events';
import type { Palettes } from './palette';
import type { PickTarget, QualityTier } from './state';

// Three-free on purpose, so the contract holds for either renderer (ADR-001).

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraPose {
  position: Vec3;
  target: Vec3;
  fov: number;
}

/** Every place the visitor can stand: the six rooms plus the court. */
export type PlaceId = RoomId | 'court';

export interface SceneDeps {
  /** Emits 'scene:picked' and 'quality:changed'. */
  bus: Pick<EventBus, 'emit'>;
  /** Which jerseys, lockers and tapes to build. */
  exhibits: readonly Exhibit[];
  /** Lights and fog per place. */
  palettes: Palettes;
}

export type CreateScene = (deps: SceneDeps) => SceneApi;

export interface SceneApi {
  init(canvas: HTMLCanvasElement, tier: QualityTier): Promise<void>;
  /** Loads on first approach, then stays cached (FR-24). */
  attachRoom(room: PlaceId): Promise<void>;
  setQuality(tier: QualityTier): void;
  setCameraPose(pose: CameraPose): void;
  /** Standing visitor pose for a place. M2 end frames; PathApi.endPose takes over from M4. */
  endFrame(place: PlaceId): CameraPose;
  pick(clientX: number, clientY: number): PickTarget | null;
  /** Render one frame now; resolves after it is on screen (used by window.__hall.seek). */
  renderNow(): Promise<void>;
  /** Stop or restart the render loop: simple mode, hidden tabs, open exhibits over a still frame. */
  setPaused(paused: boolean): void;
  dispose(): void;
}
