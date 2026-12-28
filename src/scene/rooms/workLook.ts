// The Locker room's look: every tunable value in one place, so a note changes one number.
// Pure data, no three import. Room local metres; the room's origin is x = 80 in the scene (layout.ts).
// Colours of a company come from the exhibit (`jersey`, `trim`, `logo`); the neutral ones here stand in when it has none.
type V3 = readonly [number, number, number];

export const LOCKER_LOOK = {
  colours: {
    /** Dark warm boards, with a plain violet inlay. */
    floor: 0x3b2a1e,
    floorAccent: 0x6c52c2,
    ceiling: 0x1c1512,
    /** The wall above the lockers: palette violet, very dark. */
    band: 0x2b2040,
    wood: 0x8a5733,
    woodDark: 0x4a2f1c,
    bench: 0xa06a3c,
    interior: 0x2e2018,
    accent: 0x7048e0,
    hall: { floor: 0x4a423d, wall: 0x58504a, ceiling: 0x3a3430, door: 0x6a4a31 },
    /** No colour from the data: a grey jersey on a slate plate with cream trim. */
    neutralJersey: 0x8b9099,
    neutralPlate: 0x3a4050,
    neutralTrim: 0xf3ead8,
    metal: 0x1d1a18,
    phoneBody: 0x0c0d10,
  },
  /** The door swings into the room by this much (radians) when room:move:2 is 1. */
  doorOpen: 1.75,
  key: { at: [-0.3, 3.0, -0.6] as V3, to: [-1.02, 1.1, -4.48] as V3, color: 0xffcf9a, intensity: 95, angle: 0.34, penumbra: 0.6 },
  fill: { at: [0, 2.9, 4.0] as V3, to: [0, 0.9, -2.5] as V3, color: 0xffc58a, intensity: 80, angle: 1.15, penumbra: 1 },
  /** A faint bounce of the ring light: a gradient, never the only light. */
  hemi: { sky: 0xffd9b0, ground: 0x4a3550, intensity: 1.2 },
  /** The soft ring light on the ceiling (room:fill). */
  ring: { radius: 3.5, core: 0.22, halo: 0.8, colour: [1, 0.86, 0.66] as V3, strength: 0.22 },
  /** The light under the door and the spill beyond it (room:rise). At 0.35 the line already reads. */
  rise: { color: [1, 0.55, 0.2] as V3, line: 2.8, hall: 1.1, reach: 2.8, fan: 0.4 },
  /** The phone's glow on the hallway (room:spot:1). */
  phone: { colour: [0.7, 0.82, 1] as V3, strength: 1.5, radius: 0.9 },
  /** Self-lit share of the jerseys and of the other lockers' frames when they come on (room:spot:2, room:spot:3). */
  spot: { shell: [1, 0.62, 0.3] as V3, shellStrength: 0.2, jersey: 0.5 },
  /** The floor's violet inlay: a ring and a stripe to the middle bay. */
  inlay: { ringAt: 3.3, ringWidth: 0.16, stripeWidth: 0.16 },
  bench: { radius: 4.05, depth: 0.38, height: 0.4 },
  /** Colours are shown at this share of their brightness before AgX is undone: a little deeper reads closer to the brand (workTone.ts). */
  tone: { scale: 0.9 },
  /** Lockers are taller than the ring's nominal 2.2 m: the extra is header, so the jersey stays a hero (LOCKER_RING.height is untouched, stops keep their poses). */
  lockerHeight: 2.6,
  /**
   * The header plate, in metres, from its bottom middle, set into a wooden frame at the top of the locker. The plate's front
   * face is `front` m in front of the opening, the frame's `frame.reach` m. Logo box, then the company and title area.
   */
  plate: {
    width: 0.96,
    height: 0.86,
    bottomAt: 1.69,
    front: 0.012,
    depth: 0.02,
    trim: 0.028,
    /** The wooden frame round the plate and the ledge under it. */
    frame: { side: 0.03, bar: 0.05, reach: 0.03 },
    /** Lamp housing under the frame's top bar. `reach` is how far it stands out of the plate. */
    lamp: { width: 0.3, height: 0.05, reach: 0.12, fromTop: 0 },
    /** Where the lamp's light fades: metres below the lamp, across the plate; the pool round the logo. */
    cone: { fade: 0.55, spread: 0.14, widen: 0.4, strength: 0.25 },
    /** The plate waits above the ceiling and drops in: bottom at 3.3 m is clear of the ceiling at 3.2. */
    slide: 1.6,
    /** Share of its own colour a plate shows under the ring light: with tone mapping off, this is what makes it read as the brand colour. */
    selfLit: 1,
  },
  jersey: { width: 0.75, height: 0.9, hangs: [0, 1.52, -0.2] as V3, pipe: 0.024, bulge: 0.05, fold: 0.012, curl: 0.03, selfLit: 0.55, subdivide: 2,
    /** The company logo sewn on the chest: a square box `size` wide, its centre `centreY` below the hanger line, `lift` off the cloth, with a stitched edge. */
    logo: { size: 0.34, centreY: -0.43, lift: 0.014, edge: 0.01, radius: 0.026, segments: 12 },
    /** The plate lamp's pool of light on the jersey: strength, centre (share of jersey height) and spread. */
    lamp: { strength: 0.22, centre: -0.4, spread: 0.5 },
  },
  /** The middle bay: a lit niche with a basketball on a stand, violet neon round it. */
  niche: { width: 0.72, bottom: 0.7, height: 1.2, depth: 0.3, ball: 0.2, ballColour: [0.95, 0.4, 0.1] as V3 },
  /** The phone, in metres. Held 0.5 m from the eyes, centred, it fills about half the screen height. */
  phone3d: { width: 0.152, height: 0.3, depth: 0.012, radius: 0.022, bezel: 0.008, heldY: -0.03, away: -0.7, distance: 0.5, tilt: -0.14 },
} as const;
