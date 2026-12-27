// REVEAL_TUNING (the reveal) and WALK_TUNING (the walk-ins): every value a director note may change, in
// one place, so one note changes one number. Units: metres, seconds, degrees (vertical FOV), GSAP ease names.
// Pure data.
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

/**
 * The way over the court to each tunnel, on the floor plan (x, z). `mouth` and `heading` (degrees, 0 =
 * north, + = right) are where the tunnel is (TUNNELS, src/scene/arena.ts); `bend` holds the curve's two
 * handles between the standing spot and the run-up to the mouth. press is not in use yet.
 */
export const WALK_ROUTES = {
  /** West: the hoop slides past on the left. */
  projects: { mouth: { x: -16.5, z: -6 }, heading: -90, bend: [{ x: -3.4, z: 4.2 }, { x: -9.4, z: -6 }] },
  /** East, the same way mirrored. */
  work: { mouth: { x: 16.5, z: -6 }, heading: 90, bend: [{ x: 3.4, z: 4.2 }, { x: 9.4, z: -6 }] },
  /** North, straight over the centre circle. */
  press: { mouth: { x: 0, z: -9.5 }, heading: 0, bend: [{ x: 0, z: 3 }, { x: 0, z: -3 }] },
  /** South, 0.7 m behind the standing spot: out onto the court and round by the left, back into the mouth. */
  research: { mouth: { x: 0, z: 9.5 }, heading: -180, bend: [{ x: 4.5, z: 5 }, { x: 0, z: 2 }] },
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
      /** Seconds into the beat when the feet start: the drift is already on as the swing lands. */
      driftAt: 0.2,
      dim: { ease: 'sine.inOut', level: 0.2 },
      strips: { at: 0, duration: 0.8, ease: 'sine.inOut' },
    },

    /** One flight from the court into the black: a curve to the mouth, then straight on. */
    pull: {
      duration: 2.3,
      /** Speed over the whole flight, drift to swap: always rising, never a pause between beats. */
      ease: 'sine.in',
      /** Vertical FOV on the way in: 55 deg = 23 mm, there as the tunnel's own lens move starts. */
      lens: 55,
      lensEase: 'sine.inOut',
      /** The eyes stay on the mouth (a phone would lose it), then go on down the corridor and beyond. */
      lookOn: { ease: 'power3.in' },
      /** Holds the glimmer until the hoop has slid past, then the dark closes in. */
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

    /** A dark hallway, and only the phone's glow. */
    buzz: {
      duration: 1.5,
      fromZ: 8,
      /** 62 deg = 20 mm. */
      lens: 62,
      /** Swap to the stop in front of the door. The eyes can still see the gap under it from here. */
      walk: { duration: 2.33, ease: 'sine.out', toZ: 5.6 },
      /** Height the eyes aim at on the far lockers, straight through the door: level, then down to the phone. */
      eyesFrom: 0.6,
      dip: { at: 0.2, duration: 0.8, ease: 'sine.inOut', y: -1.6 },
      /** The phone comes up (move:1 to 0.5), then it is held still to be read. */
      phone: { at: 0, duration: 0.9, ease: 'power2.out', level: 0.5 },
      glow: { at: 0, duration: 0.3, ease: 'sine.out' },
    },

    /** The phone drops away, a line of light under the door, a held breath, then it swings open. */
    door: {
      duration: 1.5,
      phone: { at: 0, duration: 0.5, ease: 'power2.in' },
      /** The eyes follow the phone down and find the light under the door. */
      gap: { at: 0, duration: 0.5, ease: 'sine.inOut', y: -2.9 },
      line: { at: 0.1, duration: 0.4, ease: 'sine.out', level: 0.35 },
      swing: { at: 0.7, duration: 0.6, ease: 'power2.inOut' },
      spill: { at: 0.7, duration: 0.7, ease: 'sine.inOut' },
      lift: { at: 0.7, duration: 0.6, ease: 'sine.inOut', y: 1.3 },
      /** Half the room's light, so the key and the plate land on something darker. */
      fill: { at: 0.8, duration: 1.5, ease: 'sine.inOut', level: 0.5 },
      /** Through the door to the standing pose: 6.0 to 8.2 s. */
      walk: { at: 1.0, duration: 2.2, ease: 'sine.inOut' },
    },

    /** The new locker: the key, the plate, then its jersey, then everybody else's. */
    locker: {
      duration: 1.9,
      /** Bay -1, the first one left of the middle: where the plate slides in. 36 deg = 37 mm. */
      look: { at: -0.2, duration: 0.8, ease: 'sine.inOut', target: { x: -1.02, y: 1.15, z: -4.48 } },
      lens: { at: -0.2, duration: 0.8, ease: 'sine.inOut', fov: 36 },
      key: { at: 0.3, duration: 0.4, ease: 'power2.out' },
      /** Accelerates in and stops dead at 7.5 s. */
      plate: { at: 0.7, duration: 0.3, ease: 'power2.in' },
      jersey: { at: 1.0, duration: 0.3, ease: 'power2.out' },
      others: { at: 1.1, duration: 0.6, ease: 'sine.out' },
      fill: { at: 1.1, duration: 0.7, ease: 'sine.inOut' },
      /** Eyes and lens open out to the whole room, once the plate has landed. */
      widen: { at: 1.15, duration: 0.65, ease: 'sine.inOut' },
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
   * WALK_TUNING.research: the Film room walk-in, "The Chase-down" (docs/walkins/film-room/treatment.md).
   * Room numbers are in the room's own coordinates. The tape's floor is 0.85 m below the room's, so an eye
   * at y = 1.25 stands 2.1 m up on the tape. The camera waits at z = -3.9 and the court slides under it.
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

    /** A fast break out of the black. */
    sprint: {
      duration: 1.8,
      eye: { y: 1.25, z: -3.9 },
      /** The screen's plane, and the height the eyes aim at on it while running. */
      look: { y: 1.3, z: -6 },
      /** 53 deg = 24 mm. */
      lens: 53,
      key: { at: 0, duration: 0.4, ease: 'power2.out' },
      /** 11 m of court under the runner, swap to 5.3 s. */
      run: { duration: 2.13, ease: 'sine.in' },
      handheld: { at: 0, duration: 1.75, metres: 0.025, hz: 2 },
    },

    /** Up, and the ball is pinned on the glass at 5.55 s. */
    pin: {
      duration: 0.6,
      /** The eyes find the glass before the feet leave the floor. */
      lookUp: { at: -0.4, duration: 0.4, ease: 'sine.inOut', y: 1.95 },
      /** 3.5 m on the tape, looking level: the eye the tape is flattened from. */
      jump: { at: 0, duration: 0.4, ease: 'sine.out', y: 2.65 },
      slam: { at: 0.05, duration: 0.3, ease: 'power2.in' },
      flash: { at: 0.35, duration: 0.2, ease: 'sine.inOut' },
      shake: { at: 0.35, duration: 0.25, metres: 0.06, hz: 6 },
    },

    /** Paused. */
    freeze: {
      duration: 0.6,
      drain: { at: 0, duration: 0.4, ease: 'sine.out' },
      /** Crosses 0.5 at 6.2 s, with the camera still. */
      flatten: { at: 0.39, duration: 0.02, ease: 'sine.inOut' },
    },

    /** It was tape. */
    reveal: {
      duration: 1.8,
      back: { at: 0, duration: 1.5, ease: 'power3.inOut' },
      beam: { at: 0.1, duration: 0.7, ease: 'power2.out' },
      fill: { at: 0.4, duration: 1.1, ease: 'sine.inOut' },
      tapes: { at: 1.0, duration: 0.5, ease: 'power2.out' },
    },

    /** Standing visitor view; scene-dev copies both to rig.ts. 50 deg = 26 mm, 62 deg = 20 mm. */
    end: { position: { x: 0, y: 1.6, z: 0 }, target: { x: 0, y: 2.1, z: -6 }, lens: 50 },
    endTall: { position: { x: 0, y: 1.6, z: 1.7 }, target: { x: 0, y: 2.0, z: -6 }, lens: 62 },

    reduced: {
      beats: { turn: 0, pull: 0.35, tunnel: 0.6, hold: 0.8, sprint: 1.0, pin: 1.2, freeze: 1.4, reveal: 1.7, end: 2.4 },
      swapAt: 0.9,
      out: { duration: 0.75, ease: 'sine.inOut' },
      light: { duration: 0.6, ease: 'sine.inOut' },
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

    /** Turning the head to another locker. Degrees and seconds; a turn is as long as its angle needs. */
    turn: {
      /** One step, and any new goal while still turning, which has to keep its speed. Peaks at 3 x `speed`. */
      step: { seconds: 0.45, speed: 45, ease: 'power2.out', upTo: 20, upToMoving: 45 },
      /** Several steps at once (Tab). */
      far: { seconds: 0.45, speed: 75, ease: 'sine.inOut' },
      /** Close enough to land without a visible jump. */
      settled: 0.05,
    },
  },
} as const;
