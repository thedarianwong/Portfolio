import type { RoomId } from './exhibit';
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

export interface SceneApi {
  init(canvas: HTMLCanvasElement, tier: QualityTier): Promise<void>;
  /** Loads on first approach, then stays cached (FR-24). */
  attachRoom(room: RoomId | 'court'): Promise<void>;
  setQuality(tier: QualityTier): void;
  setCameraPose(pose: CameraPose): void;
  pick(clientX: number, clientY: number): PickTarget | null;
  /** Render one frame now; resolves after it is on screen (used by window.__hall.seek). */
  renderNow(): Promise<void>;
  /** Stop or restart the render loop: simple mode, hidden tabs, open exhibits over a still frame. */
  setPaused(paused: boolean): void;
  dispose(): void;
}
