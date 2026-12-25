// Pointer path of the shot (FR-1): one drag on the front-door canvas becomes a ShotGesture. It reports
// angle and power only; the outcome is decided elsewhere (src/shot), and input never changes it.
import type { ShotGesture } from '../types';

/** A drag shorter than this is a tap, not a shot. */
export const MIN_DRAG_PX = 24;
/** Release speed is averaged over this long, not over the last two events. */
export const POWER_WINDOW_MS = 80;
/** A release slower than this means the drag stopped before the finger lifted: no shot. */
export const MIN_RELEASE_POWER = 0.08;
const INTERACTIVE = 'button, a, input, select, textarea, [role="button"]';
/** Flick speed, in viewport short sides per second, that counts as full power. */
export const FULL_POWER_SPEED = 3;
/** Two samples closer in time than this are not trusted to give a speed. */
const MIN_SPAN_MS = 20;

export interface SwipeHandlers {
  onAim(g: ShotGesture): void;
  onRelease(g: ShotGesture): void;
  onCancel(): void;
}

export interface SwipeOptions extends SwipeHandlers {
  surface: HTMLElement;
  now?: () => number;
  /** The viewport's short side in px; read at release so rotation and resize count. */
  shortSide?: () => number;
}

export interface Swipe {
  setEnabled(enabled: boolean): void;
  dispose(): void;
}

interface Sample {
  x: number;
  y: number;
  t: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Radians from straight up the screen; negative is left. */
export function angleOf(dx: number, dy: number): number {
  return clamp(Math.atan2(dx, -dy), -Math.PI / 2, Math.PI / 2);
}

/** 0..1 from the samples in the last POWER_WINDOW_MS. */
export function powerOf(samples: readonly Sample[], shortSide: number): number {
  const last = samples[samples.length - 1];
  if (last === undefined || shortSide <= 0) return 0;
  let first = last;
  for (let i = samples.length - 1; i >= 0; i--) {
    const s = samples[i] as Sample;
    if (last.t - s.t > POWER_WINDOW_MS) break;
    first = s;
  }
  const span = Math.max(last.t - first.t, MIN_SPAN_MS);
  const speed = (Math.hypot(last.x - first.x, last.y - first.y) / span) * 1000;
  return clamp(speed / shortSide / FULL_POWER_SPEED, 0, 1);
}

export function createSwipe({ surface, onAim, onRelease, onCancel, now = () => performance.now(), shortSide }: SwipeOptions): Swipe {
  surface.style.touchAction = 'none';
  const side = shortSide ?? (() => Math.min(window.innerWidth, window.innerHeight));

  let enabled = true;
  let pointer: number | null = null;
  let start: Sample | null = null;
  let samples: Sample[] = [];

  function reset(): void {
    if (pointer !== null) {
      try {
        surface.releasePointerCapture(pointer);
      } catch {
        // The capture may already be gone.
      }
    }
    pointer = null;
    start = null;
    samples = [];
  }

  function gesture(): ShotGesture | null {
    const last = samples[samples.length - 1];
    if (start === null || last === undefined) return null;
    const dx = last.x - start.x;
    const dy = last.y - start.y;
    // Only an upward drag of a real length is a shot; a downward or sideways pull is not.
    if (Math.hypot(dx, dy) < MIN_DRAG_PX || dy >= 0) return null;
    return { angle: angleOf(dx, dy), power: powerOf(samples, side()), source: 'pointer' };
  }

  /** The event's own time, so a busy main thread that delivers events late or in a burst still reads right. */
  const stamp = (e: Event): number => (e.timeStamp > 0 ? e.timeStamp : now());

  function push(e: PointerEvent): void {
    // Coalesced events carry the samples the browser merged into this one; each has its own time.
    const coalesced = e.type === 'pointermove' ? (e.getCoalescedEvents?.() ?? []) : [];
    for (const c of coalesced) add(c);
    if (coalesced.length === 0 || (coalesced[coalesced.length - 1] as PointerEvent).timeStamp !== e.timeStamp) add(e);
    const t = (samples[samples.length - 1] as Sample).t;
    // Keep the buffer small: only the averaging window matters.
    while (samples.length > 2 && t - (samples[1] as Sample).t > POWER_WINDOW_MS) samples.shift();
  }

  function add(e: PointerEvent): void {
    const last = samples[samples.length - 1];
    // Never let time run backwards, whatever order the events arrive in.
    const t = Math.max(stamp(e), last?.t ?? 0);
    samples.push({ x: e.clientX, y: e.clientY, t });
  }

  function cancel(): void {
    if (pointer === null) return;
    reset();
    onCancel();
  }

  const down = (e: PointerEvent): void => {
    if (!enabled || pointer !== null || !e.isPrimary) return;
    // A press on a control inside the surface is that control's, not a swipe.
    if (e.target instanceof Element && e.target.closest(INTERACTIVE) !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointer = e.pointerId;
    start = { x: e.clientX, y: e.clientY, t: stamp(e) };
    samples = [start];
    try {
      surface.setPointerCapture(e.pointerId);
    } catch {
      // Not every environment can capture; the drag still works inside the surface.
    }
  };

  const move = (e: PointerEvent): void => {
    if (e.pointerId !== pointer) return;
    push(e);
    const g = gesture();
    if (g !== null) onAim(g);
  };

  const up = (e: PointerEvent): void => {
    if (e.pointerId !== pointer) return;
    push(e);
    const g = gesture();
    reset();
    if (g === null || g.power < MIN_RELEASE_POWER) onCancel();
    else onRelease(g);
  };

  const cancelled = (e: PointerEvent): void => {
    if (e.pointerId === pointer) cancel();
  };

  const key = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') cancel();
  };

  surface.addEventListener('pointerdown', down);
  surface.addEventListener('pointermove', move);
  surface.addEventListener('pointerup', up);
  surface.addEventListener('pointercancel', cancelled);
  window.addEventListener('keydown', key);

  return {
    setEnabled(next) {
      enabled = next;
      if (!next) cancel();
    },
    dispose() {
      surface.removeEventListener('pointerdown', down);
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerup', up);
      surface.removeEventListener('pointercancel', cancelled);
      window.removeEventListener('keydown', key);
      reset();
    },
  };
}
