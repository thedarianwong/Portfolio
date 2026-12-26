// REVEAL_TUNING: every value camera-dev tunes in the M3-L look rounds, in one place, so one
// director note changes one number. Units: metres, seconds, degrees (vertical FOV), GSAP ease names.
// Pure data; poses.ts, frontdoor.ts and reveal.ts read it.
import type { CameraPose } from '../types';

/** The court's standing visitor pose. scene-dev copies it to END_FRAMES.court (src/scene/rig.ts). */
const END: CameraPose = {
  // On the south sideline in front of the research tunnel mouth, eyes at 1.6 m.
  position: { x: 0, y: 1.6, z: 8.8 },
  // Pitch +19.9 deg: the roof, the banks and the rafters over the jumbotron, the floor below.
  target: { x: 0, y: 8.4, z: -10 },
  // 15.6 mm. The narrowest lens that still holds the west and east tunnel signs at 1280x800.
  fov: 75,
};

export const REVEAL_TUNING = {
  end: END,

  /**
   * The first 3D frame under the crossfade. The door's last frame (followThrough(1), src/shot/view.ts)
   * shows the ball about 105 px across at 1280x800 and 110 px at 390x844 (49.7 deg lens, 1.98 m).
   * The 3D camera sits 3.0 m from the ball, 47 deg above it, through a 36 deg (37 mm) lens: 98 and
   * 104 px, 6% under, so the crossfade never reads as a shrink. It starts 2.31 m up, so the drop
   * still lands with weight, and only 47 deg down, so the eyes can come up to the banks in time
   * (GSAP power2.inOut peaks at 3x its mean speed; the head stays under 150 deg/s).
   */
  drop: {
    ballDistance: 3.0,
    pitchDeg: -47,
    /** Seen from south-south-west of the ball, so the reveal swings 15 deg round to face north. */
    azimuthDeg: -15,
    fov: 36,
    /** The look is held this far down the line of sight (a direction, not a thing to look at). */
    lookDistance: 12,
    /** Lens after the landing: 36 -> 50 deg (25.7 mm) over the drop; the reveal widens it to 75. */
    landFov: 50,
    /** As the drop lands (0.48 s, power2.inOut) the eyes lift off the ball to 28 deg below level. */
    landPitchDeg: -28,
  },

  reveal: {
    /** Beat times in seconds; the reveal runs 3.00 s (spec: 2.6 to 3.4 s). */
    beats: {
      dark: 0,
      house: 0.25,
      jumbotron: 0.85,
      rafters: 1.55,
      'sign-projects': 1.95,
      'sign-work': 2.2,
      'sign-research': 2.45,
      'sign-press': 2.7,
      end: 3.0,
    },
    /** Backpedal from the ball to the end position. */
    position: { at: 0.15, duration: 2.85, ease: 'power2.inOut' },
    /**
     * Look up at the north roof while the four banks come on (0.25 to 1.15 s), peaking about
     * 32 deg up at 1.25 s, then settle down to the end target. Peak head speed stays under 150 deg/s.
     */
    lookUp: { at: 0, duration: 1.35, ease: 'power2.inOut', target: { x: 0, y: 8, z: -8.6 } },
    settle: { at: 1.35, duration: 1.5, ease: 'power2.inOut' },
    /** 50 -> 75 deg, wide early so the roof is in frame while the banks come on. */
    lens: { at: 0, duration: 1.6, ease: 'power2.inOut' },
    /** house:1 to house:4 start 0.15 s apart, 0.1 -> 1 each. */
    house: { stagger: 0.15, duration: 0.45, ease: 'expo.out' },
    /** Stands fill 0 -> 1 after the last bank is up (house:4 >= 0.99 at 0.99 s). */
    crowd: { at: 1.0, duration: 1.2, ease: 'power2.inOut' },
    rafters: { duration: 0.4, ease: 'expo.out' },
    sign: { duration: 0.3, ease: 'expo.out' },
    /**
     * Jumbotron flicker, offsets from the `jumbotron` label: three rises (0, 0.45, 0.90 s) with two
     * dips between. At most 3 rises and 2 full flashes in any second; lasts 1.15 s.
     */
    flicker: [
      { at: 0, level: 0.45, duration: 0.08, ease: 'expo.out' },
      { at: 0.18, level: 0.08, duration: 0.14, ease: 'power2.inOut' },
      { at: 0.45, level: 0.8, duration: 0.08, ease: 'expo.out' },
      { at: 0.63, level: 0.3, duration: 0.14, ease: 'power2.inOut' },
      { at: 0.9, level: 1, duration: 0.25, ease: 'expo.out' },
    ],
    reducedJumbotron: { duration: 1, ease: 'power2.inOut' },
  },
} as const;
