// The follow-through after the make (PRD Storyboard 1.4): through the net on the 2D door, a hold
// until the court is ready, a crossfade over the dark 3D court, then the drop to eye height.
// The 3D camera waits at DROP_TOP under the opaque door until the crossfade.
import { COURT_POSE, DROP_LAND, DROP_TOP } from './poses';
import { createTrack, DARK, makeState, type Track } from './track';

/** Beat times in seconds. Without the hold the follow-through runs 1.58 s (spec: <= 1.6 s). */
export const FRONTDOOR_BEATS = {
  /** Hit-stop on the make: the door camera freezes for 0.10 s so the swish lands. */
  make: 0,
  /** followThrough 0 -> 1 over 0.70 s, power2.inOut. */
  'through-net': 0.1,
  /** A 0.06 s swish beat at p = 1; waits here (net sway) until the scene resolves. */
  hold: 0.8,
  /** Door layer opacity 1 -> 0 over 0.36 s, power2.inOut, over the dark court. */
  crossfade: 0.86,
  /** Crane down: fall 1.97 -> 1.55 m in 0.28 s (power2.in), settle to 1.60 m in 0.20 s (expo.out); lens 50 -> 58 deg and eyes 68.7 -> 40 deg below level over 0.48 s (power2.inOut). */
  drop: 1.1,
  end: 1.58,
} as const;

export const THROUGH_NET_S = 0.7;
export const CROSSFADE_S = 0.36;
export const FALL_S = 0.28;
export const SETTLE_S = 0.2;
/** The landing dips 5 cm under eye height and settles back: the weight of the drop. */
export const LAND_DIP_Y = 1.55;

/** Net sway while holding: door progress swings 1 <-> 0.94, 0.55 s each way, sine.inOut. */
export const HOLD_SWAY = { depth: 0.06, half: 0.55, ease: 'sine.inOut', returnS: 0.2, returnEase: 'power2.inOut' } as const;

export function buildFrontdoor(reducedMotion: boolean): Track {
  const b = FRONTDOOR_BEATS;
  // Reduced motion: no zoom through the net and no drop; the door fades over a still court.
  const start = reducedMotion ? COURT_POSE : DROP_TOP;
  const track = createTrack(makeState(start, { ...DARK, door: 0, doorOpacity: 1 }));
  for (const [name, at] of Object.entries(b)) if (name !== 'end') track.label(name, at);

  if (!reducedMotion) track.to(b['through-net'], { door: 1 }, THROUGH_NET_S, 'power2.inOut');
  track.to(b.crossfade, { doorOpacity: 0 }, CROSSFADE_S, 'power2.inOut');
  if (!reducedMotion) {
    // ADR-002's exit ease for the fall into the impact, expo.out for the settle.
    track.to(b.drop, { py: LAND_DIP_Y }, FALL_S, 'power2.in');
    track.to(b.drop + FALL_S, { py: DROP_LAND.position.y }, SETTLE_S, 'expo.out');
    track.to(b.drop, { fov: DROP_LAND.fov }, FALL_S + SETTLE_S, 'power2.inOut');
    // The eyes lift off the ball as the body lands, ready to look up at the banks.
    const t = DROP_LAND.target;
    track.to(b.drop, { tx: t.x, ty: t.y, tz: t.z }, FALL_S + SETTLE_S, 'power2.inOut');
  }
  track.end(b.end);
  return track;
}
