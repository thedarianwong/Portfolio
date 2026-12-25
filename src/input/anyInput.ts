// "Any input skips the timeline" (motion contract). It is armed only when created, and only
// presses count (pointerdown, keydown, wheel, touchstart), so the shot's own pointerup or keyup,
// which arrives after the press, can never skip the reveal it just started.
const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'NumLock', 'Fn', 'OS']);

/** Calls `fn` once, on the next input. Returns a function that disarms it. */
export function onAnyInput(fn: () => void): () => void {
  let live = true;

  const stop = (): void => {
    if (!live) return;
    live = false;
    for (const type of EVENTS) window.removeEventListener(type, handler, { capture: true });
  };

  function handler(e: Event): void {
    if (!live) return;
    if (e.type === 'keydown' && (MODIFIERS.has((e as KeyboardEvent).key) || (e as KeyboardEvent).repeat)) return;
    stop();
    fn();
  }

  for (const type of EVENTS) window.addEventListener(type, handler, { capture: true, passive: true });
  return stop;
}
