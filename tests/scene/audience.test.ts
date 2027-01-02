// The courtside audience: where chairs stand, who sits in them, and the budgets.
import { describe, expect, it } from 'vitest';
import { CLOTH_TONES, HAIR_TONES, SEATS_PER_TIER, SKIN_TONES, WALK_CLEAR, audienceSeats, walkDistance } from '../../src/scene/courtAudience';
import {
  aboveSign, CUT, FLOOR, HOOP, HOOP_SIGHT, LOWER, TUNNELS, inCut, inCutAisle, inGap, ovalAt, rowCutLimit, rowR, rowTread,
} from '../../src/scene/courtLayout';
import { HEAD_ABOVE, courtSolids, partlyCovered, sightBlocker } from '../../src/scene/courtSight';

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

describe('sight lines: everyone sees the ball and centre court', () => {
  const solids = courtSolids();

  it('the checker works: a head right behind a hoop\'s stand is blocked, one beside it and one in front of a wall are not', () => {
    expect(sightBlocker(0, HEAD_ABOVE, HOOP.baseline + 1.4, solids)).toMatch(/hoop/);
    expect(sightBlocker(1.2, HEAD_ABOVE, HOOP.baseline + 1.4, solids)).toBeNull();
    // Behind a tunnel's face the opening and the corridor see nothing of the court.
    const t = TUNNELS[0]!;
    const d = { x: Math.sin((t.heading * Math.PI) / 180), z: -Math.cos((t.heading * Math.PI) / 180) };
    expect(sightBlocker(t.x + d.x * (CUT.face + 1), 1.2, t.z + d.z * (CUT.face + 1), solids)).toContain('face');
  });

  it.each(TIERS)('%s: every courtside chair has a clear line to the ball\'s spot and to centre court', (tier) => {
    for (const s of audienceSeats(tier)) expect(sightBlocker(s.x, HEAD_ABOVE + 0.05, s.z, solids), `chair at ${s.x.toFixed(2)}, ${s.z.toFixed(2)} (${s.zone})`).toBeNull();
  });

  it('every seat of the lower bowl, all its rows (0.52 m apart, outside the cuts and the empty strip behind the hoops) has a clear line', () => {
    let counted = 0;
    for (let i = 0; i < HOOP_SIGHT.rows; i++) {
      const r = rowR(LOWER, i) + 0.5;
      const limit = rowCutLimit(LOWER, i);
      for (let deg = -180; deg < 180; deg += 0.4) {
        const o = ovalAt(r, deg);
        if (inCut(o.x, o.z, limit, 0.35) || inCutAisle(o.x, o.z, 0.3) || aboveSign(o.x, o.z, i, 0.3)) continue;
        if (Math.abs(o.x) < HOOP_SIGHT.halfX && Math.abs(o.z) > HOOP_SIGHT.minZ) continue; // left empty: the stand would be in their way
        counted++;
        expect(sightBlocker(o.x, rowTread(LOWER, i) + HEAD_ABOVE, o.z, solids), `row ${i} at ${deg} degrees`).toBeNull();
      }
    }
    expect(counted).toBeGreaterThan(900);
  });

  it('the strip left empty behind each hoop is the pad plus a seat each side, and a seat just outside it sees both targets', () => {
    for (const sz of [-1, 1]) {
      const o = ovalAt(rowR(LOWER, 0) + 0.5, sz > 0 ? 180 : 0);
      expect(Math.abs(o.z)).toBeGreaterThan(HOOP_SIGHT.minZ);
      expect(sightBlocker(HOOP_SIGHT.halfX, rowTread(LOWER, 0) + HEAD_ABOVE, o.z, solids)).toBeNull();
    }
    expect(HOOP_SIGHT.halfX).toBeCloseTo(0.4 + 0.5 + 0.25, 2);
  });
});

describe('nobody is half hidden from the five stops', () => {
  const solids = courtSolids();

  it('the checker works: a person right behind a tunnel\'s wall top is half covered, one in the open is not', () => {
    // From the standing spot, a chair 0.3 m behind the front of a cut's wall, to its side, has part of its body covered by the wall.
    const t = TUNNELS[2]!;
    const d = { x: Math.sin((t.heading * Math.PI) / 180), z: -Math.cos((t.heading * Math.PI) / 180) };
    const p = { x: t.x + d.z * -2.9 + d.x * 1.0, z: t.z + d.x * -2.9 + d.z * 1.0 };
    expect(partlyCovered(p.x, 0.6, 1.35, p.z, solids) ?? partlyCovered(p.x + 0.2, 0.2, 1.0, p.z, solids)).not.toBeNull();
    expect(partlyCovered(0, 0.6, 1.35, 5, solids)).toBeNull();
  });

  it.each(TIERS)('%s: every floor chair and person is whole from the waist up at every stop', (tier) => {
    for (const s of audienceSeats(tier)) expect(partlyCovered(s.x, 0.6, 1.35, s.z, solids), `chair at ${s.x.toFixed(2)}, ${s.z.toFixed(2)} (${s.zone})`).toBeNull();
  });

  it('every seat of the lower bowl (0.52 m apart, outside the cuts, their aisles, the strip above each sign and behind the hoops) is whole at every stop', () => {
    let counted = 0;
    for (let i = 0; i < LOWER.rows; i++) {
      const r = rowR(LOWER, i) + 0.5;
      const limit = rowCutLimit(LOWER, i);
      for (let deg = -180; deg < 180; deg += 0.4) {
        const o = ovalAt(r, deg);
        if (inCut(o.x, o.z, limit, 0.35) || inCutAisle(o.x, o.z, 0.3) || aboveSign(o.x, o.z, i, 0.3)) continue;
        if (i < HOOP_SIGHT.rows && Math.abs(o.x) < HOOP_SIGHT.halfX && Math.abs(o.z) > HOOP_SIGHT.minZ) continue;
        counted++;
        const hit = partlyCovered(o.x, rowTread(LOWER, i) + 0.3, rowTread(LOWER, i) + 0.9, o.z, solids);
        expect(hit, `row ${i} at ${deg.toFixed(1)} degrees (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`).toBeNull();
      }
    }
    expect(counted).toBeGreaterThan(3000);
  });

  it('the aisle beside each cut is 1.2 m wide and the row above the sign is empty', () => {
    const t = TUNNELS[2]!;
    const d = { x: Math.sin((t.heading * Math.PI) / 180), z: -Math.cos((t.heading * Math.PI) / 180) };
    const at = (across: number, along: number): { x: number; z: number } => ({ x: t.x + d.z * -across + d.x * along, z: t.z + d.x * across + d.z * along });
    const a = at(CUT.halfW + CUT.wall + 1.1, 2);
    const b = at(CUT.halfW + CUT.wall + 1.3, 2);
    expect(inCutAisle(a.x, a.z)).toBe(true);
    expect(inCutAisle(b.x, b.z)).toBe(false);
    const over = at(0, CUT.face + 0.8);
    expect(aboveSign(over.x, over.z, 6)).toBe(true);
    expect(aboveSign(over.x, over.z, 7)).toBe(false);
  });
});


describe('shirt colours', () => {
  const lab = (hex: number): [number, number, number] => {
    const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const [r, g, b] = [16, 8, 0].map((s) => lin(((hex >> s) & 255) / 255)) as [number, number, number];
    const [x, y, z] = [(r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, r * 0.2126 + g * 0.7152 + b * 0.0722, (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883];
    const f = (v: number): number => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
  };
  const deltaE = (a: number, b: number): number => Math.hypot(...(lab(a).map((v, i) => v - lab(b)[i]!) as [number, number, number]));
  it('no shirt is near any skin tone (CIE Lab distance of at least 18), so nobody looks shirtless', () => {
    for (const c of CLOTH_TONES) for (const s of SKIN_TONES) expect(deltaE(c, s), `${c.toString(16)} on ${s.toString(16)}`).toBeGreaterThanOrEqual(18);
  });
});
