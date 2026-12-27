// The Film room's tape (M5): real geometry around a fixed eye that flattens onto the screen along the eye's own
// lines of sight. Pure numbers and maths, no three.js import; rooms/researchTape.ts builds the meshes and the shader.
import type { Vec3 } from '../types';

export const TAPE = {
  /** Where the camera stands while the tape plays, in the room's own coordinates. Tape height 2.9 m = 2.65 m here. */
  eye: { x: 0, y: 2.65, z: -3.9 } as Vec3,
  /** The tape's floor sits this far below the room's floor, so the eye is 3.5 m above it. */
  floorDrop: 0.25,
  /** The screen in the end wall: its centre height is the eye's, so the frozen picture is centred on the camera. */
  screen: { z: -6, width: 4, height: 2.25 },
  /** The flattened tape sits this far behind the opening; the wall masks what overflows it. */
  behind: 0.02,
  /** Nothing of the tape is nearer to the eye than this along the view direction. */
  minAhead: 0.2,
  /** Court metres that slide under the runner (room:move:1). */
  slide: 11,
} as const;

/** The plane the tape flattens onto. */
export const FLAT_Z = TAPE.screen.z - TAPE.behind;
export const FLOOR_Y = -TAPE.floorDrop;

/** Central projection from the eye onto the flat plane. Every point must be at least `minAhead` in front of the eye. */
export function flattenPoint(p: Vec3): Vec3 {
  const rx = p.x - TAPE.eye.x;
  const ry = p.y - TAPE.eye.y;
  const rz = p.z - TAPE.eye.z;
  const k = (FLAT_Z - TAPE.eye.z) / rz;
  return { x: TAPE.eye.x + rx * k, y: TAPE.eye.y + ry * k, z: FLAT_Z };
}

/** True when the tape may show the point: in front of the eye by at least `minAhead`. */
export function isAhead(p: Vec3): boolean {
  return TAPE.eye.z - p.z >= TAPE.minAhead - 1e-9;
}

/** The share of 0..1 `level` that has passed `from`..`to`, eased. Used for the runner's jump. */
export function ramp(level: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (level - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** The hoop, in room coordinates before the court slides: glass 1.6 m ahead of the eye, rim at 3.05 m on the tape. */
export const HOOP = {
  glassZ: -5.5,
  boardWidth: 1.8,
  boardHeight: 1.05,
  /** Bottom of the board: 2.9 m on the tape. */
  boardBottom: 2.65,
  /** Rim height: 3.05 m on the tape. */
  rimY: 2.8,
  rimRadius: 0.225,
  /** The rim stands this far out from the glass. */
  rimOut: 0.15,
  ballRadius: 0.12,
  netLength: 0.4,
} as const;
export const RIM_CENTRE: Vec3 = { x: 0, y: HOOP.rimY, z: HOOP.glassZ + HOOP.rimOut + HOOP.rimRadius };

/** The layup, in seconds from the start of room:move:2 (5.0 s of the walk-in to 6.6 s). Plain gravity, one bounce off the glass. */
export const LAYUP = {
  duration: 1.6,
  /** The ball leaves the hand. */
  release: 0.6,
  /** From release to the glass, and from the glass to the middle of the rim. */
  toGlass: 0.3,
  toRim: 0.28,
  gravity: 9.8,
  /** Where the ball's middle touches the glass. */
  glass: { x: 0.05, y: 3.2, z: HOOP.glassZ + HOOP.ballRadius } as Vec3,
  /** How far the net stops the ball under the rim, and how fast (per second, down and sideways). */
  netStop: 0.27,
  lateralStop: 0.05,
  lateralRate: 30,
  /** The hand's rest point (camera space: x right, y up, -z ahead), where it taps the ball, and where it goes. */
  rest: { x: 0.14, y: -0.3, z: -1.1 } as Vec3,
  hold: { x: 0.08, y: 0.12, z: -0.95 } as Vec3,
  away: { x: 0.5, y: -1.2, z: -0.7 } as Vec3,
  followThrough: 0.25,
  /** Dribbles over room:move:1: the ball is in the hand at 0, 0.5 and 1 and hits the floor between. */
  dribbles: 2,
} as const;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });
const add3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });

/** The two ballistic legs of the shot from `release`: velocities that hit the glass in `toGlass` s, then the rim's middle. */
function shotLegs(release: Vec3): { v1: Vec3; v2: Vec3; vin: number; lateral: { x: number; z: number } } {
  const g = LAYUP.gravity;
  const t1 = LAYUP.toGlass;
  const t2 = LAYUP.toRim;
  const G = LAYUP.glass;
  const v1 = { x: (G.x - release.x) / t1, y: (G.y - release.y + 0.5 * g * t1 * t1) / t1, z: (G.z - release.z) / t1 };
  const v2 = { x: (RIM_CENTRE.x - G.x) / t2, y: (RIM_CENTRE.y - G.y + 0.5 * g * t2 * t2) / t2, z: (RIM_CENTRE.z - G.z) / t2 };
  return { v1, v2, vin: -(v2.y - g * t2), lateral: { x: v2.x, z: v2.z } };
}

/**
 * Seconds since the start of room:move:2 for a level of it. The walk-in runs the level 0 to 0.375 over the first 0.6 s on
 * power1.in (level = 0.375 p^2) and 0.375 to 1 over the next 1.0 s on power1.out, so the ball is put through the inverse.
 */
export function m2Seconds(level: number): number {
  const m = Math.min(1, Math.max(0, level));
  if (m <= 0.375) return LAYUP.release * Math.sqrt(m / 0.375);
  const q = (m - 0.375) / 0.625;
  return LAYUP.release + (1 - Math.sqrt(1 - q)) * (LAYUP.duration - LAYUP.release);
}

export interface LayupPose {
  /** The ball's middle and the point where a hand holds it, in room coordinates. */
  ball: Vec3;
  hand: Vec3;
  /** Backspin angle, radians. */
  spin: number;
  /** The ball's height under the rim (positive = below), 9 when it is not in the net's reach. */
  netBall: number;
  /** Sideways sway of the net's lower rings, metres, signed. */
  netSway: number;
}

/**
 * Everything that moves in the tape, as a pure function of the two levels and the camera. `toWorld` turns a point in camera
 * space (x right, y up, -z ahead) into the room's coordinates, so the hand and the dribbled ball stay with the eyes.
 */
export function layupPose(m1: number, m2: number, toWorld: (v: Vec3) => Vec3): LayupPose {
  const rest = toWorld(LAYUP.rest);
  const floorBall = FLOOR_Y + HOOP.ballRadius;
  // Dribbles: a parabola between the hand (peak) and the floor, hand-high at m1 = 0, 0.5 and 1.
  const tau = ((m1 * LAYUP.dribbles + 0.5) % 1 + 1) % 1;
  const bounce = 4 * tau * (1 - tau);
  const dribbleY = lerp(floorBall, rest.y, bounce);
  const t = m2Seconds(m2);
  const hold = toWorld(LAYUP.hold);
  const release = hold;
  let ball: Vec3;
  let hand: Vec3;
  let spin = -3 * t - 5 * m1;
  let netBall = 9;
  let netSway = 0;
  if (t <= 0) {
    ball = { x: rest.x, y: dribbleY, z: rest.z };
    hand = { x: rest.x, y: Math.max(dribbleY, rest.y - 0.08), z: rest.z };
  } else if (t < LAYUP.release) {
    // The hand lifts the ball from the dribble to the release point along a smooth arc.
    const k = ease(t / LAYUP.release);
    const p = mix3(rest, release, k);
    ball = { x: p.x, y: p.y + Math.sin(Math.PI * k) * 0.06, z: p.z };
    hand = ball;
  } else {
    const s = t - LAYUP.release;
    const { v1, v2, vin, lateral } = shotLegs(release);
    const g = LAYUP.gravity;
    const t1 = LAYUP.toGlass;
    const t2 = LAYUP.toRim;
    if (s <= t1) {
      ball = { x: release.x + v1.x * s, y: release.y + v1.y * s - 0.5 * g * s * s, z: release.z + v1.z * s };
    } else if (s <= t1 + t2) {
      const u = s - t1;
      ball = { x: LAYUP.glass.x + v2.x * u, y: LAYUP.glass.y + v2.y * u - 0.5 * g * u * u, z: LAYUP.glass.z + v2.z * u };
    } else {
      // Through the rim, then the net takes the speed away: exponential, so it settles without a bounce.
      const u = s - t1 - t2;
      const k = vin / LAYUP.netStop;
      const kl = LAYUP.lateralRate;
      const speed = Math.hypot(lateral.x, lateral.z) || 1;
      const drift = LAYUP.lateralStop * (1 - Math.exp(-kl * u));
      ball = {
        x: RIM_CENTRE.x + (lateral.x / speed) * drift,
        y: RIM_CENTRE.y - (vin / k) * (1 - Math.exp(-k * u)),
        z: RIM_CENTRE.z + (lateral.z / speed) * drift,
      };
      netSway = Math.exp(-3.5 * u) * Math.sin(2 * Math.PI * 4.5 * u) * 0.035;
    }
    const under = RIM_CENTRE.y - ball.y;
    if (under > -0.1) netBall = under;
    // The hand follows through up and ahead, then lowers out of the view.
    const ft = ease(s / LAYUP.followThrough);
    const through = add3(release, { x: 0.05, y: 0.1, z: -0.1 });
    const drop = ease((t - 0.85) / (LAYUP.duration - 0.85));
    hand = mix3(mix3(release, through, ft), toWorld(LAYUP.away), drop);
    spin = -3 * LAYUP.release - 11 * s;
  }
  return { ball, hand, spin, netBall, netSway };
}

/** Court markings, in court metres: x across, z along from the baseline (0) toward the camera. FIBA-ish. */
export const COURT = {
  halfWidth: 7.5,
  laneHalf: 2.45,
  freeThrow: 5.8,
  circle: 1.8,
  arcRadius: 6.75,
  arcCentre: 1.575,
  arcStraightHalf: 6.6,
  halfCourt: 14,
  /** The board stands this far inside the baseline. */
  boardIn: 1.2,
} as const;
