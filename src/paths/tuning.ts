// REVEAL_TUNING (the reveal) and WALK_TUNING (the walk-ins): every value a director note may change, in
// one place, so one note changes one number. Units: metres, seconds, degrees (vertical FOV), GSAP ease names.
// Pure data.
import type { CameraPose } from '../types';
import { PRESS_SET, SHOOT_LOOK, SHOOT_LOOK_TALL, SHOOT_STAND, SLOW_SECONDS } from './roomSets';

/**
 * An even pace. Only for a clock the scene reads something else from (the pattern of the flashes, a ball that brings
 * its own curve); never for the camera, a light or anything with weight.
 */
const CLOCK = 'power0';

/** The court's standing visitor pose. scene-dev copies it to END_FRAMES.court (src/scene/rig.ts). */
const END: CameraPose = {
  // Centre court, just behind the centre circle, eyes at 1.6 m, facing the front hoop (M5-C).
  position: { x: 0, y: 1.6, z: 2 },
  // Pitch +12 deg: the jerseys, the jumbotron, the hoop and both crowd tiers, the ball below.
  target: { x: 0, y: 5.2, z: -15 },
  // 15.6 mm. Holds both front tunnel labels at 1280x800.
  fov: 75,
};

export const REVEAL_TUNING = {
  end: END,

  /** The ball, at the top of the key. The whole intro is placed from it, so it moves with the ball. */
  ball: { x: 0, y: 0.12, z: -6.8 },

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
     * Look up over the front hoop while the four banks come on (0.25 to 1.15 s), peaking about
     * 28 deg up at 1.3 s, then settle down to the end target. Peak head speed stays under 150 deg/s.
     */
    lookUp: { at: 0, duration: 1.35, ease: 'power2.inOut', target: { x: 0, y: 8, z: -15.4 } },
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

/**
 * Where each tunnel's mouth is, on the floor plan (x, z): off the corners of the court. The way there is one
 * straight line from the standing spot (REVEAL_TUNING.end) through the mouth and down the corridor, so the
 * heading follows from it (headingTo, poses.ts). scene-dev builds the arena from the same numbers.
 */
export const WALK_ROUTES = {
  /** Front left: 25.8 degrees left of the hoop, 22.1 m away. */
  projects: { mouth: { x: -9.6, z: -17.9 } },
  /** Front right. */
  work: { mouth: { x: 9.6, z: -17.9 } },
  /** Behind the left shoulder: 148.9 degrees round, 18.6 m away. */
  press: { mouth: { x: -9.6, z: 17.9 } },
  /** Behind the right shoulder. */
  research: { mouth: { x: 9.6, z: 17.9 } },
} as const;

/**
 * The three rafters jerseys (docs/specs/m5-b1-the-retirement.md, section 3): their centres when hanging, in
 * metres on the court, and how the middle one (SFU 26) goes up. scene-dev builds them from the same numbers.
 */
export const JERSEYS = {
  left: { x: -2.9, y: 9.9, z: -11.3 },
  middle: { x: 0, y: 9.9, z: -10 },
  right: { x: 2.9, y: 9.9, z: -11.3 },
} as const;

/**
 * WALK_TUNING, one block per room. projects: the Walk of Fame walk-in, "The Induction" (docs/specs/m4-walk-of-fame.md, M4-1).
 * Every beat has a `duration`; a beat starts where the one before it ends, so a longer hold moves
 * everything after it by the same amount. A light cue's `at` counts from the start of its own beat; a
 * move or cue with no `duration` lasts its whole beat.
 * Court numbers are in the court's coordinates, hall numbers in the hall's own (its origin is at
 * x = -80, src/scene/layout.ts).
 */
export const WALK_TUNING = {
  projects: {
    /** The eyes swing from the court to the tunnel mouth; the house falls to a glimmer. */
    turn: {
      duration: 1.2,
      ease: 'power2.inOut',
      /** Seconds into the beat when the feet start: at once, so a visitor who already faces the tunnel never waits. */
      driftAt: 0.1,
      dim: { ease: 'sine.inOut', level: 0.2 },
      strips: { at: 0, duration: 0.8, ease: 'sine.inOut' },
    },

    /** One straight flight from the court into the black. */
    pull: {
      duration: 2.3,
      /** Speed over the whole flight, drift to swap: always rising, never a pause between beats. */
      ease: 'sine.in',
      /** Vertical FOV on the way in: 55 deg = 23 mm, there as the tunnel's own lens move starts. */
      lens: 55,
      lensEase: 'sine.inOut',
      /** The eyes stay on the mouth (a phone would lose it), then go on down the corridor and beyond. */
      lookOn: { ease: 'power3.in' },
      /** Holds the glimmer over the first half of the way, then the dark closes in. */
      dim: { ease: 'power2.in' },
    },

    /** Down the red corridor. */
    tunnel: {
      duration: 0.4,
      /** Seconds the strips start before the camera reaches the mouth: they run ahead, seen from the court. */
      lead: 0.8,
      /** 0.95: the far end stays black (WalkLight 'tunnel'). power1.in: each strip quicker than the last. */
      strips: { duration: 0.9, ease: 'power1.in', level: 0.95 },
      /** Opens to 80 deg = 14 mm through the mouth: the walls rush past, and a phone sees the strips. */
      lens: { at: -0.4, duration: 0.6, ease: 'sine.inOut', fov: 80 },
      /** Strips and portal snap out together, before the last of them slides out of the frame. */
      out: { at: 0.3, duration: 0.1, ease: 'power2.in' },
    },

    /**
     * Black, 0.3 s. The swap's own time (about 0.1 s for a new place) comes out of what is left of it;
     * only a late room makes it longer.
     */
    hold: {
      duration: 0.3,
      swapAt: 0.07,
    },

    /** The hall bursts open. */
    hit: {
      duration: 1.0,
      /** Hall z where the camera comes in; the same speed as it left the court. */
      fromZ: 17.4,
      /** Height the eyes aim at on the far wall as the light hits. */
      lookHeight: 9,
      key: { at: 0, duration: 0.25, ease: 'expo.out' },
      rise: { at: 0.1, duration: 0.9, ease: 'power2.out' },
      drape: { at: 0.1, duration: 0.8, ease: 'power2.out' },
      /** Quick enough that a phone's first flags are lit as they pass. */
      fill: { at: 0, duration: 1.1, ease: 'sine.out', level: 0.6 },
    },

    /** Slow and stately down the carpet. */
    glide: {
      duration: 2.4,
      /** The whole hall move, swap to settled. */
      ease: 'power2.out',
      /** The eyes come down from the vault to the frames. */
      look: { at: -0.6, duration: 2.6, ease: 'sine.inOut' },
      /** The hall and the flags come first; the frames are dark until their own light rises. */
      left: { at: 1.1, duration: 0.7, ease: 'power2.out' },
      right: { at: 1.7, duration: 0.7, ease: 'power2.out' },
    },

    /** The centre frame, last and brightest. */
    crown: {
      duration: 1.2,
      /** Seconds into the beat when the camera has settled. */
      settle: 0.9,
      centre: { at: 0, duration: 0.8, ease: 'power2.out' },
      fill: { at: 0, duration: 1.0, ease: 'sine.inOut' },
    },

    /**
     * Tall screens (a phone held upright) walk down the carpet instead of bursting in: an even pace, a
     * wide lens so the flags pass left and right, and the eyes on the flags before they come down to the
     * frames. Same beats, same lights, same end pose.
     */
    tall: {
      /** The even pace, swap to settled. */
      ease: 'sine.out',
      /** The tunnel's speed runs out over the first metres, mostly in the black. */
      runIn: { distance: 1.6, duration: 0.9, ease: 'power3.out' },
      /** 88 deg = 12 mm on the walk, closing to the end lens. `at` counts from `glide`. */
      lens: { fov: 88, at: 0.2, duration: 2.9, ease: 'sine.inOut' },
      lookHeight: 11,
      look: { at: 0, duration: 2.6, ease: 'sine.inOut' },
    },

    /** Standing visitor view (hall coordinates); scene-dev copies it to END_FRAMES.projects. */
    end: {
      position: { x: 0, y: 1.6, z: 0.6 },
      target: { x: 0, y: 3.4, z: -17.4 },
      /** 62 deg = 20 mm. */
      lens: 62,
    },

    /** Reduced motion: the same beats in 2.4 s, lights only. The one camera cut is in the black. */
    reduced: {
      beats: { turn: 0, pull: 0.35, tunnel: 0.6, hold: 0.8, hit: 1.0, glide: 1.4, crown: 1.8, end: 2.4 },
      swapAt: 0.9,
      out: { duration: 0.75, ease: 'sine.inOut' },
      key: { duration: 0.4, ease: 'sine.inOut' },
      rise: { duration: 0.5, ease: 'sine.inOut' },
      fill: { duration: 1.3, ease: 'sine.inOut' },
      spot: { duration: 0.4, ease: 'sine.inOut' },
    },

  },

  /**
   * WALK_TUNING.work: the Locker room walk-in, "Got Traded" (docs/walkins/locker-room/treatment.md).
   * Room numbers are in the room's own coordinates: its centre is 0, the door is at z = 4.34, the way in
   * is towards -z, and the lockers stand on a ring of radius 4.6 (docs/specs/m5-a-locker-film.md).
   * The court side is what each value means in `projects`, in 3.5 s.
   */
  work: {
    turn: { duration: 1.1, ease: 'power2.inOut', driftAt: 0.1, dim: { ease: 'sine.inOut', level: 0.2 }, strips: { at: 0, duration: 0.8, ease: 'sine.inOut' } },
    pull: { duration: 1.7, ease: 'sine.in', lens: 55, lensEase: 'sine.inOut', lookOn: { ease: 'power3.in' }, dim: { ease: 'power2.in' } },
    tunnel: {
      duration: 0.4,
      lead: 0.8,
      strips: { duration: 0.9, ease: 'power1.in', level: 0.95 },
      lens: { at: -0.4, duration: 0.6, ease: 'sine.inOut', fov: 80 },
      out: { at: 0.3, duration: 0.1, ease: 'power2.in' },
    },
    hold: { duration: 0.3, swapAt: 0.07 },

    /** A dark hallway, and only the phone's glow: YOU HAVE BEEN TRADED. */
    buzz: {
      duration: 1.8,
      fromZ: 8,
      /** 62 deg = 20 mm. */
      lens: 62,
      /** Swap to the `door` beat, slower and slower: almost still while the message is read. */
      walk: { duration: 2.03, ease: 'power3.out', toZ: 6.4 },
      /** Height the eyes aim at on the far lockers, straight through the door: level, then down to the phone. */
      eyesFrom: 0.6,
      dip: { at: 0, duration: 0.8, ease: 'sine.inOut', y: -1.1 },
      /** The phone comes up (move:1 to 0.5) by 4.3 s, then it is held still for 1.0 s to be read. */
      phone: { at: 0, duration: 0.8, ease: 'sine.out', level: 0.5 },
      glow: { at: 0, duration: 0.3, ease: 'sine.out' },
    },

    /** The phone lowers and the eyes go down with it to a line of light under the door; a held breath; it swings open. */
    door: {
      duration: 1.5,
      /** One move: the phone, the eyes and the last step share a length and a curve. */
      phone: { at: 0, duration: 0.55, ease: 'sine.inOut' },
      gap: { at: 0, duration: 0.55, ease: 'sine.inOut', y: -3.6 },
      /** The stop, 1.7 m from the door: a phone sees most of the leaf and the light on the floor in front of it. */
      step: { at: 0, duration: 0.55, ease: 'sine.inOut', toZ: 6 },
      line: { at: 0.05, duration: 0.45, ease: 'sine.out', level: 0.35 },
      /** The hold is what is left before this: 5.85 to 6.15 s. */
      swing: { at: 0.85, duration: 0.6, ease: 'power2.inOut' },
      spill: { at: 0.85, duration: 0.7, ease: 'sine.inOut' },
      lift: { at: 0.85, duration: 0.6, ease: 'sine.inOut', y: 1.3 },
      /** Half the room's light, so the key and the plate land on something darker. */
      fill: { at: 0.95, duration: 1.5, ease: 'sine.inOut', level: 0.5 },
      /** Through the door to the standing pose: 6.35 to 8.5 s. */
      walk: { at: 1.05, duration: 2.15, ease: 'sine.inOut' },
    },

    /** The new locker: the key, the plate, its lamp and jersey, then everybody else's. */
    locker: {
      duration: 1.9,
      /** The header of bay -1, the first one left of the middle, where the plate slides in: a little over the centre, its jersey under it. 30 deg = 45 mm. */
      look: { at: -0.05, duration: 0.65, ease: 'sine.inOut', target: { x: -1.02, y: 1.7, z: -4.48 } },
      lens: { at: -0.2, duration: 0.8, ease: 'sine.inOut', fov: 30 },
      key: { at: 0.3, duration: 0.4, ease: 'power2.out' },
      /** Accelerates in and stops dead at 7.8 s. */
      plate: { at: 0.7, duration: 0.3, ease: 'power2.in' },
      /** One level for both: the lamp on its first half, the jersey on its second. */
      lampAndJersey: { at: 1.0, duration: 0.5, ease: 'sine.out' },
      others: { at: 1.25, duration: 0.5, ease: 'sine.out' },
      fill: { at: 1.2, duration: 0.6, ease: 'sine.inOut' },
      /** Eyes and lens open out to the whole room, once the plate has landed. */
      widen: { at: 1.2, duration: 0.6, ease: 'sine.inOut' },
    },

    /** Standing visitor view; scene-dev copies both to rig.ts. 52 deg = 25 mm, 56 deg = 23 mm. */
    end: { position: { x: 0, y: 1.6, z: 3.2 }, target: { x: 0, y: 1.3, z: -4.6 }, lens: 52 },
    endTall: { position: { x: 0, y: 1.6, z: 0 }, target: { x: 0, y: 1.25, z: -4.6 }, lens: 56 },

    reduced: {
      beats: { turn: 0, pull: 0.35, tunnel: 0.6, hold: 0.8, buzz: 1.0, door: 1.4, locker: 1.8, end: 2.4 },
      swapAt: 0.9,
      out: { duration: 0.75, ease: 'sine.inOut' },
      light: { duration: 0.6, ease: 'sine.inOut' },
      fill: { duration: 1.2, ease: 'sine.inOut' },
    },
  },

  /**
   * WALK_TUNING.research: the Film room walk-in, "The Layup" (docs/walkins/film-room/treatment.md).
   * Room numbers are in the room's own coordinates. The tape's floor is 0.25 m below the room's, so an eye
   * at y = 1.55 stands 1.8 m up on the tape. The camera waits at z = -3.9 and the court slides under it.
   */
  research: {
    turn: { duration: 1.8, ease: 'sine.inOut', driftAt: 0.1, dim: { ease: 'sine.inOut', level: 0.2 }, strips: { at: 0, duration: 0.8, ease: 'sine.inOut' } },
    pull: { duration: 0.9, ease: 'sine.in', lens: 55, lensEase: 'sine.inOut', lookOn: { ease: 'power3.in' }, dim: { ease: 'power2.in' } },
    tunnel: {
      duration: 0.4,
      lead: 0.8,
      strips: { duration: 0.9, ease: 'power1.in', level: 0.95 },
      lens: { at: -0.4, duration: 0.6, ease: 'sine.inOut', fov: 80 },
      out: { at: 0.3, duration: 0.1, ease: 'power2.in' },
    },
    hold: { duration: 0.3, swapAt: 0.07 },

    /** Two dribbles out of the black. */
    drive: {
      duration: 1.6,
      eye: { y: 1.55, z: -3.9 },
      /** The screen's plane, and the height the eyes aim at on it: the hoop, far down the court. */
      look: { y: 1.75, z: -6 },
      /** 53 deg = 24 mm. */
      lens: 53,
      key: { at: 0, duration: 0.4, ease: 'power2.out' },
      /** 11 m of court under the runner, swap to the release at 5.6 s: the last of it goes by in the air. */
      run: { duration: 2.43, ease: 'sine.inOut' },
      /** The eyes come up with the hoop as it gets close. */
      lookUp: { at: 1.0, duration: 0.6, ease: 'sine.inOut', y: 2.45 },
      /** The knees bend before the jump. */
      gather: { at: 1.35, duration: 0.25, ease: 'sine.inOut', y: 1.49 },
      /** The only shake: soft, and gone at 6.4 s. */
      handheld: { at: 0, duration: 3.0, metres: 0.02, hz: 2 },
    },

    /** Up quickly, and hanging by the time the ball is gone. */
    layup: {
      duration: 0.8,
      /** 2.9 m on the tape at 5.7 s: the eye the tape is flattened from. */
      jump: { at: 0, duration: 0.7, ease: 'power2.out', y: 2.65 },
      look: { at: 0, duration: 0.4, ease: 'sine.out', y: 2.95 },
      /** move:2, the right hand: it pushes the ball up and lets go at 5.6 s, at this level. */
      lift: { at: 0, duration: 0.6, ease: 'power1.in', level: 0.375 },
      /** move:2, the ball: on at the speed it left the hand, slowing into the net at 6.6 s. */
      ball: { at: 0.6, duration: 1.0, ease: 'power1.out' },
    },

    /** Glass, rim, net. The eyes settle level with the hang. */
    score: {
      duration: 0.8,
      level: { at: -0.4, duration: 1.0, ease: 'sine.inOut' },
    },

    /** Paused. */
    freeze: {
      duration: 0.4,
      drain: { at: 0, duration: 0.25, ease: 'sine.out' },
      /** Crosses 0.5 at 6.85 s, with the camera still. */
      flatten: { at: 0.24, duration: 0.02, ease: 'sine.inOut' },
    },

    /** It was tape. */
    reveal: {
      duration: 1.7,
      back: { at: 0, duration: 1.4, ease: 'power3.inOut' },
      beam: { at: 0.1, duration: 0.7, ease: 'power2.out' },
      fill: { at: 0.4, duration: 1.1, ease: 'sine.inOut' },
      tapes: { at: 1.0, duration: 0.5, ease: 'power2.out' },
    },

    /** Standing visitor view; scene-dev copies both to rig.ts. 50 deg = 26 mm, 67 deg = 18 mm: the whole frame of the screen shows on a phone. */
    end: { position: { x: 0, y: 1.6, z: 0 }, target: { x: 0, y: 2.1, z: -6 }, lens: 50 },
    endTall: { position: { x: 0, y: 1.6, z: 1.7 }, target: { x: 0, y: 2.0, z: -6 }, lens: 67 },

    reduced: {
      beats: { turn: 0, pull: 0.35, tunnel: 0.6, hold: 0.8, drive: 1.0, layup: 1.2, score: 1.4, freeze: 1.6, reveal: 1.8, end: 2.4 },
      swapAt: 0.9,
      out: { duration: 0.75, ease: 'sine.inOut' },
      light: { duration: 0.6, ease: 'sine.inOut' },
    },
  },

  /**
   * WALK_TUNING.education: The Retirement (docs/walkins/rafters/treatment.md, docs/specs/m5-b1-the-retirement.md).
   * No tunnel and no black: the lights change around the visitor. Court coordinates. A light's `level` is where
   * it goes; `lens` is wide screens, `lensTall` a phone held upright. 34 deg = 39 mm, 40 deg = 33 mm, 60 deg = 21 mm.
   */
  education: {
    /** Seconds the whole moment may last. A far turn makes `dim` longer; what goes over this comes out of `retired`. */
    longest: 8.95,

    /** The house falls, the phone lights stay on; the visitor turns to the hoop and steps forward. */
    dim: {
      /** Or angle / `speed` (degrees a second), if that is longer. */
      duration: 1.2,
      speed: 90,
      ease: 'sine.inOut',
      /** The step forward, 1.2 m, to the spot of the end view. */
      step: { ease: 'sine.inOut', toZ: 0.8 },
      look: { x: 0, y: 3, z: -10 },
      lens: 60,
      lensTall: 66,
      house: { at: 0, duration: 0.9, ease: 'sine.inOut', level: 0.1 },
      jumbotron: { at: 0, duration: 0.6, ease: 'sine.inOut', level: 0 },
      signs: { at: 0, duration: 0.9, ease: 'sine.inOut', level: 0.15 },
      jerseys: { at: 0, duration: 0.6, ease: 'sine.inOut', level: 0 },
      /** Seconds into the beat when the unlit middle jersey is let down over the key. */
      fetchAt: 0.9,
    },

    /** The left one, 2016. The light comes first and the eyes go to it. */
    sixteen: {
      duration: 1.0,
      look: { at: 0, duration: 0.7, ease: 'sine.inOut' },
      lens: 34,
      lensTall: 48,
      light: { at: 0, duration: 0.4, ease: 'sine.out', level: 1 },
    },

    /** The right one, 2018. */
    eighteen: {
      duration: 1.0,
      look: { at: 0, duration: 0.6, ease: 'sine.inOut' },
      lens: 34,
      lensTall: 48,
      light: { at: 0, duration: 0.4, ease: 'sine.out', level: 1 },
    },

    /**
     * The middle one, whole and low in its spotlight; then it goes up, and the eyes with it. How low it starts is
     * JERSEY_LIFT.barFrom (jerseyLift.ts), which the scene reads too; the eyes always aim at the jersey's middle.
     */
    rise: {
      duration: 3.6,
      look: { at: 0, duration: 0.55, ease: 'sine.inOut' },
      lens: 40,
      lensTall: 52,
      /** Its own light and the spotlight, one snap. */
      light: { at: 0, duration: 0.2, ease: 'sine.out', level: 1 },
      /** The other two step back. */
      others: { at: 0, duration: 0.4, ease: 'sine.inOut', level: 0.5 },
      /** It hangs still until here, then the rope takes the weight: a slow heave of `level` (1 = the whole way up). */
      weight: { at: 0.7, duration: 0.8, ease: 'sine.inOut', level: 0.045 },
      /** One long pull, out of the heave and up to the top as the beat ends: fastest half way, slowing to nothing. */
      pull: { at: 1.0, ease: 'sine.inOut' },
      /** `retire:rise` at the top of the pull; the rest of it is the settle. */
      top: 0.9,
      /** Seconds the eyes are behind the jersey. */
      behind: 0.1,
    },

    /** It stops between the other two. */
    retired: {
      duration: 1.7,
      /** The swing dying away, `retire:rise` from `top` to 1; over `still` seconds before the end. */
      settle: { ease: 'sine.out', still: 0.2 },
      /** The eyes and the lens open out to all three. */
      open: { at: 0.1, duration: 1.0, ease: 'sine.inOut' },
      /** The spotlight eases and the other two come back. */
      jerseys: { at: 0, duration: 0.4, ease: 'sine.out' },
      house: { at: 0.1, duration: 1.0, ease: 'sine.inOut' },
    },

    /** The light the visitor stands in at the end, and on a deep link. scene-dev copies it to STANDING_LIGHT.education (rig.ts). */
    light: { house: 0.35, jumbotron: 0.35, signs: 0.3, crowd: 1, rafters: 1, tunnel: 1, left: 1, right: 1, middle: 1, spot: 0.7, rise: 1 },

    /** Standing visitor view; scene-dev copies both to rig.ts. */
    end: { position: { x: 0, y: 1.6, z: 0.8 }, target: { x: 0, y: 8.74, z: -10.2 }, lens: 40 },
    endTall: { position: { x: 0, y: 1.6, z: 0.8 }, target: { x: 0, y: 7.95, z: -10.2 }, lens: 70 },

    /** One move to the hoop view while the house comes back up. */
    back: { duration: 0.9, ease: 'sine.inOut', light: { ease: 'sine.inOut' } },

    /** Lights only: everything out, the view cuts in the black, then the same three in the same order, the middle one already up. */
    reduced: {
      beats: { dim: 0, sixteen: 1.0, eighteen: 1.3, rise: 1.6, retired: 2.0, end: 2.4 },
      swapAt: 0.9,
      out: { duration: 0.75, ease: 'sine.inOut' },
      house: { duration: 1.2, ease: 'sine.inOut' },
      light: { duration: 0.4, ease: 'sine.inOut' },
    },
  },

  /**
   * WALK_TUNING.press: the Press Conference walk-in, "Next Question" (docs/walkins/press-conference/treatment.md,
   * docs/specs/m5-b2-press-and-shoot-around.md). Room numbers are in the room's own coordinates: the stage's front
   * edge is z = 0, the reporters sit towards -z. The set itself is PRESS_SET (roomSets.ts).
   */
  press: {
    turn: { duration: 1.8, ease: 'sine.inOut', driftAt: 0.1, dim: { ease: 'sine.inOut', level: 0.2 }, strips: { at: 0, duration: 0.8, ease: 'sine.inOut' } },
    pull: { duration: 1.0, ease: 'sine.in', lens: 55, lensEase: 'sine.inOut', lookOn: { ease: 'power3.in' }, dim: { ease: 'power2.in' } },
    tunnel: {
      duration: 0.4,
      lead: 0.8,
      strips: { duration: 0.9, ease: 'power1.in', level: 0.95 },
      lens: { at: -0.4, duration: 0.6, ease: 'sine.inOut', fov: 80 },
      out: { at: 0.3, duration: 0.1, ease: 'power2.in' },
    },
    hold: { duration: 0.3, swapAt: 0.07 },

    /** Up the side of the stage, one step after the other, eyes on the table. */
    stairs: {
      duration: 1.5,
      eyes: 1.6,
      /** 62 deg = 20 mm, a phone 74 deg = 16 mm. */
      lens: 62,
      lensTall: 74,
      look: { x: 0, y: 1.35, z: 0.7 },
      /** Swap to the end of the beat: quick to the steps, slower and slower up them. */
      walk: { duration: 1.73, ease: 'sine.out', toX: -3.8 },
      /** Over to the middle of the steps, before the first one. */
      aside: { duration: 0.75, ease: 'sine.out', toZ: 2.8 },
      /** Each step lifts the eyes on its own, a moment after the foot is on it. `at` is the first. */
      step: { at: 0.28, every: 0.23, duration: 0.23, ease: 'sine.inOut' },
      rise: { at: 0, duration: 0.6, ease: 'sine.out' },
      key: { at: 0.4, duration: 0.8, ease: 'sine.inOut', level: 0.6 },
    },

    /** The head turns out to the room, and the cameras go off. */
    flash: {
      duration: 1.6,
      walk: { at: 0, duration: 1.4, ease: 'sine.inOut', to: { x: -1, z: 1.9 } },
      look: { at: 0, duration: 1.25, ease: 'sine.inOut', target: { x: 0.3, y: 1.5, z: -5 } },
      /** Weight going from foot to foot behind the table. */
      gait: { at: 0, duration: 1.45, metres: 0.015, hz: 1.8 },
      /** The clock of the flashes, the whole beat; at 1 there are none. */
      flashes: { ease: CLOCK },
      fill: { at: 0, duration: 1.0, ease: 'sine.inOut', level: 0.5 },
    },

    /** Into the chair: over to it, down, a little too far, and up again. Then nothing moves. */
    sit: {
      duration: 1.2,
      over: { at: 0, duration: 0.65, ease: 'sine.inOut' },
      down: { at: 0.1, duration: 0.55, ease: 'sine.inOut' },
      /** Metres under the seated eyes, and the time to come back up. */
      dip: { metres: 0.05, duration: 0.25, ease: 'sine.inOut' },
      look: { at: 0, duration: 0.85, ease: 'sine.inOut' },
      key: { at: 0.2, duration: 0.7, ease: 'sine.inOut' },
      fill: { at: 0.3, duration: 0.8, ease: 'sine.inOut' },
    },

    /** One hand goes up. */
    question: {
      duration: 0.8,
      hand: { at: 0, duration: 0.55, ease: 'power2.out' },
      asker: { at: 0.1, duration: 0.5, ease: 'sine.out' },
    },

    /** The view from the chair; scene-dev copies both to rig.ts. 52 deg = 25 mm, 66 deg = 18 mm. A phone looks lower: the panel covers its bottom 45%. */
    end: { position: PRESS_SET.seat.eyes, target: { x: 0, y: 1.35, z: -4.5 }, lens: 52 },
    endTall: { position: PRESS_SET.seat.eyes, target: { x: 0, y: 0.45, z: -4.5 }, lens: 66 },

    /** The room comes up as it is at the end: no walk, no flashes, the hand already up. */
    reduced: {
      beats: { turn: 0, pull: 0.35, tunnel: 0.6, hold: 0.8, stairs: 1.0, flash: 1.3, sit: 1.6, question: 1.9, end: 2.4 },
      swapAt: 0.9,
      out: { duration: 0.75, ease: 'sine.inOut' },
      light: { duration: 0.5, ease: 'sine.inOut' },
    },
  },

  /**
   * WALK_TUNING.personal: Shoot Around, "Step Back" (docs/walkins/shoot-around/treatment.md, same spec). No tunnel and
   * no black, as The Retirement. Court coordinates; `pitch` is degrees up. Where the visitor stands, the arc and the
   * signs are in roomSets.ts, which the scene reads too.
   */
  personal: {
    /** Seconds the whole moment may last. A far turn makes `alone` longer; what goes over this comes out of the slow motion. */
    longest: 8.95,

    /** From the first dribble to the release: wide, so the ball in the hands and the hoop are both in view. 62 deg = 20 mm, a phone 74 deg = 16 mm. */
    lens: 62,
    lensTall: 74,

    /** Everybody leaves; the visitor turns to the hoop and is on the way to the line at once. */
    alone: {
      /** Or angle / `speed` (degrees a second), if that is longer. */
      duration: 1.2,
      speed: 90,
      ease: 'sine.inOut',
      pitch: -8,
      /** 6.6 m to the line, `into` seconds into the dribbles: the first is taken on the move. */
      walk: { into: 0.9, ease: 'sine.inOut' },
      house: { at: 0, duration: 1.0, ease: 'sine.inOut' },
      crowd: { at: 0.2, duration: 0.9, ease: 'sine.inOut' },
      key: { at: 0.3, duration: 0.8, ease: 'sine.inOut', level: 0.85 },
      /** Seconds the ball takes from the floor into the hands, as the beat ends. */
      pickUp: 0.7,
    },

    /** Two dribbles, and a lean into the second. */
    dribble: {
      duration: 1.2,
      look: { at: 0, duration: 0.35, ease: 'sine.inOut', pitch: -13 },
      lean: { at: 0.6, duration: 0.5, ease: 'sine.inOut', metres: 0.1 },
    },

    /** Back behind the line, and up. */
    stepback: {
      duration: 0.8,
      step: { at: 0, duration: 0.65, ease: 'sine.inOut' },
      up: { at: 0.15, duration: 0.6, ease: 'sine.inOut' },
      look: { at: 0, duration: 0.6, ease: 'sine.inOut', pitch: 6 },
      /** The light tightens. */
      key: { at: 0, duration: 0.5, ease: 'sine.inOut' },
    },

    /** The ball leaves the hand as this beat ends. */
    release: { duration: 0.5 },

    /** Slow motion: the whole arc, one sign after the other. */
    flight: {
      duration: SLOW_SECONDS,
      /** The eyes go up after the ball. `at` counts from this beat: they start as it goes past them. */
      find: { at: -0.45, duration: 0.8, ease: 'sine.inOut' },
      /** Between the hoop (0) and the ball (1): both stay in the picture. */
      share: 0.65,
      /** Seconds they are behind it. */
      behind: 0.12,
      /** The shooter drifts to the right and back, down from the shot, turning with the ball: from the side the arc is a curve. */
      drift: { at: 0, duration: 1.4, ease: 'sine.inOut' },
      /** They let the ball go near the top of the arc and come to rest on the end view, where it falls into the rim. */
      settle: { at: -0.35, duration: 1, ease: 'sine.inOut' },
    },

    /** Real speed again: the net, the floor, two bounces (DROP_SECONDS, roomSets.ts). */
    swish: { duration: 1.3 },

    /** The clock of the ball, in the hands and in the air. Its curves are in roomSets.ts. */
    ball: { ease: CLOCK },

    /** The light at the end, and on a deep link: the gym stays, its lights low. scene-dev copies it to STANDING_LIGHT.personal (rig.ts). */
    light: { reveal: 0.16, tunnel: 0.16, key: 1, play: 1, flight: 1 },

    /** Standing visitor view; scene-dev copies both to rig.ts. 54 deg = 24 mm, 74 deg = 16 mm. */
    end: { position: SHOOT_STAND.end, target: SHOOT_LOOK, lens: 54 },
    endTall: { position: SHOOT_STAND.endTall, target: SHOOT_LOOK_TALL, lens: 74 },

    /** Everything out, the view cuts in the black, and the finished arc lights up sign by sign with `shoot:key`. */
    reduced: {
      beats: { alone: 0, dribble: 1.0, stepback: 1.2, release: 1.4, flight: 1.6, swish: 2.0, end: 2.4 },
      swapAt: 0.9,
      out: { duration: 0.75, ease: 'sine.inOut' },
      key: { duration: 1.3, ease: 'sine.inOut' },
    },
  },

  /** Shared by every walk-in. */
  every: {
    /** Width over height below this is a tall screen. */
    tallBelow: 1,

    /** Room to court. */
    back: {
      duration: 0.9,
      /** The room dims and the visitor steps back, then black, the swap, and the court rises. */
      dim: { duration: 0.35, ease: 'sine.in' },
      stepBack: 1.5,
      /** The court side lands with the same step, backwards onto the standing spot. */
      arrive: { distance: 1.25, ease: 'power2.out' },
      rise: { ease: 'sine.out' },
    },

    /** The way over the court into a tunnel (M5-C). */
    approach: {
      /** A head with more than `over` degrees to go takes angle / `speed` seconds, or the turn beat if that is longer. */
      farTurn: { over: 50, speed: 90, ease: 'sine.inOut' },
      /** Weight going from foot to foot: metres to either side, strides a second. Gone at the mouth. 0 m = off. */
      sway: { metres: 0.015, hz: 1.1 },
    },

    /** Facing a tunnel from the standing spot: the height the eyes aim at over its mouth, and the lens. 52 deg = 25 mm. */
    tunnelStop: { lookHeight: 2.6, lens: 52 },

    /** Turning the head to another locker, or to another tunnel. Degrees and seconds; a turn is as long as its angle needs. */
    turn: {
      /** One step, and any new goal while still turning, which has to keep its speed. Peaks at 3 x `speed`. */
      step: { seconds: 0.45, speed: 45, ease: 'power2.out', upTo: 20, upToMoving: 45 },
      /** Several steps at once (Tab), and every turn on the court. Peaks at 1.57 x `speed`. */
      far: { seconds: 0.45, speed: 75, ease: 'sine.inOut' },
      /**
       * Seconds a turning head takes to lose its speed when a new goal or a walk-in takes over (the court only):
       * `most` when there is far to go the same way, `least` when it has to stop or turn back.
       */
      carry: { least: 0.35, most: 0.8 },
      /** Close enough to land without a visible jump. */
      settled: 0.05,
    },
  },
} as const;
