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
  dispose(): void;
}
