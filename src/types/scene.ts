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

export type RevealLight =
  | 'house:1' | 'house:2' | 'house:3' | 'house:4'
  | 'jumbotron' | 'rafters'
  | 'sign:projects' | 'sign:work' | 'sign:research' | 'sign:press'
  /** 0 empty stands .. 1 full house (ADR-003); 1 after init like every level. */
  | 'crowd';

/** Reveal lighting (M3). SceneApi extends it since the M3 wire step 2. */
export interface SceneLighting {
  /** 0 dark .. 1 lit; every light is 1 after init, so deep links stay lit. */
  setLightLevel(light: RevealLight, level: number): void;
}

export interface SceneApi extends SceneLighting {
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
  /**
   * Compile the attached place's shaders and pipelines so the first frame after the front door never
   * stalls. The high tier also draws the place in parts, so call it only while the canvas is covered,
   * and draw a whole frame before uncovering it. Call after init + attachRoom; safe to call again.
   */
  warmUp(): Promise<void>;
  /** Stop or restart the render loop: simple mode, hidden tabs, open exhibits over a still frame. */
  setPaused(paused: boolean): void;
  dispose(): void;
}
