// The harness frame monitor counts only frames since the latest playIntro(), however it is called,
// and the wrapped PathApi passes every other call straight through.
import { describe, expect, it, vi } from 'vitest';
import { createFrameMonitor, withIntroReset } from '../../src/paths/frameMonitor';
import type { CameraPose, PathApi } from '../../src/types';

const fakePaths = (): PathApi => ({
  play: vi.fn(() => Promise.resolve()),
  playIntro: vi.fn(() => Promise.resolve()),
  seek: vi.fn(),
  skipToEnd: vi.fn(), turnTo: vi.fn(async () => undefined),
  back: vi.fn(() => Promise.resolve()),
  endPose: vi.fn((): CameraPose => ({ position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -1 }, fov: 50 })),
  labels: vi.fn(() => ['end']),
});

describe('frame monitor', () => {
  it('tracks the longest frame and starts fresh after reset', () => {
    const m = createFrameMonitor();
    for (const t of [1000, 1016, 1232, 1248]) m.sample(t); // a 216 ms page-load stall
    expect(m.max()).toBe(216);
    m.reset();
    expect(m.max()).toBe(0);
    m.sample(5000); // first sample after reset only sets the baseline
    expect(m.max()).toBe(0);
    m.sample(5017);
    expect(m.max()).toBe(17);
  });

  it('every playIntro() on the wrapped paths resets it, not only the harness button', async () => {
    const m = createFrameMonitor();
    const inner = fakePaths();
    const paths = withIntroReset(inner, m);
    for (const t of [100, 116, 400]) m.sample(t);
    expect(m.max()).toBe(284);
    await paths.playIntro();
    expect(inner.playIntro).toHaveBeenCalledTimes(1);
    expect(m.max()).toBe(0);
    for (const t of [500, 517, 533]) m.sample(t);
    expect(m.max()).toBe(17);
    // A second intro starts over again.
    m.sample(800);
    expect(m.max()).toBe(267);
    void paths.playIntro();
    expect(m.max()).toBe(0);
  });

  it('passes every other PathApi call through unchanged', () => {
    const m = createFrameMonitor();
    const inner = fakePaths();
    const paths = withIntroReset(inner, m);
    m.sample(100);
    m.sample(140);
    paths.seek('reveal', 'end');
    paths.skipToEnd();
    void paths.play('reveal');
    expect(paths.labels('reveal')).toEqual(['end']);
    paths.endPose('reveal');
    expect(inner.seek).toHaveBeenCalledWith('reveal', 'end');
    expect(inner.skipToEnd).toHaveBeenCalledTimes(1);
    expect(inner.play).toHaveBeenCalledWith('reveal');
    expect(inner.endPose).toHaveBeenCalledWith('reveal');
    expect(inner.playIntro).not.toHaveBeenCalled();
    expect(m.max()).toBe(40);
  });
});
