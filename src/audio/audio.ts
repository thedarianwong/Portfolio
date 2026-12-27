// Plain Web Audio (FR-20, FR-21). Nothing exists before the first trusted gesture: the AudioContext
// is created or resumed inside that handler, which is what iOS needs. The site starts muted, and
// while muted nothing is created: turning sound on (or a gesture with sound stored on) starts it.
import type { EventBus, Mode } from '../types';
import { playLanded, playWhoosh } from './sounds';
import type { WalkSounds } from './walkSounds';

import { readMuted } from '../state/mute';

export const MASTER_VOLUME = 0.25;
export const MUTE_RAMP_SECONDS = 0.05;

export interface AudioDeps {
  bus: Pick<EventBus, 'on'>;
  /** The mode the page loaded in; later changes arrive as 'mode:changed'. */
  mode?: Mode;
  /** Reduced motion plays the walk-in's beats in 2.4 s, so the sound shortens with them. Defaults to the media query. */
  reducedMotion?: boolean;
  /** Tests inject a fake context. */
  createContext?: () => AudioContext;
}

export interface HallAudio {
  muted(): boolean;
  /** Ramps the gain to the new level. The sound toggle (src/ui/mute.ts) is the one writer of the stored choice. */
  setMuted(muted: boolean): void;
  /** True once a gesture has created the context. */
  started(): boolean;
  dispose(): void;
}

const GESTURES = ['pointerdown', 'touchend', 'keydown'] as const;

export function createAudio({ bus, mode = 'motion', createContext, reducedMotion }: AudioDeps): HallAudio {
  let muted = readMuted();
  let simple = mode === 'simple';
  let ctx: AudioContext | null = null;
  let prepared = false;
  let master: GainNode | null = null;
  // The walk-in sound is its own chunk (it is only for the Walk of Fame). It starts loading as soon as the
  // context exists, which is when Sound is on and the visitor has acted, so the first beat finds it ready.
  // A chunk that fails to load leaves the walk-in silent and the rest of the site as it was.
  let walkSounds: WalkSounds | null = null;
  let walkLoading = false;
  let gone = false;
  const compact = reducedMotion ?? window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const walk = {
    active: (): boolean => walkSounds?.active() ?? false,
    stop: (): void => walkSounds?.stop(),
    beat: (c: AudioContext, out: AudioNode, name: string, skipped: boolean, play: boolean): void =>
      walkSounds?.beat(c, out, name, skipped, play),
  };
  function loadWalk(made: AudioContext): void {
    if (walkSounds !== null || walkLoading) return;
    walkLoading = true;
    import('./walkSounds')
      .then((m) => {
        if (gone) return;
        walkSounds = m.createWalkSounds({ compact });
        walkSounds.prepare(made); // the noise and hall buffers, built here and never inside a beat
      })
      .catch(() => {
        walkLoading = false; // silent: the next unmute tries again
      });
  }

  const level = () => (muted ? 0 : MASTER_VOLUME);
  const allowed = () => !simple && !document.hidden;

  function ramp(): void {
    if (ctx === null || master === null) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(level(), now + MUTE_RAMP_SECONDS);
  }

  /** Creates (once) and resumes the context. Callers must be inside a trusted gesture. */
  function start(): void {
    if (!allowed()) return;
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
    // iOS Safari: resume() must be called inside the gesture, and a context can come back as
    // 'interrupted' (a call, the lock button) as well as 'suspended'; both are resumed here. A one-sample
    // silent buffer started inside the same gesture is what makes older iOS actually open the output.
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => undefined);
      unlockOutput(ctx);
    }
    if (!prepared) {
      prepared = true;
      loadWalk(ctx);
    }
  }

  function unlockOutput(c: AudioContext): void {
    try {
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, c.sampleRate);
      src.connect(c.destination);
      src.start(0);
    } catch {
      // No buffers on this context: nothing to unlock.
    }
  }

  /** Switching from simple mode to motion with Sound on: the toggle's click is the gesture. */
  function startFromModeSwitch(): void {
    if (muted || ctx !== null && ctx.state === 'running') return;
    const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
    if (activation !== undefined && !activation.isActive) return;
    start();
  }

  function unlock(event: Event): void {
    // Only a real gesture may start audio; script-made events cannot. While muted (the default) no
    // gesture creates the context: building it blocks the main thread for ~150 ms. Unmuting does it.
    if (!event.isTrusted || muted) return;
    start();
  }

  function playable(): boolean {
    return ctx !== null && master !== null && !muted && allowed() && ctx.state === 'running';
  }

  for (const type of GESTURES) window.addEventListener(type, unlock, { capture: true, passive: true });

  const onVisibility = (): void => {
    if (ctx === null) return;
    if (document.hidden) {
      // The walk-in cannot stay in time across a suspend: fade it first, then suspend.
      const fading = walk.active();
      walk.stop();
      const held = ctx;
      const suspend = () => {
        if (document.hidden && ctx === held) void held.suspend().catch(() => undefined);
      };
      if (fading) setTimeout(suspend, 250);
      else suspend();
    } else if (!simple) void ctx.resume().catch(() => undefined);
  };
  document.addEventListener('visibilitychange', onVisibility);

  const offs = [
    bus.on('mode:changed', ({ mode: next }) => {
      simple = next === 'simple';
      const fading = simple && walk.active();
      if (simple) walk.stop();
      if (ctx === null) {
        if (!simple) startFromModeSwitch();
        return;
      }
      if (simple) {
        const held = ctx;
        const suspend = () => {
          if (simple && ctx === held) void held.suspend().catch(() => undefined);
        };
        if (fading) setTimeout(suspend, 250);
        else suspend();
      } else if (!document.hidden) {
        void ctx.resume().catch(() => undefined);
        if (ctx.state !== 'running') startFromModeSwitch();
      }
    }),
    bus.on('walkin:beat', ({ room, beat, skipped }) => {
      // Only the Walk of Fame has a walk-in sound so far; the other rooms end at once.
      if (room !== 'projects' || ctx === null || master === null) return;
      walk.beat(ctx, master, beat, skipped, playable());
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
      if (muted) walk.stop();
      // setMuted runs inside the toggle's click or key handler, which is the trusted gesture iOS needs.
      if (!muted) start();
      ramp();
    },
    started: () => ctx !== null,
    dispose() {
      for (const type of GESTURES) window.removeEventListener(type, unlock, { capture: true });
      document.removeEventListener('visibilitychange', onVisibility);
      for (const off of offs) off();
      gone = true;
      walkSounds?.dispose();
      void ctx?.close().catch(() => undefined);
      ctx = null;
      master = null;
    },
  };
}
