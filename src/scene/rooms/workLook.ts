// The Locker room's look: every tunable value in one place, so a note changes one number.
// Pure data, no three import. Room local metres; the room's origin is x = 80 in the scene (layout.ts).
// Colours of a company come from the exhibit (`jersey`, `trim`, `logo`); the neutral ones here stand in when it has none.
type V3 = readonly [number, number, number];

export const LOCKER_LOOK = {
  colours: {
    /** Dark warm boards, with a plain violet inlay. */
    floor: 0x2a5876,
    floorAccent: 0x8ccbea,
    ceiling: 0x173c58,
    /** The wall above the lockers: palette violet, very dark. */
    band: 0x28648c,
    wood: 0xb98250,
    woodDark: 0x7a5236,
    bench: 0xcc9a62,
    interior: 0x1c4360,
    accent: 0x8ccbea,
    hall: { floor: 0x3a6a88, wall: 0x6296b2, ceiling: 0x2a5674, door: 0xa8764a },
    /** No colour from the data: a grey jersey on a slate plate with cream trim. */
    neutralJersey: 0xa9bccb,
    neutralPlate: 0x2f5674,
    neutralTrim: 0xf3ead8,
    metal: 0x1a3a54,
    phoneBody: 0x0c0d10,
  },
  /** The door swings into the room by this much (radians) when room:move:2 is 1. */
  doorOpen: 1.75,
  key: { at: [-0.3, 3.0, -0.6] as V3, to: [-1.02, 1.1, -4.48] as V3, color: 0xffdca4, intensity: 95, angle: 0.34, penumbra: 0.6 },
  fill: { at: [0, 2.9, 4.0] as V3, to: [0, 0.9, -2.5] as V3, color: 0xffd69c, intensity: 80, angle: 1.15, penumbra: 1 },
  /** A faint bounce of the ring light: a gradient, never the only light. */
  hemi: { sky: 0xd8ecf6, ground: 0x3a7498, intensity: 1.2 },
  /** The soft ring light on the ceiling (room:fill). */
  ring: { radius: 3.5, core: 0.22, halo: 0.8, colour: [1, 0.9, 0.72] as V3, strength: 0.22 },
  /** The light under the door and the spill beyond it (room:rise). At 0.35 the line already reads. */
  rise: { color: [1, 0.55, 0.2] as V3, line: 2.8, hall: 1.1, reach: 2.8, fan: 0.4 },
  /** The phone's glow on the hallway (room:spot:1). */
  phone: { colour: [0.7, 0.82, 1] as V3, strength: 1.5, radius: 0.9 },
  /** Self-lit share of the jerseys and of the other lockers' frames when they come on (room:spot:2, room:spot:3). */
  spot: { shell: [1, 0.78, 0.46] as V3, shellStrength: 0.2, jersey: 0.5 },
  /** The floor's violet inlay: a ring and a stripe to the middle bay. */
  inlay: { ringAt: 3.3, ringWidth: 0.16, stripeWidth: 0.16 },
  bench: { radius: 4.05, depth: 0.38, height: 0.4 },
  /** Colours are shown at this share of their brightness before AgX is undone: a little deeper reads closer to the brand (workTone.ts). */
  tone: { scale: 0.72 },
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
    logo: { size: 0.37, centreY: -0.48, lift: 0.014, edge: 0.01, radius: 0.026, segments: 12 },
    /** The plate lamp's pool of light on the jersey: strength, centre (share of jersey height) and spread. */
    lamp: { strength: 0.22, centre: -0.4, spread: 0.5 },
  },
  /** The middle bay: a lit niche with a basketball on a stand, violet neon round it. */
  niche: { width: 0.72, bottom: 0.7, height: 1.2, depth: 0.3, ball: 0.2, ballColour: [0.95, 0.4, 0.1] as V3 },
  /** The phone, in metres. Held 0.5 m from the eyes, centred, it fills about half the screen height. */
  phone3d: { width: 0.152, height: 0.3, depth: 0.012, radius: 0.022, bezel: 0.008, heldY: -0.03, away: -0.7, distance: 0.5, tilt: -0.14 },
} as const;
