// The Hall of Fame's look (M4-2): every tunable value in one place, so a note changes one number.
// Pure data, no three import.
type V3 = readonly [number, number, number];

export const WALK_LOOK = {
  /** Key spot with shadows. Sits forward of the entrance so the first flags are lit from the front. */
  key: { at: [0, 11, 7] as V3, to: [0, 0, -9] as V3, color: 0xffe4b4, intensity: 300, angle: 0.85, penumbra: 0.7 },
  /** Soft sky-and-floor fill: no flat ambient. */
  fill: { sky: 0xe6f3fa, ground: 0x94705a, intensity: 0.95 },
  /** One red rim from the far end, behind the columns. */
  rim: { at: [0, 4.5, -12.5] as V3, color: 0xffc069, intensity: 70 },
  stone: { wall: 0xa07c62, vault: 0xb89476, floor: 0xffffff },
  /** Warm uplight on the walls and vault, strongest at the floor: self-lit by room:fill, not a light. */
  uplight: { color: [1, 0.82, 0.5] as V3, wallColor: [1, 0.78, 0.56] as V3, wall: 0.11, vault: 0.6, height: 10 },
  column: { red: 0xd8cfbc, glow: [1, 0.78, 0.46] as V3, gold: [1, 0.62, 0.22] as V3, strength: 0.16, front: 9.4, soft: 3.2, hot: [0.8, 3.4] as const, roughness: 0.4, specular: 0.45 },
  gold: { color: 0xdcaa4a, metalness: 0.85, roughness: 0.32, glow: 0.05, env: 1.35 },
  /** Floor pools of orange light at the column bases (room:rise). */
  pool: { color: [1, 0.72, 0.36] as V3, strength: 0.3, streak: 0.2, size: 3.4, frame: [1, 0.76, 0.4] as V3 },
  flag: { glow: 0.42, sway: 0.06 },
  /** What an unlit frame still shows while the walk is on: a faint gold edge and a dim face, tied to room:rise or room:fill. */
  frame: { edge: 0.2, face: 0.2, side: 0.82, centre: 1, halo: 0.34, hover: 0.5, hoverLift: 0.2 },
  wallGlow: { inner: 1.8, outer: 7.2 },
  /** The beam over the centre frame; `side`: the shorter beams over the other two, `top` metres above their middle, scaled `long` and `wide`. */
  cone: { strength: 0.13, side: { strength: 0.2, top: 3.05, long: 0.62, wide: 0.8 } },
  /** Texture widths in px per quality tier; face is the width of a side frame's plaque (the centre one scales up with it). */
  texture: { low: { flag: 320, face: 384 }, medium: { flag: 512, face: 576 }, high: { flag: 768, face: 768 } },
} as const;
