import { describe, expect, it } from 'vitest';
import { aimArc, buildFlight, DOOR, flightAt, idealArc, segmentAt, type Flight, type Vec3 } from '../../src/shot/arc';
import { decideShot } from '../../src/shot/outcome';
import { rng } from './shot-players';

const STEP = 1 / 240;
const horiz = (p: Vec3) => Math.hypot(p.x - DOOR.rim.x, p.z - DOOR.rim.z);

/** Horizontal distances from the rim centre where the ball falls through rim height. */
function rimCrossings(f: Flight): number[] {
  const out: number[] = [];
  let prev = flightAt(f, 0);
  for (let t = STEP; t <= f.duration + 1e-9; t += STEP) {
    const p = flightAt(f, t);
    if (prev.y >= DOOR.rim.y && p.y < DOOR.rim.y) {
      const k = (prev.y - DOOR.rim.y) / (prev.y - p.y);
      out.push(Math.hypot(prev.x + (p.x - prev.x) * k - DOOR.rim.x, prev.z + (p.z - prev.z) * k - DOOR.rim.z));
    }
    prev = p;
  }
  return out;
}

const gestures = (() => {
  const next = rng(42);
  return Array.from({ length: 120 }, () => ({ angle: (next() - 0.5) * 2.2, power: next() }));
})();

describe('arc: ballistic', () => {
  it('has a constant second difference inside every segment (constant gravity)', () => {
    for (const result of ['swish', 'rim-in', 'miss'] as const) {
      const f = buildFlight({ angle: 0.3, power: 0.4 }, { result, assisted: false });
      for (const s of f.segments) {
        const h = (s.t1 - s.t0) / 20;
        for (let i = 1; i < 19; i++) {
          const [a, b, c] = [0, 1, 2].map((k) => segmentAt(s, s.t0 + (i + k - 1) * h)) as [Vec3, Vec3, Vec3];
          expect(a.y - 2 * b.y + c.y).toBeCloseTo(-DOOR.gravity * h * h, 9);
          expect(a.x - 2 * b.x + c.x).toBeCloseTo(0, 9);
          expect(a.z - 2 * b.z + c.z).toBeCloseTo(0, 9);
        }
      }
    }
  });
  it('chains segments without jumps and starts in the hands', () => {
    for (const result of ['swish', 'rim-in', 'miss'] as const) {
      const f = buildFlight({ angle: -0.4, power: 0.8 }, { result, assisted: false });
      expect(flightAt(f, 0)).toEqual(DOOR.release);
      for (let i = 1; i < f.segments.length; i++) {
        const prev = f.segments[i - 1]!;
        const cur = f.segments[i]!;
        expect(cur.t0).toBeCloseTo(prev.t1, 12);
        const a = segmentAt(prev, prev.t1);
        const b = segmentAt(cur, cur.t0);
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-9);
      }
    }
  });
});

describe('arc: makes and misses', () => {
  it('makes fall through the rim centre, and drop through the net after landing', () => {
    for (const g of gestures) {
      for (const result of ['swish', 'rim-in'] as const) {
        const f = buildFlight(g, { result, assisted: false });
        const cross = rimCrossings(f);
        expect(Math.min(...cross)).toBeLessThan(0.02);
        expect(f.madeAt).not.toBeNull();
        expect(f.madeAt!).toBeGreaterThan(f.landedAt);
        expect(flightAt(f, f.madeAt!).y).toBeCloseTo(DOOR.rim.y - DOOR.netDepth, 6);
      }
    }
  });
  it('a swish lands on the net at the rim centre', () => {
    const f = buildFlight({ angle: 0, power: 0.55 }, { result: 'swish', assisted: false });
    expect(horiz(flightAt(f, f.landedAt))).toBeLessThan(1e-9);
    expect(flightAt(f, f.landedAt).y).toBeCloseTo(DOOR.rim.y, 9);
  });
  it('a rim-in touches the rim first', () => {
    for (const g of gestures) {
      const f = buildFlight(g, { result: 'rim-in', assisted: false });
      const c = flightAt(f, f.landedAt);
      expect(horiz(c)).toBeGreaterThan(DOOR.rimRadius * 0.8);
      expect(horiz(c)).toBeLessThan(DOOR.rimRadius + DOOR.ballRadius);
      expect(Math.abs(c.y - DOOR.rim.y)).toBeLessThan(DOOR.ballRadius);
    }
  });
  it('misses touch the rim, never fall through it, and come back to the hands', () => {
    for (const g of gestures) {
      const f = buildFlight(g, { result: 'miss', assisted: false });
      expect(f.madeAt).toBeNull();
      const c = flightAt(f, f.landedAt);
      expect(horiz(c)).toBeGreaterThanOrEqual(DOOR.rimRadius);
      for (const d of rimCrossings(f)) expect(d).toBeGreaterThan(DOOR.rimRadius);
      const end = flightAt(f, f.duration);
      expect(Math.hypot(end.x - DOOR.release.x, end.y - DOOR.release.y, end.z - DOOR.release.z)).toBeLessThan(1e-9);
      // Never behind the backboard.
      for (let t = 0; t <= f.duration; t += STEP) expect(flightAt(f, t).z).toBeLessThan(DOOR.boardZ - DOOR.ballRadius);
    }
  });
  it('a short release clanks the front rim; a pulled release clanks its own side', () => {
    const short = buildFlight({ angle: 0, power: 0.05 }, decideShot({ angle: 0, power: 0.05 }, 0));
    expect(short.result).toBe('miss');
    expect(short.contact.z).toBeLessThan(DOOR.rim.z);
    const left = buildFlight({ angle: -0.9, power: 0.55 }, { result: 'miss', assisted: false });
    expect(left.contact.x).toBeLessThan(0);
  });
  it('is deterministic', () => {
    for (const g of gestures.slice(0, 20)) {
      const o = decideShot(g, 0);
      expect(buildFlight(g, o)).toEqual(buildFlight({ ...g }, o));
    }
  });
});

describe('arc: aim preview and ghost', () => {
  it('the dotted arc rises from the hands and leans with the angle', () => {
    const pts = aimArc({ angle: 0.3, power: 0.55 });
    expect(pts.length).toBe(14);
    expect(pts[0]!.y).toBeGreaterThan(DOOR.release.y);
    expect(pts[pts.length - 1]!.x).toBeGreaterThan(0);
    expect(aimArc({ angle: -0.3, power: 0.55 }).at(-1)!.x).toBeLessThan(0);
  });
  it('the ghost arc ends in the rim centre', () => {
    const g = idealArc();
    expect(horiz(g.at(-1)!)).toBeLessThan(1e-9);
    expect(g.at(-1)!.y).toBeCloseTo(DOOR.rim.y, 9);
  });
});
