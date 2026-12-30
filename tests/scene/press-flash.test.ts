// The Press Conference's flashes: the list the picture uses is the list the shutters use, and the rules hold.
import { describe, expect, it } from 'vitest';
import { PRESS_CUES } from '../../src/audio/roomSounds';
import { FLASH_BEAT, FLASH_SECONDS, flashAt, PRESS_FLASH_TIMES } from '../../src/scene/rooms/pressFlash';

describe('press flashes', () => {
  it('are the shutters of PRESS_CUES, and the beat is its length', () => {
    expect([...PRESS_FLASH_TIMES]).toEqual([...PRESS_CUES.flash.shutters]);
    expect(FLASH_BEAT).toBe(PRESS_CUES.flash.duration);
  });
  it('are at most five, never two at once, and at most three in any second', () => {
    expect(PRESS_FLASH_TIMES.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < PRESS_FLASH_TIMES.length; i++) expect(PRESS_FLASH_TIMES[i]! - PRESS_FLASH_TIMES[i - 1]!).toBeGreaterThan(FLASH_SECONDS);
    for (const from of PRESS_FLASH_TIMES) expect(PRESS_FLASH_TIMES.filter((t) => t >= from && t < from + 1).length).toBeLessThanOrEqual(3);
  });
  it('light one at a time as the drape clock runs, and none at rest', () => {
    expect(flashAt(0)).toBeNull();
    expect(flashAt(1)).toBeNull();
    const seen = new Set<number>();
    for (let k = 0; k <= 2000; k++) {
      const f = flashAt(k / 2000);
      if (f) {
        seen.add(f.index);
        expect(f.level).toBeGreaterThanOrEqual(0);
        expect(f.level).toBeLessThanOrEqual(1);
      }
    }
    expect([...seen]).toEqual([0, 1, 2, 3]);
    // Each starts on its time.
    PRESS_FLASH_TIMES.forEach((t, i) => expect(flashAt((t + FLASH_SECONDS * 0.3) / FLASH_BEAT)?.index).toBe(i));
  });
});
