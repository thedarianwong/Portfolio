// The HTML layer of the front door (FR-1, FR-4): the focusable shoot control with its instructions,
// the keyboard power meter, the polite announcements and the hint after five misses. Exhibit and
// instruction text is HTML, never drawn in the canvas. All copy is draft until the type look pass.
import type { EventBus, HallState, Mode, ShotInputApi, ShotResult } from '../types';

export const HINT_AFTER_MISSES = 5;

const ANNOUNCE: Record<ShotResult, string> = {
  swish: 'Swish',
  'rim-in': 'In off the rim',
  miss: 'Missed, try again',
};

/** The one visible line; the full keyboard instructions are the shoot control's description. */
const LINE = 'Swipe up to shoot';
const HELP_SWIPE = 'Swipe up toward the hoop to shoot.';
const HELP_KEYS = 'Hold Space to shoot, arrows to aim. Enter takes a quick shot.';
const HINT = 'Not quite. Aim at the hoop and let go with a smooth, medium push.';

export interface ShotControls {
  /** The layer. The live region is always in it; the panel is added only on the front door. */
  el: HTMLElement;
  /** The focusable shoot control, for createShotInput. */
  control: HTMLButtonElement;
  /** Keyboard power meter, 0..1; null clears it. */
  setPower(power: number | null): void;
  /** Follows the meter from the input: keyboard aim fills it, release and cancel clear it. */
  bindInput(input: Pick<ShotInputApi, 'onAim' | 'onRelease' | 'onCancel'>): () => void;
  sync(state: HallState, mode: Mode): void;
  destroy(): void;
}

export function createShotControls({ bus }: { bus: Pick<EventBus, 'on'> }): ShotControls {
  const el = document.createElement('div');
  el.className = 'door-layer';
  el.innerHTML = `
    <div class="door-live sr-only" aria-live="polite" aria-atomic="true"></div>
    <div class="door-panel">
      <p class="door-line" aria-hidden="true">${LINE}</p>
      <button type="button" class="hall-btn door-shoot" aria-describedby="door-help">Shoot</button>
      <p class="door-help sr-only" id="door-help">${HELP_SWIPE} ${HELP_KEYS}</p>
      <div class="door-meter" hidden role="meter" aria-label="Shot power" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-valuetext="0 percent"><span class="door-meter-fill"></span></div>
      <p class="door-hint" role="status"></p>
    </div>`;
  const live = el.querySelector<HTMLElement>('.door-live') as HTMLElement;
  const panel = el.querySelector<HTMLElement>('.door-panel') as HTMLElement;
  const control = el.querySelector<HTMLButtonElement>('.door-shoot') as HTMLButtonElement;
  const meter = el.querySelector<HTMLElement>('.door-meter') as HTMLElement;
  const fill = el.querySelector<HTMLElement>('.door-meter-fill') as HTMLElement;
  const hint = el.querySelector<HTMLElement>('.door-hint') as HTMLElement;
  // The panel is in the page only on the front door, so no other state or mode has a stray control.
  panel.remove();
  // Before the bar in the tab order; the skip link goes in front of it.
  document.body.prepend(el);

  let flip = false;
  function announce(text: string): void {
    // The same message twice in a row would not be read again; a zero-width mark makes it new.
    flip = !flip;
    live.textContent = flip ? text : `${text}\u200b`;
  }

  function setPower(power: number | null): void {
    const p = power === null ? 0 : Math.min(1, Math.max(0, power));
    const pct = Math.round(p * 100);
    // The meter shows only while Space is held.
    meter.hidden = p === 0;
    fill.style.transform = `scaleX(${p})`;
    meter.setAttribute('aria-valuenow', String(pct));
    meter.setAttribute('aria-valuetext', `${pct} percent`);
  }

  const offs = [
    bus.on('shot:landed', ({ result }) => announce(ANNOUNCE[result])),
    bus.on('shot:taken', ({ misses }) => {
      if (misses >= HINT_AFTER_MISSES) hint.textContent = HINT;
    }),
    bus.on('shot:made', () => {
      hint.textContent = '';
    }),
  ];

  return {
    el,
    control,
    setPower,
    bindInput(input) {
      const stops = [
        input.onAim((g) => {
          if (g.source === 'keyboard') setPower(g.power);
        }),
        input.onRelease(() => setPower(null)),
        input.onCancel(() => setPower(null)),
      ];
      return () => {
        for (const stop of stops) stop();
      };
    },
    sync(state, mode) {
      const show = mode === 'motion' && state.name === 'frontDoor';
      if (show) {
        if (panel.parentElement !== el) el.append(panel);
      } else {
        panel.remove();
        setPower(null);
        hint.textContent = '';
      }
    },
    destroy() {
      for (const off of offs) off();
      el.remove();
    },
  };
}
