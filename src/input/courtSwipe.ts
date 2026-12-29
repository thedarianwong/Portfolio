// Court swipe (M3-N): a flick on the stage that points at a tunnel. It only reports a direction;
// the room turn decides what the direction means. Touch and pen always; a mouse drag only when asked (the round
// court, M5-C), where it is a drag of 48 px or more over any length of time and the edge zones do not apply.

export type CourtDirection = 'left' | 'right' | 'up' | 'down';

/** Shortest travel along the dominant axis. */
export const SWIPE_MIN_PX = 48;
/** The dominant axis must beat the other one by this factor, or the flick is diagonal. */
export const SWIPE_AXIS_RATIO = 1.5;
/** A flick that takes longer than this is a drag. */
export const SWIPE_MAX_MS = 600;
/** Starts this close to the left, right or bottom edge belong to the system's back and home gestures. */
export const SWIPE_EDGE_PX = 24;

const CONTROL = 'button, a, input, select, textarea, [role="button"], label';

export interface SwipePoint {
  x: number;
  y: number;
  /** Milliseconds, any clock, as long as start and end share it. */
  t: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export function classifySwipe(start: SwipePoint, end: SwipePoint, viewport: Viewport, mouse = false): CourtDirection | null {
  if (!mouse) {
    if (start.x < SWIPE_EDGE_PX || start.x > viewport.width - SWIPE_EDGE_PX) return null;
    if (start.y > viewport.height - SWIPE_EDGE_PX) return null;
    if (end.t - start.t > SWIPE_MAX_MS) return null;
  }
  if (end.t < start.t) return null;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= ay) {
    if (ax < SWIPE_MIN_PX || ax < ay * SWIPE_AXIS_RATIO) return null;
    return dx < 0 ? 'left' : 'right';
  }
  if (ay < SWIPE_MIN_PX || ay < ax * SWIPE_AXIS_RATIO) return null;
  return dy < 0 ? 'up' : 'down';
}

export interface CourtSwipeOptions {
  surface: HTMLElement;
  onSwipe(direction: CourtDirection): void;
  /** Clock for presses that carry no time stamp, and for the enable time. Defaults to performance.now. */
  now?: () => number;
}

export interface CourtSwipe {
  setEnabled(enabled: boolean): void;
  /** Whether a mouse drag also counts. Off by default; a mouse press in progress is dropped when it changes. */
  setMouse(on: boolean): void;
  dispose(): void;
}

export function createCourtSwipe({ surface, onSwipe, now = () => performance.now() }: CourtSwipeOptions): CourtSwipe {
  surface.style.touchAction = 'none';
  let enabled = false;
  let enabledAt = 0;
  let mouse = false;
  let pointer: number | null = null;
  let start: SwipePoint | null = null;
  let mouseDrag = false;

  const stamp = (e: Event): number => (e.timeStamp > 0 ? e.timeStamp : now());
  const reset = (): void => {
    pointer = null;
    start = null;
  };

  const down = (e: PointerEvent): void => {
    if (!enabled || pointer !== null || !e.isPrimary) return;
    const isMouse = e.pointerType === 'mouse';
    if (isMouse ? !mouse || e.button !== 0 : e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    // The press that switched the court on (a skipped reveal) is not a swipe.
    if (stamp(e) < enabledAt) return;
    // A control takes its own presses, except one that marks itself `data-swipe-through` (a link over a plate that
    // sits in the middle of the swipe area): a swipe may start there, and a tap still reaches the link.
    const control = e.target instanceof Element ? e.target.closest(CONTROL) : null;
    if (control !== null && !control.hasAttribute('data-swipe-through')) return;
    pointer = e.pointerId;
    start = { x: e.clientX, y: e.clientY, t: stamp(e) };
    mouseDrag = isMouse;
  };

  // A second finger anywhere cancels the swipe in progress.
  const anyDown = (e: PointerEvent): void => {
    if (pointer !== null && e.pointerId !== pointer) reset();
  };

  const up = (e: PointerEvent): void => {
    if (e.pointerId !== pointer || start === null) return;
    const from = start;
    reset();
    const direction = classifySwipe(from, { x: e.clientX, y: e.clientY, t: stamp(e) }, { width: window.innerWidth, height: window.innerHeight }, mouseDrag);
    if (direction !== null) onSwipe(direction);
  };

  const cancelled = (e: PointerEvent): void => {
    if (e.pointerId === pointer) reset();
  };

  surface.addEventListener('pointerdown', down);
  window.addEventListener('pointerdown', anyDown, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', cancelled, true);

  return {
    setEnabled(next) {
      if (next && !enabled) enabledAt = now();
      enabled = next;
      if (!next) reset();
    },
    setMouse(on) {
      if (on === mouse) return;
      mouse = on;
      if (mouseDrag) reset();
    },
    dispose() {
      surface.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerdown', anyDown, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', cancelled, true);
      reset();
    },
  };
}
