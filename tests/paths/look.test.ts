// M3-L lane C: the reveal's light order (banks, then ribbons, then crowd), the early tilt, the end
// frame's contents, and the ball-size match at the crossfade.
import { describe, expect, it } from 'vitest';
import { buildFrontdoor, CROSSFADE_S, FRONTDOOR_BEATS } from '../../src/paths/frontdoor';
import { BALL } from '../../src/paths/poses';
import { buildReveal, REVEAL_BEATS } from '../../src/paths/reveal';
import { poseOf, type PathState } from '../../src/paths/track';
import { DOOR } from '../../src/shot/arc';
import { followBall, followCamera, project } from '../../src/shot/view';
import { inFrame, ndc, pitchDeg } from './support';

const SIZES = [
  [1280, 800],
  [390, 844],
] as const;
const HOUSE = ['house1', 'house2', 'house3', 'house4'] as const;

/** Ribbon level from the house levels (spec Lane S: smoothstep(0.9, 1, min(house:1..4))). */
function ribbons(s: PathState): number {
  const x = Math.min(1, Math.max(0, (Math.min(...HOUSE.map((h) => s[h])) - 0.9) / 0.1));
  return x * x * (3 - 2 * x);
}

/** The reveal state every 1 ms. */
function samples(reducedMotion: boolean): Array<{ t: number; s: PathState }> {
  const { tl, state } = buildReveal(reducedMotion);
  const out: Array<{ t: number; s: PathState }> = [];
  for (let ms = 0; ms <= REVEAL_BEATS.end * 1000; ms++) {
    tl.time(ms / 1000);
    out.push({ t: ms / 1000, s: { ...state } });
  }
  return out;
}

describe.each([false, true])('reveal light order (reducedMotion=%s)', (reducedMotion) => {
  const all = samples(reducedMotion);
  const at = (label: keyof typeof REVEAL_BEATS): PathState => {
    const { tl, state } = buildReveal(reducedMotion);
    tl.time(REVEAL_BEATS[label]);
    return { ...state };
  };

  it('banks start in the order 1, 2, 3, 4, 0.15 s apart', () => {
    const starts = HOUSE.map((h) => all.find(({ s }) => s[h] > 0.1 + 1e-6)!.t);
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeCloseTo(0.15, 2);
    expect(starts[0]).toBeCloseTo(REVEAL_BEATS.house, 2);
  });

  it('the crowd leaves 0 only once every bank is >= 0.99 and the ribbons are >= 0.9', () => {
    const first = all.find(({ s }) => s.crowd > 0)!;
    for (const h of HOUSE) expect(first.s[h]).toBeGreaterThanOrEqual(0.99);
    expect(ribbons(first.s)).toBeGreaterThanOrEqual(0.9);
  });

  it('house and crowd levels only rise during the reveal', () => {
    for (let i = 1; i < all.length; i++) {
      for (const ch of [...HOUSE, 'crowd'] as const) expect(all[i]!.s[ch]).toBeGreaterThanOrEqual(all[i - 1]!.s[ch] - 1e-12);
    }
  });

  it('crowd: empty at dark, house and jumbotron, part full at rafters, a full house at end', () => {
    for (const l of ['dark', 'house', 'jumbotron'] as const) expect(at(l).crowd).toBe(0);
    expect(at('rafters').crowd).toBeGreaterThan(0.1);
    expect(at('rafters').crowd).toBeLessThan(0.9);
    expect(at('end').crowd).toBe(1);
  });

  it('banks and ribbons are off at dark and house (lamps follow (level - 0.1) / 0.9)', () => {
    for (const l of ['dark', 'house'] as const) {
      for (const h of HOUSE) expect(at(l)[h]).toBeCloseTo(0.1, 9);
      expect(ribbons(at(l))).toBe(0);
    }
  });
});

describe('tilt', () => {
  it('the camera is on the ball at dark and looking up while the banks come on', () => {
    const { tl, state } = buildReveal(false);
    tl.time(REVEAL_BEATS.dark);
    expect(pitchDeg(poseOf(state))).toBeLessThan(-20);
    expect(inFrame(poseOf(state), 1280 / 800, [BALL])).toBe(true);
    // Level by the time bank 3 starts, well up by the jumbotron beat, and up at rafters.
    tl.time(REVEAL_BEATS.house + 0.4);
    expect(pitchDeg(poseOf(state))).toBeGreaterThan(-5);
    for (const l of ['jumbotron', 'rafters'] as const) {
      tl.time(REVEAL_BEATS[l]);
      expect(pitchDeg(poseOf(state))).toBeGreaterThan(15);
    }
  });
});

describe('ball match at the crossfade', () => {
  const { tl, state } = buildFrontdoor(false);
  tl.time(FRONTDOOR_BEATS.crossfade + CROSSFADE_S / 2);
  const pose = poseOf(state);

  it.each(SIZES)('at %ix%i the 3D ball is within 15%% of the door ball, both near the centre', (w, h) => {
    const cam = followCamera(1, w, h);
    const door = project(cam, followBall(1))!;
    const doorPx = 2 * DOOR.ballRadius * door.scale;
    const d = Math.hypot(BALL.x - pose.position.x, BALL.y - pose.position.y, BALL.z - pose.position.z);
    const r = 0.12; // the 3D ball (src/scene/arena.ts)
    const px = (2 * r * (h / 2)) / (d * Math.tan((pose.fov * Math.PI) / 360));
    expect(Math.abs(px - doorPx) / doorPx).toBeLessThan(0.15);
    expect(Math.abs(door.x - w / 2)).toBeLessThan(w * 0.05);
    const q = ndc(pose, w / h, BALL);
    expect(Math.abs(q.x)).toBeLessThan(0.05);
    expect(Math.abs(q.y)).toBeLessThan(0.05);
  });
});
