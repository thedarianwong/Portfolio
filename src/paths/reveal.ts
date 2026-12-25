// The reveal (PRD Storyboard 2, about 3 s): the arena wakes section by section while the camera
// pulls back from the ball and tilts up to the standing pose at centre court.
import { COURT_POSE, DROP_LAND } from './poses';
import { createTrack, DARK, makeState, poseChannels, type Channel, type Track } from './track';

/** Beat times in seconds; the reveal runs 3.00 s (spec: 2.6 to 3.4 s). */
export const REVEAL_BEATS = {
  /** Every light at 0 but the work light (house sections at 0.1). */
  dark: 0,
  /** house:1 to house:4, 0.15 s apart, 0.1 -> 1 in 0.45 s each, expo.out. */
  house: 0.25,
  /** Three flicker steps over 1.15 s (single 1.0 s fade under reduced motion). */
  jumbotron: 0.85,
  /** The rafter spot: 0 -> 1 in 0.40 s, expo.out. */
  rafters: 1.55,
  /** Tunnel signs 0.25 s apart, 0 -> 1 in 0.30 s each, expo.out. */
  'sign-projects': 1.95,
  'sign-work': 2.2,
  'sign-research': 2.45,
  'sign-press': 2.7,
  end: 3.0,
} as const;

/** Camera: DROP_LAND -> COURT_POSE from 0.15 s to 3.00 s, power2.inOut (4.9 m back, tilt up, 58 -> 75 deg). */
export const REVEAL_CAMERA = { at: 0.15, duration: 2.85, ease: 'power2.inOut' } as const;

export const HOUSE_STAGGER_S = 0.15;
export const HOUSE_S = 0.45;
export const RAFTERS_S = 0.4;
export const SIGN_S = 0.3;

/**
 * Jumbotron flicker, offsets from the `jumbotron` label: three rises (0, 0.45, 0.90 s) with two
 * dips between. At most 3 rises and 2 full flashes in any second; lasts 1.15 s (Decisions: >= 1 s,
 * <= 3 flashes per second at any size).
 */
export const FLICKER: ReadonlyArray<{ at: number; level: number; duration: number; ease: string }> = [
  { at: 0, level: 0.45, duration: 0.08, ease: 'expo.out' },
  { at: 0.18, level: 0.08, duration: 0.14, ease: 'power2.inOut' },
  { at: 0.45, level: 0.8, duration: 0.08, ease: 'expo.out' },
  { at: 0.63, level: 0.3, duration: 0.14, ease: 'power2.inOut' },
  { at: 0.9, level: 1, duration: 0.25, ease: 'expo.out' },
];
export const REDUCED_JUMBOTRON = { duration: 1, ease: 'power2.inOut' } as const;

const HOUSE: Channel[] = ['house1', 'house2', 'house3', 'house4'];
const SIGNS: Array<[keyof typeof REVEAL_BEATS, Channel]> = [
  ['sign-projects', 'signProjects'],
  ['sign-work', 'signWork'],
  ['sign-research', 'signResearch'],
  ['sign-press', 'signPress'],
];

export function buildReveal(reducedMotion: boolean): Track {
  const b = REVEAL_BEATS;
  // Reduced motion: the camera stands at the end pose throughout; only the lights change.
  const track = createTrack(makeState(reducedMotion ? COURT_POSE : DROP_LAND, { ...DARK, door: reducedMotion ? 0 : 1, doorOpacity: 0 }));
  for (const [name, at] of Object.entries(b)) if (name !== 'end') track.label(name, at);

  if (!reducedMotion) track.to(REVEAL_CAMERA.at, poseChannels(COURT_POSE), REVEAL_CAMERA.duration, REVEAL_CAMERA.ease);
  HOUSE.forEach((ch, i) => track.to(b.house + i * HOUSE_STAGGER_S, { [ch]: 1 }, HOUSE_S, 'expo.out'));
  if (reducedMotion) track.to(b.jumbotron, { jumbotron: 1 }, REDUCED_JUMBOTRON.duration, REDUCED_JUMBOTRON.ease);
  else for (const s of FLICKER) track.to(b.jumbotron + s.at, { jumbotron: s.level }, s.duration, s.ease);
  track.to(b.rafters, { rafters: 1 }, RAFTERS_S, 'expo.out');
  for (const [label, ch] of SIGNS) track.to(b[label], { [ch]: 1 }, SIGN_S, 'expo.out');
  track.end(b.end);
  return track;
}
