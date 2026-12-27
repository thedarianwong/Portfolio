// The Locker room's look (M5-A rough): every tunable value in one place, so a note changes one number.
// Pure data, no three import. Room local metres; the room's origin is x = 80 in the scene (layout.ts).
type V3 = readonly [number, number, number];

export const LOCKER_LOOK = {
  colours: {
    floor: 0x2b1f19,
    ceiling: 0x1c1512,
    /** The wall above the lockers: palette violet, very dark. */
    band: 0x2b2040,
    wood: 0x6a4a31,
    woodDark: 0x3a281b,
    interior: 0x4a3524,
    accent: 0x7b5cd0,
    rug: 0x2f2347,
    hall: { floor: 0x4a423d, wall: 0x58504a, ceiling: 0x3a3430, door: 0x6a4a31 },
    /** Rough version: every jersey is this. */
    neutralJersey: 0x8b9099,
    plate: 0x23262d,
    logoSpot: 0x15161b,
    phoneBody: 0x0c0d10,
  },
  /** Company colours come in with the dressing; until then every jersey is neutral. */
  companyColours: false,
  /** The door swings into the room by this much (radians) when room:move:2 is 1. */
  doorOpen: 1.75,
  key: { at: [-0.3, 3.0, -0.6] as V3, to: [-1.02, 1.1, -4.48] as V3, color: 0xffcf9a, intensity: 95, angle: 0.34, penumbra: 0.6 },
  fill: { at: [0, 2.9, 4.0] as V3, to: [0, 0.9, -2.5] as V3, color: 0xffc58a, intensity: 80, angle: 1.15, penumbra: 1 },
  hemi: { sky: 0xffd9b0, ground: 0x4a3550, intensity: 1.6 },
  /** The light under the door and the spill beyond it (room:rise). At 0.35 the line already reads. */
  rise: { color: [1, 0.55, 0.2] as V3, line: 2.8, hall: 1.1, reach: 2.8, fan: 0.4 },
  /** The phone's glow on the hallway (room:spot:1). */
  phone: { colour: [0.7, 0.82, 1] as V3, strength: 1.5, radius: 0.9, screen: [0.12, 0.34, 0.95] as V3 },
  /** Self-lit share of the lit lockers (room:spot:2) and the plate exhibit's jersey (room:spot:3). */
  spot: { others: 0.16, shell: [1, 0.62, 0.3] as V3, shellStrength: 0.2, jersey: 0.5 },
} as const;
