import { describe, expect, it } from 'vitest';
import { chooseTier, TIER_SETTINGS, type TierSignals } from '../../src/scene/quality';

const desktop: TierSignals = { hardwareConcurrency: 12, deviceMemory: 8, devicePixelRatio: 2, coarsePointer: false, screenShortSide: 900 };

describe('chooseTier', () => {
  it('picks high on a strong desktop', () => expect(chooseTier(desktop)).toBe('high'));
  it('treats unknown memory as capable (Safari, Firefox)', () =>
    expect(chooseTier({ ...desktop, deviceMemory: undefined })).toBe('high'));
  it('picks medium for a mid laptop', () => expect(chooseTier({ ...desktop, hardwareConcurrency: 4 })).toBe('medium'));
  it('picks medium for 4 GB desktops', () => expect(chooseTier({ ...desktop, deviceMemory: 4 })).toBe('medium'));
  it('picks medium for a tablet', () =>
    expect(chooseTier({ ...desktop, coarsePointer: true, screenShortSide: 820 })).toBe('medium'));
  it('picks low for a phone', () =>
    expect(chooseTier({ ...desktop, coarsePointer: true, screenShortSide: 390, hardwareConcurrency: 6 })).toBe('low'));
  it('picks low for 2 GB or 2 cores', () => {
    expect(chooseTier({ ...desktop, deviceMemory: 2 })).toBe('low');
    expect(chooseTier({ ...desktop, hardwareConcurrency: 2 })).toBe('low');
  });
  it('lets ?quality override every band', () => {
    expect(chooseTier(desktop, '?quality=low')).toBe('low');
    expect(chooseTier({ ...desktop, deviceMemory: 2 }, '?quality=high')).toBe('high');
    expect(chooseTier(desktop, '?forceWebGL=1&quality=medium')).toBe('medium');
  });
  it('ignores junk values', () => {
    expect(chooseTier(desktop, '?quality=ultra')).toBe('high');
    expect(chooseTier(desktop, '?quality=')).toBe('high');
    expect(chooseTier(desktop, '?quality=HIGH')).toBe('high');
    expect(chooseTier({ ...desktop, deviceMemory: 2 }, '?quality=__proto__')).toBe('low');
  });
});

describe('TIER_SETTINGS', () => {
  it('low has DPR <= 1.5, no shadows, no bloom', () =>
    expect(TIER_SETTINGS.low).toEqual({ dprCap: 1.5, shadowMapSize: 0, bloom: false }));
  it('medium has one 1024 shadow map and no bloom', () => {
    expect(TIER_SETTINGS.medium.dprCap).toBeLessThanOrEqual(1.75);
    expect(TIER_SETTINGS.medium.shadowMapSize).toBe(1024);
    expect(TIER_SETTINGS.medium.bloom).toBe(false);
  });
  it('high has a 2048 shadow map and bloom', () => {
    expect(TIER_SETTINGS.high.dprCap).toBeLessThanOrEqual(2);
    expect(TIER_SETTINGS.high.shadowMapSize).toBe(2048);
    expect(TIER_SETTINGS.high.bloom).toBe(true);
  });
});
