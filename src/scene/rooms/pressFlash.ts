// The Press Conference's camera flashes: one list, shared with the shutter sounds (PRESS_CUES.flash.shutters in
// src/audio/roomSounds.ts; a test keeps them equal). Pure: no three.js import.
import { WALK_TUNING } from '../../paths/tuning';

/** Seconds into the `flash` beat. Four, never two at once, at most three in any second. */
export const PRESS_FLASH_TIMES: readonly number[] = [0.2, 0.62, 1.0, 1.4];
/** The length of the beat: `room:drape` goes 0 to 1 over it, evenly (WALK_TUNING.press.flash). */
export const FLASH_BEAT = WALK_TUNING.press.flash.duration;
/** How long each lasts. Short enough that the last is out before the beat is (at drape 1 there are none), and the gap to the next is longer. */
export const FLASH_SECONDS = 0.19;
/** A quick rise, then a soft fall. */
const RISE = 0.15;

export interface FlashNow {
  /** Which of PRESS_FLASH_TIMES. */
  index: number;
  /** 0 to 1, the brightness. */
  level: number;
}

/** The flash lit at a `room:drape` level, or null: none at 0, none at 1, none between two. */
export function flashAt(drape: number): FlashNow | null {
  const t = drape * FLASH_BEAT;
  for (let index = 0; index < PRESS_FLASH_TIMES.length; index++) {
    const k = (t - (PRESS_FLASH_TIMES[index] as number)) / FLASH_SECONDS;
    if (k < 0 || k >= 1) continue;
    const level = k < RISE ? k / RISE : (1 - (k - RISE) / (1 - RISE)) ** 2;
    return { index, level };
  }
  return null;
}
