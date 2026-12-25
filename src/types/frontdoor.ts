// The front door (src/shot/) is a 2D canvas module with no Three.js (CLAUDE.md).
// A make is announced on the bus ('shot:made'), not through a callback.
import type { EventBus } from './events';
import type { ShotGesture } from './shot';

export type FrontDoorBeat = 'idle' | 'aim' | 'flight' | 'rim' | 'swish' | 'miss' | 'hint';

export interface FrontDoorDeps {
  bus: Pick<EventBus, 'emit'>;
  reducedMotion: boolean;
}

export type CreateFrontDoor = (deps: FrontDoorDeps) => FrontDoorApi;

export interface FrontDoorApi {
  mount(canvas: HTMLCanvasElement): void;
  /** null clears the arc. */
  aim(g: ShotGesture | null): void;
  /** Decides the outcome at once, then animates it. */
  release(g: ShotGesture): void;
  /** 0..1, driven by the 'frontdoor' path (M3-B). */
  followThrough(progress: number): void;
  resize(): void;
  /** Dev stills for window.__hall.door. */
  stage(beat: FrontDoorBeat): void;
  dispose(): void;
}
