// Shot contracts for the front door (M3). The outcome is a pure function (src/shot/outcome.ts);
// input (src/input/) only reports gestures and never decides a result.

export interface ShotGesture {
  /** Radians from straight up the screen; negative = left. */
  angle: number;
  /** 0..1. Pointer: release speed over the viewport's short side. Keyboard: hold time. */
  power: number;
  source: 'pointer' | 'keyboard';
}

export type ShotResult = 'swish' | 'rim-in' | 'miss';

export interface ShotOutcome {
  result: ShotResult;
  /** true when the widened forgiveness window made it. */
  assisted: boolean;
}

export type DecideShot = (g: Pick<ShotGesture, 'angle' | 'power'>, misses: number) => ShotOutcome;

/** Implemented by src/input (M3-C). */
export interface ShotInputApi {
  /** Drives the dotted aim arc. Returns an unsubscribe function. */
  onAim(fn: (g: ShotGesture) => void): () => void;
  onRelease(fn: (g: ShotGesture) => void): () => void;
  /** Too short a swipe, pointercancel, or Escape. */
  onCancel(fn: () => void): () => void;
  setEnabled(enabled: boolean): void;
  dispose(): void;
}
