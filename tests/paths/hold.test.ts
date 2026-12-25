// hold waits for the scene promise; a rejected scene ends the intro within a frame, never unhandled.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FRONTDOOR_BEATS, HOLD_SWAY } from '../../src/paths/frontdoor';
import { DROP_TOP } from '../../src/paths/poses';
import { ALL_LIGHTS, flush, rig } from './support';

let unhandled: unknown[] = [];
const onUnhandled = (e: unknown): void => void unhandled.push(e);
beforeEach(() => {
  unhandled = [];
  process.on('unhandledRejection', onUnhandled);
});
afterEach(() => {
  process.off('unhandledRejection', onUnhandled);
});

describe('hold', () => {
  it('sways the net at hold until the scene resolves, then plays on to the end', async () => {
    const r = await rig({ sceneReady: false });
    let done = false;
    const intro = r.paths.playIntro().then(() => {
      done = true;
    });
    r.clock.run(3, 60);
    // Still holding: the door never faded, the progress sways between 1 - depth and 1.
    expect(r.layer.style.opacity).toBe('1');
    const sway = r.door.calls.slice(-120);
    expect(Math.min(...sway)).toBeGreaterThanOrEqual(1 - HOLD_SWAY.depth - 1e-9);
    expect(Math.min(...sway)).toBeLessThan(1 - HOLD_SWAY.depth / 2);
    expect(Math.max(...sway)).toBeLessThanOrEqual(1);
    expect(r.scene.poses).toHaveLength(0);
    expect(done).toBe(false);

    await r.resolveScene();
    // The scene gets the waiting camera and the dark levels at once.
    expect(r.scene.last()).toEqual(DROP_TOP);
    for (const l of ALL_LIGHTS) expect(r.scene.levels[l]).toBe(l.startsWith('house') ? 0.1 : 0);
    r.clock.frame(1 / 60);
    // Eases back to p = 1, then the rest of the intro: (end - hold) + reveal + return.
    r.clock.run(HOLD_SWAY.returnS + (FRONTDOOR_BEATS.end - FRONTDOOR_BEATS.hold) + 3.05, 60);
    await intro;
    expect(done).toBe(true);
    expect(r.scene.last()).toEqual(r.paths.endPose('reveal'));
    for (const l of ALL_LIGHTS) expect(r.scene.levels[l]).toBe(1);
  });

  it('a scene that is ready before hold never holds', async () => {
    const r = await rig({ sceneReady: false });
    void r.paths.playIntro();
    r.clock.run(0.5, 60);
    await r.resolveScene();
    r.clock.run(FRONTDOOR_BEATS.end - 0.5 + 0.02, 60);
    expect(r.layer.style.opacity).toBe('0');
  });

  it('a rejected scene during the hold settles playIntro within one frame, no unhandled rejection', async () => {
    const r = await rig({ sceneReady: false });
    let settled = false;
    const intro = r.paths.playIntro().finally(() => {
      settled = true;
    });
    r.clock.run(1.5, 60);
    await r.rejectScene();
    expect(settled).toBe(true);
    await intro;
    expect(r.clock.listeners()).toBe(0);
    await flush();
    expect(unhandled).toHaveLength(0);
  });

  it('a scene rejected before the make: playIntro settles at once and nothing is unhandled', async () => {
    const r = await rig({ sceneReady: false });
    await r.rejectScene();
    let settled = false;
    const intro = r.paths.playIntro().finally(() => {
      settled = true;
    });
    await flush();
    expect(settled).toBe(true);
    await intro;
    expect(r.clock.listeners()).toBe(0);
    expect(unhandled).toHaveLength(0);
  });
});
