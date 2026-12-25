import { describe, expect, it } from 'vitest';
import { createFeel, FEEL } from '../../src/shot/feel';

const shakeLen = (s: { shakeX: number; shakeY: number }) => Math.hypot(s.shakeX, s.shakeY);

describe('feel: shake', () => {
  it('stays within 6 px and is gone 200 ms after the last hit', () => {
    const f = createFeel({ reducedMotion: false });
    f.addTrauma(1, 0);
    f.addTrauma(1, 30); // two hits 30 ms apart (game-feel verify step)
    let peak = 0;
    for (let t = 30; t <= 230; t += 1) {
      const s = f.sample(t);
      peak = Math.max(peak, shakeLen(s));
      expect(shakeLen(s)).toBeLessThanOrEqual(FEEL.maxShakePx + 1e-9);
    }
    expect(peak).toBeGreaterThan(2);
    expect(shakeLen(f.sample(230))).toBe(0);
    expect(f.sample(231)).toMatchObject({ shakeX: 0, shakeY: 0 });
  });
  it('the contact trauma values shake less than the cap', () => {
    for (const amount of [FEEL.trauma.miss, FEEL.trauma.rimIn]) {
      const f = createFeel({ reducedMotion: false });
      f.addTrauma(amount, 0);
      let peak = 0;
      for (let t = 0; t <= 250; t++) peak = Math.max(peak, shakeLen(f.sample(t)));
      expect(peak).toBeLessThan(FEEL.maxShakePx * amount * amount + 1e-9);
      expect(f.busy(250)).toBe(false);
    }
  });
  it('is smooth, not static: neighbouring frames stay close', () => {
    const f = createFeel({ reducedMotion: false });
    f.addTrauma(1, 0);
    let prev = f.sample(0);
    for (let t = 4; t < 150; t += 4) {
      const s = f.sample(t);
      expect(Math.hypot(s.shakeX - prev.shakeX, s.shakeY - prev.shakeY)).toBeLessThan(FEEL.maxShakePx);
      prev = s;
    }
  });
});

describe('feel: flash', () => {
  it('never starts more than 3 flashes in any 1 s window', () => {
    const f = createFeel({ reducedMotion: false });
    const starts: number[] = [];
    for (let t = 0; t < 5000; t += 16) if (f.flash(t)) starts.push(t);
    for (const s of starts) expect(starts.filter((x) => x >= s && x < s + 1000).length).toBeLessThanOrEqual(3);
    expect(starts.length).toBeGreaterThan(5);
  });
  it('rises and falls back to 0 within its duration', () => {
    const f = createFeel({ reducedMotion: false });
    expect(f.flash(100)).toBe(true);
    expect(f.sample(100 + FEEL.flashMs / 2).flash).toBeCloseTo(1, 5);
    expect(f.sample(101 + FEEL.flashMs).flash).toBe(0);
  });
});

describe('feel: springs', () => {
  it('the net snaps past rest, then settles to exactly 0', () => {
    const f = createFeel({ reducedMotion: false });
    f.kickNet(1.6, 0.2, 0);
    let max = 0;
    let min = 0;
    for (let t = 0; t <= 3000; t += 16) {
      const s = f.sample(t);
      max = Math.max(max, s.netStretch);
      min = Math.min(min, s.netStretch);
    }
    expect(max).toBeGreaterThan(0.05);
    expect(min).toBeLessThan(0); // overshoot: a spring, not a plain ease
    expect(f.sample(3000).netStretch).toBe(0);
    expect(f.busy(3000)).toBe(false);
  });
  it('the rim wobble settles quickly and does not depend on frame rate', () => {
    const a = createFeel({ reducedMotion: false });
    const b = createFeel({ reducedMotion: false });
    a.kickRim(0.9, 0);
    b.kickRim(0.9, 0);
    for (let t = 0; t <= 200; t += 1000 / 30) a.sample(t);
    for (let t = 0; t <= 200; t += 1000 / 144) b.sample(t);
    expect(a.sample(200).rimDip).toBeCloseTo(b.sample(200).rimDip, 2);
    for (let t = 200; t <= 1500; t += 16) a.sample(t);
    expect(a.sample(1500).rimDip).toBe(0);
  });
});

describe('feel: reduced motion', () => {
  it('gives no shake and no flash', () => {
    const f = createFeel({ reducedMotion: true });
    f.addTrauma(1, 0);
    expect(f.flash(0)).toBe(false);
    for (let t = 0; t < 300; t += 8) expect(f.sample(t)).toMatchObject({ shakeX: 0, shakeY: 0, flash: 0 });
  });
  it('still lets the net settle, so the outcome reads', () => {
    const f = createFeel({ reducedMotion: true });
    f.kickNet(1.6, 0, 0);
    expect(f.sample(100).netStretch).toBeGreaterThan(0);
  });
});
