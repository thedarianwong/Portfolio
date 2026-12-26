// Dev-only (used by harness.ts, never imported by index.ts): the longest frame since the current
// intro started. withIntroReset wraps a PathApi so every playIntro() resets the monitor, whether
// it comes from the harness button or from window.__harness.paths in a test.
import type { PathApi } from '../types';

export interface FrameMonitor {
  /** Feed a requestAnimationFrame timestamp (ms). */
  sample(now: number): void;
  /** Forget all frames so far; the next sample starts a new interval. */
  reset(): void;
  /** Longest frame (ms) since the last reset. */
  max(): number;
}

export function createFrameMonitor(): FrameMonitor {
  let maxFrame = 0;
  let last = 0;
  return {
    sample(now) {
      if (last > 0) maxFrame = Math.max(maxFrame, now - last);
      last = now;
    },
    reset() {
      maxFrame = 0;
      last = 0;
    },
    max: () => maxFrame,
  };
}

export function withIntroReset(paths: PathApi, monitor: Pick<FrameMonitor, 'reset'>): PathApi {
  return {
    ...paths,
    playIntro() {
      monitor.reset();
      return paths.playIntro();
    },
  };
}
