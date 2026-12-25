// Plain Web Audio (FR-20, FR-21). Nothing exists before the first trusted gesture: the AudioContext
// is created or resumed inside that handler, which is what iOS needs. The site starts muted.
import type { EventBus, Mode } from '../types';
import { playLanded, playWhoosh } from './sounds';

import { readMuted, storeMuted } from '../state/mute';

export const MASTER_VOLUME = 0.25;
export const MUTE_RAMP_SECONDS = 0.05;

export interface AudioDeps {
  bus: Pick<EventBus, 'on'>;
  /** The mode the page loaded in; later changes arrive as 'mode:changed'. */
  mode?: Mode;
  /** Tests inject a fake context. */
  createContext?: () => AudioContext;
}

export interface HallAudio {
  muted(): boolean;
  /** Remembers the choice for the visit and ramps the gain to the new level. */
  setMuted(muted: boolean): void;
  /** True once a gesture has created the context. */
  started(): boolean;
  dispose(): void;
}

const GESTURES = ['pointerdown', 'touchend', 'keydown'] as const;

export function createAudio({ bus, mode = 'motion', createContext }: AudioDeps): HallAudio {
  let muted = readMuted();
  let simple = mode === 'simple';
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;

  const level = () => (muted ? 0 : MASTER_VOLUME);
  const allowed = () => !simple && !document.hidden;

  function ramp(): void {
    if (ctx === null || master === null) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(level(), now + MUTE_RAMP_SECONDS);
  }

  function unlock(event: Event): void {
    // Only a real gesture may start audio; script-made events cannot.
    if (!event.isTrusted || !allowed()) return;
    if (ctx === null) {
      try {
        ctx = createContext?.() ?? new AudioContext();
      } catch {
        return; // No Web Audio here; the site stays silent.
      }
      master = ctx.createGain();
      master.gain.value = level();
      master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  }

  function playable(): boolean {
    return ctx !== null && master !== null && !muted && allowed() && ctx.state === 'running';
  }

  for (const type of GESTURES) window.addEventListener(type, unlock, { capture: true, passive: true });

  const onVisibility = (): void => {
    if (ctx === null) return;
    if (document.hidden) void ctx.suspend().catch(() => undefined);
    else if (!simple) void ctx.resume().catch(() => undefined);
  };
  document.addEventListener('visibilitychange', onVisibility);

  const offs = [
    bus.on('mode:changed', ({ mode: next }) => {
      simple = next === 'simple';
      if (ctx === null) return;
      if (simple) void ctx.suspend().catch(() => undefined);
      else if (!document.hidden) void ctx.resume().catch(() => undefined);
    }),
    bus.on('shot:taken', () => {
      if (playable() && ctx !== null && master !== null) playWhoosh(ctx, master);
    }),
    bus.on('shot:landed', ({ result }) => {
      if (playable() && ctx !== null && master !== null) playLanded(ctx, master, result);
    }),
  ];

  return {
    muted: () => muted,
    setMuted(next) {
      muted = next;
      storeMuted(next);
      ramp();
    },
    started: () => ctx !== null,
    dispose() {
      for (const type of GESTURES) window.removeEventListener(type, unlock, { capture: true });
      document.removeEventListener('visibilitychange', onVisibility);
      for (const off of offs) off();
      void ctx?.close().catch(() => undefined);
      ctx = null;
      master = null;
    },
  };
}
