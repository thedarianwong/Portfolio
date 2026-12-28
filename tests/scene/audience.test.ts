// The courtside audience: where chairs stand, who sits in them, and the budgets.
import { describe, expect, it } from 'vitest';
import { CLOTH_TONES, HAIR_TONES, SEATS_PER_TIER, SKIN_TONES, WALK_CLEAR, audienceSeats, walkDistance } from '../../src/scene/courtAudience';
import { FLOOR, TUNNELS, inGap } from '../../src/scene/courtLayout';

const TIERS = ['low', 'medium', 'high'] as const;

describe('courtside audience', () => {
  it.each(TIERS)('%s: the chairs stay within the tier budget and nearly all are taken', (tier) => {
    const seats = audienceSeats(tier);
    expect(seats.length).toBe(SEATS_PER_TIER[tier]);
    expect(seats.filter((s) => s.person).length / seats.length).toBeGreaterThan(0.88);
  });

  it.each(TIERS)('%s: off the playing floor, 1 m clear of every walk, out of the tunnels\' gaps', (tier) => {
    for (const s of audienceSeats(tier)) {
      expect(Math.abs(s.x) < FLOOR.width / 2 && Math.abs(s.z) < FLOOR.length / 2).toBe(false);
      expect(walkDistance(s.x, s.z)).toBeGreaterThanOrEqual(WALK_CLEAR);
      expect(WALK_CLEAR).toBeGreaterThanOrEqual(1);
      expect(inGap(s.x, s.z)).toBe(false);
    }
  });

  it('no two chairs overlap', () => {
    const seats = audienceSeats('high');
    for (let i = 0; i < seats.length; i++) for (let j = i + 1; j < seats.length; j++) expect(Math.hypot(seats[i]!.x - seats[j]!.x, seats[i]!.z - seats[j]!.z)).toBeGreaterThan(0.5);
  });

  it('the low tier keeps every zone; the zones are the side opposite the benches, behind both hoops and beside the mouths', () => {
    const seats = audienceSeats('low');
    for (const zone of ['side', 'hoop', 'mouth'] as const) expect(seats.some((s) => s.zone === zone)).toBe(true);
    expect(seats.filter((s) => s.zone === 'side').every((s) => s.x < 0)).toBe(true);
    expect(seats.some((s) => s.zone === 'hoop' && s.z > 0)).toBe(true);
    expect(seats.some((s) => s.zone === 'hoop' && s.z < 0)).toBe(true);
    for (const t of TUNNELS) expect(seats.some((s) => s.zone === 'mouth' && Math.hypot(s.x - t.x, s.z - t.z) < 9)).toBe(true);
  });

  it('every chair looks toward the court and people differ in skin, hair and clothes', () => {
    const seats = audienceSeats('high');
    for (const s of seats) {
      // The model faces -z: after the yaw it points at (-sin, -cos); that must point at the middle of the court side, not away from it.
      const fx = -Math.sin(s.yaw);
      const fz = -Math.cos(s.yaw);
      expect(fx * -s.x + fz * -s.z).toBeGreaterThan(0);
    }
    const people = seats.flatMap((s) => (s.person ? [s.person] : []));
    expect(new Set(people.map((p) => p.skin)).size).toBeGreaterThan(3);
    expect(new Set(people.map((p) => p.hair)).size).toBeGreaterThan(3);
    expect(new Set(people.map((p) => p.cloth)).size).toBeGreaterThan(6);
    expect(new Set(people.map((p) => p.variant)).size).toBe(4);
    for (const p of people) {
      expect(SKIN_TONES).toContain(p.skin);
      expect(HAIR_TONES).toContain(p.hair);
      expect(CLOTH_TONES).toContain(p.cloth);
    }
  });

  it('a prefix of the high order is the lower tiers (the same chairs, so a tier change only counts)', () => {
    const high = audienceSeats('high');
    const low = audienceSeats('low');
    low.forEach((s, i) => expect([s.x, s.z]).toEqual([high[i]!.x, high[i]!.z]));
  });
});
