// Keyboard path of the shot (FR-1): hold Space to charge, Left and Right to aim, release to shoot,
// Escape to cancel. It is active only when focus is on the page or on the shoot control, so Space on
// the skip link or a toggle still presses that control.
import type { ShotGesture } from '../types';
import type { SwipeHandlers } from './swipe';

/** Seconds for the power to rise from 0 to 1, and again to fall back (ping-pong). */
export const CHARGE_SECONDS = 1;
/** Radians per arrow press. */
export const ANGLE_STEP = 0.1;
export const MAX_KEY_ANGLE = 0.9;
/** A hold shorter than this was an accidental tap. */
export const MIN_HOLD_MS = 80;
/** Enter or a click on the shoot control takes this medium shot, for visitors who cannot hold a key. */
export const QUICK_POWER = 0.65;

export interface KeyboardOptions extends SwipeHandlers {
  control: HTMLElement;
  now?: () => number;
  /** Schedules the next meter update; returns a cancel function. Tests drive it by hand. */
  frame?: (fn: () => void) => () => void;
}

export interface KeyboardShot {
  setEnabled(enabled: boolean): void;
  dispose(): void;
}

/** Ping-pong: 0 up to 1 over CHARGE_SECONDS, then back down, forever. */
export function chargePower(heldMs: number): number {
  const phase = (heldMs / 1000 / CHARGE_SECONDS) % 2;
  return phase <= 1 ? phase : 2 - phase;
}

const defaultFrame = (fn: () => void): (() => void) => {
  const id = requestAnimationFrame(fn);
  return () => cancelAnimationFrame(id);
};

export function createKeyboardShot({
  control,
  onAim,
  onRelease,
  onCancel,
  now = () => performance.now(),
  frame = defaultFrame,
}: KeyboardOptions): KeyboardShot {
  let enabled = true;
  let angle = 0;
  let heldFrom: number | null = null;
  let stopFrame: (() => void) | null = null;

  const here = (): ShotGesture => ({
    angle,
    power: heldFrom === null ? 0 : chargePower(now() - heldFrom),
    source: 'keyboard',
  });

  /** Focus is on the page itself or on the shoot control, never on another control. */
  function focused(): boolean {
    const el = document.activeElement;
    return el === null || el === document.body || el === document.documentElement || el === control;
  }

  function tick(): void {
    if (heldFrom === null) return;
    onAim(here());
    stopFrame = frame(tick);
  }

  function stopCharging(): void {
    heldFrom = null;
    stopFrame?.();
    stopFrame = null;
  }

  function cancel(): void {
    if (heldFrom === null) return;
    stopCharging();
    onCancel();
  }

  const down = (e: KeyboardEvent): void => {
    if (!enabled || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      cancel();
      return;
    }
    if (!focused()) return;
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault(); // No page scroll, and no click on the focused control.
      if (e.repeat || heldFrom !== null) return;
      heldFrom = now();
      onAim(here());
      stopFrame = frame(tick);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const step = e.key === 'ArrowLeft' ? -ANGLE_STEP : ANGLE_STEP;
      angle = Math.min(MAX_KEY_ANGLE, Math.max(-MAX_KEY_ANGLE, angle + step));
      onAim(here());
    }
  };

  const up = (e: KeyboardEvent): void => {
    if (!(e.key === ' ' || e.code === 'Space')) return;
    if (heldFrom === null) return;
    e.preventDefault();
    const g = here();
    const held = now() - heldFrom;
    stopCharging();
    if (held < MIN_HOLD_MS) onCancel();
    else onRelease(g);
  };

  // Focus moving away mid-charge abandons the shot instead of firing it unseen.
  const blur = (): void => cancel();
  // Enter, a click or a screen reader's activate on the control takes the quick shot.
  const click = (e: MouseEvent): void => {
    if (!enabled || heldFrom !== null) return;
    // detail is 0 for Enter and screen readers, above 0 for a mouse or touch click.
    onRelease({ angle, power: QUICK_POWER, source: e.detail > 0 ? 'pointer' : 'keyboard' });
  };

  document.addEventListener('keydown', down);
  document.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  control.addEventListener('blur', blur);
  control.addEventListener('click', click);

  return {
    setEnabled(next) {
      enabled = next;
      if (!next) cancel();
    },
    dispose() {
      stopCharging();
      document.removeEventListener('keydown', down);
      document.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      control.removeEventListener('blur', blur);
      control.removeEventListener('click', click);
    },
  };
}
