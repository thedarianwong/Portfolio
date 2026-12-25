// skipToEnd at every beat of both paths lands exactly on endPose('reveal') with every light at 1.
import { describe, expect, it } from 'vitest';
import { FRONTDOOR_BEATS } from '../../src/paths/frontdoor';
import { DROP_LAND, DROP_TOP } from '../../src/paths/poses';
import { REVEAL_BEATS } from '../../src/paths/reveal';
import { ALL_LIGHTS, distance, rig, viewAngleDeg } from './support';

const FD_END = FRONTDOOR_BEATS.end;
const beats: Array<[string, number]> = [
  ...Object.entries(FRONTDOOR_BEATS).map(([l, t]) => [`frontdoor:${l}`, t] as [string, number]),
  ...Object.entries(REVEAL_BEATS).map(([l, t]) => [`reveal:${l}`, FD_END + t] as [string, number]),
];

describe.each([false, true])('skip (reducedMotion=%s)', (reducedMotion) => {
  it.each(beats)('skipToEnd at %s ends the intro on the court end frame, all lit', async (_name, at) => {
    const r = await rig({ reducedMotion });
    let done = false;
    const intro = r.paths.playIntro().then(() => {
      done = true;
    });
    // 120 fps frames up to just past the beat.
    r.clock.run(Math.max(0, at - 1 / 240), 120);
    r.paths.skipToEnd();
    await intro;
    expect(done).toBe(true);
    expect(r.scene.last()).toEqual(r.paths.endPose('reveal'));
    for (const l of ALL_LIGHTS) expect(r.scene.levels[l]).toBe(1);
    expect(r.layer.style.opacity).toBe('0');
    // Idle after the end: no ticker listener, nothing else sent to the scene.
    expect(r.clock.listeners()).toBe(0);
    const n = r.scene.poses.length;
    r.clock.run(0.5);
    expect(r.scene.poses.length).toBe(n);
  });
});

describe('the intro played through', () => {
  it('ends on reveal end exactly, all lit, then goes idle; about 4.6 s', async () => {
    const r = await rig();
    let doneAt = -1;
    let t = 0;
    const intro = r.paths.playIntro().then(() => {
      doneAt = t;
    });
    for (let i = 0; i < 6 * 60 && doneAt < 0; i++) {
      r.clock.frame(1 / 60);
      t += 1 / 60;
      await Promise.resolve();
    }
    await intro;
    expect(doneAt).toBeGreaterThan(4.5);
    expect(doneAt).toBeLessThan(4.7);
    expect(r.scene.last()).toEqual(r.paths.endPose('reveal'));
    for (const l of ALL_LIGHTS) expect(r.scene.levels[l]).toBe(1);
    expect(r.clock.listeners()).toBe(0);
  });

  it('drives the lights dark on the first frame and the door through 0 -> 1', async () => {
    const r = await rig();
    void r.paths.playIntro();
    for (const l of ALL_LIGHTS) expect(r.scene.levels[l]).toBe(l.startsWith('house') ? 0.1 : 0);
    expect(distance(r.scene.last(), DROP_TOP)).toBe(0);
    r.clock.run(FRONTDOOR_BEATS.hold, 60);
    expect(r.door.calls[0]).toBe(0);
    expect(r.door.calls.at(-1)).toBeCloseTo(1, 3);
    // Monotonic through the net: no sway when the scene is already there.
    for (let i = 1; i < r.door.calls.length; i++) expect(r.door.calls[i]).toBeGreaterThanOrEqual(r.door.calls[i - 1]! - 1e-12);
  });

  it('hands from the follow-through to the reveal without a jump', async () => {
    const r = await rig();
    void r.paths.playIntro();
    r.clock.run(FD_END - 0.05, 120);
    const start = r.scene.poses.length - 1;
    r.clock.run(0.1, 120);
    const poses = r.scene.poses.slice(start);
    expect(distance(poses[0]!, DROP_LAND)).toBeLessThan(0.06);
    for (let i = 1; i < poses.length; i++) {
      expect(distance(poses[i]!, poses[i - 1]!)).toBeLessThan(0.01);
      expect(viewAngleDeg(poses[i]!, poses[i - 1]!)).toBeLessThan(0.3);
    }
  });

  it('the camera eases frame to frame: no step bigger than the move allows', async () => {
    const r = await rig();
    void r.paths.playIntro();
    const start = r.scene.poses.length;
    r.clock.run(4.5, 60);
    const poses = r.scene.poses.slice(start);
    for (let i = 1; i < poses.length; i++) {
      // At 60 fps the fastest beat (the fall, about 10 m/s at impact) stays under 0.2 m and 2.5 deg a frame.
      expect(distance(poses[i]!, poses[i - 1]!)).toBeLessThan(0.2);
      expect(viewAngleDeg(poses[i]!, poses[i - 1]!)).toBeLessThan(2.5);
    }
  });

  it('skip with nothing playing does nothing', async () => {
    const r = await rig();
    r.paths.skipToEnd();
    expect(r.scene.poses).toHaveLength(0);
  });

  it('play(frontdoor) alone ends on the drop pose; a room plays straight to its end frame', async () => {
    const r = await rig();
    const p = r.paths.play('frontdoor');
    r.clock.run(2);
    await p;
    expect(r.scene.last()).toEqual(r.paths.endPose('frontdoor'));
    await r.paths.play('press');
    expect(r.scene.last()).toEqual(r.paths.endPose('press'));
  });
});
