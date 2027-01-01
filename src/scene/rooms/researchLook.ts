// The Film room's look (M5-A rough): every tunable value in one place, so a note changes one number.
// Pure data, no three import. Room local metres; the room's origin is z = 80 in the scene (layout.ts).
type V3 = readonly [number, number, number];

export const FILM_LOOK = {
  /** The room: x +-5, the screen wall at z = -6, the back wall at z = 4. */
  room: { halfWidth: 5, front: -6, back: 4, height: 4.4 },
  colours: { floor: 0x8a5a3e, wall: 0x41627f, ceiling: 0x24465f, bezel: 0xc98f5e },
  /** The tape's own colours (unlit; the room's lights never touch them). */
  tape: {
    wood: 0xcf9a62,
    woodOut: 0x6a5444,
    paint: 0x3f8fc0,
    line: 0xf2f1ea,
    pole: 0x4a7c9c,
    glass: 0xb9d6ee,
    frame: 0xe9eef2,
    rim: 0xe0661a,
    square: 0xd8541f,
    net: 0xf4f3ee,
    seam: 0x1a0e06,
    ball: 0xe0661a,
    hand: 0xc9a28c,
    /** Court distance (m from the eye) where the floodlit floor starts to fall into black, and where it is gone. */
    fade: [18, 70] as const,
    /** How far the colour drains under room:drape = 1, toward a cool grey. */
    drain: 0.12,
    glassAlpha: 0.22,
  },
  /** Tapes on the shelf: spines 1.4 x 0.6, two rows centred at y 0.63 and 1.28, shelf at z = -4.8. */
  shelf: { z: -4.8, spine: { width: 1.4, height: 0.6, depth: 0.22 }, rowY: [0.63, 1.28] as const, gap: 0.1 },
  whiteboard: { x: -3.7, y: 2.0, width: 1.9, height: 1.2 },
  projector: { at: [0, 3.9, 2.4] as V3, target: [0, 2.65, -6] as V3 },
  /** Real lights, scaled by their level. */
  fill: { sky: 0xffd8b4, ground: 0x4f6f90, intensity: 0.9 },
  rise: { at: [0, 3.9, 2.4] as V3, to: [0, 1.5, -5.2] as V3, color: 0xfff0d4, intensity: 120, angle: 0.55, penumbra: 0.8 },
  beam: { color: [1, 0.88, 0.64] as V3, strength: 0.17 },
  spot2: { glow: [0.16, 0.2, 0.22] as V3, strength: 0.9 },
} as const;
