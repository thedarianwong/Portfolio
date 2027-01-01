// Press Conference and Shoot Around: the numbers the camera and the scene share (docs/specs/m5-b2-press-and-shoot-around.md).
// The only copy; src/scene reads it too. No imports, so any chunk can load it. Metres, seconds, degrees.
// Shoot Around is in court coordinates; the Press Conference in its room's own (origin z = -80, forward is -z).

interface Point {
  x: number;
  y: number;
  z: number;
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const clamp = (k: number): number => Math.min(1, Math.max(0, k));
const smooth = (k: number): number => clamp(k) ** 2 * (3 - 2 * clamp(k));

// --- Shoot Around ---------------------------------------------------------------------------------------

/**
 * The visitor's eyes: at the three-point line, in the air after the step back, and standing at `end`: to the right of
 * the shot and a little further back, so the arc is a curve. A phone (taller than wide) stands nearer to its line.
 */
export const SHOOT_STAND = {
  line: { x: 0, y: 1.6, z: -4.6 },
  stepback: { x: 0, y: 1.75, z: -3.4 },
  end: { x: 2, y: 1.6, z: -2 },
  endTall: { x: 0.68, y: 1.6, z: -2.3 },
} as const;

/** The shot: where the ball leaves the hand, the middle of the front rim, and the top of the arc. */
export const SHOT = { release: { x: 0.1, y: 2.25, z: -4.35 }, rim: { x: 0, y: 3.05, z: -12.42 }, apex: 5.6, gravity: 9.81 } as const;

const UP = Math.sqrt((2 * (SHOT.apex - SHOT.release.y)) / SHOT.gravity);
/** Real time from the hand to the rim: 1.54 s. */
export const FLIGHT_SECONDS = UP + Math.sqrt((2 * (SHOT.apex - SHOT.rim.y)) / SHOT.gravity);

/** The arc by time: 0 the hand .. 1 the rim. */
export function arcAt(k: number): Point {
  const t = k * FLIGHT_SECONDS;
  return {
    x: mix(SHOT.release.x, SHOT.rim.x, k),
    y: SHOT.apex - (SHOT.gravity / 2) * (t - UP) ** 2,
    z: mix(SHOT.release.z, SHOT.rim.z, k),
  };
}

/** Radius of the ball: how high its middle is when it lies on the floor. Its place on the standing court is BALL_AT (courtLayout.ts). */
const RADIUS = 0.12;
/** After the rim: the speed (m/s) the net leaves it, then its bounces (seconds in the air each). */
const DROP = { speed: 2.5, bounces: [0.5, 0.2] } as const;
const FALL = (Math.sqrt(DROP.speed ** 2 + 2 * SHOT.gravity * (SHOT.rim.y - RADIUS)) - DROP.speed) / SHOT.gravity;
/** Real time from the rim to lying still under the hoop: 1.26 s. */
export const DROP_SECONDS = FALL + DROP.bounces[0] + DROP.bounces[1];

/** `shoot:flight` when the ball is in the rim. Below it the level is the arc, evenly; above it the drop, evenly, to 1: at rest under the hoop. */
export const RIM_LEVEL = 0.8;

/** The ball at a `shoot:flight` level (once `shoot:play` is 1). */
export function ballInFlight(flight: number): Point {
  if (flight <= RIM_LEVEL) return arcAt(clamp(flight / RIM_LEVEL));
  const { x, y, z } = SHOT.rim;
  let t = clamp((flight - RIM_LEVEL) / (1 - RIM_LEVEL)) * DROP_SECONDS;
  if (t < FALL) return { x, y: y - DROP.speed * t - (SHOT.gravity / 2) * t * t, z };
  t -= FALL;
  for (const air of DROP.bounces) {
    if (t < air) return { x, y: RADIUS + (SHOT.gravity / 2) * t * (air - t), z };
    t -= air;
  }
  return { x, y: RADIUS, z };
}

/**
 * `shoot:play`, in order: up off the floor until `caught`, two dribbles until `dribbled`, gathered in the step back
 * until `steppedBack`, then the push to the release at 1. From `caught` on it is an even clock (2.5 s).
 */
export const PLAY = { caught: 0.2, dribbled: 0.584, steppedBack: 0.84 } as const;
/** Heights of the ball's middle, and how far it is ahead (-z) and to the right of the eyes. */
const HAND = { y: 1, ahead: 1.2, right: 0.18 } as const;
/** Where a dribble meets the floor: pushed ahead, so it stays in the picture. */
const FLOOR_AHEAD = 1.8;
const CHEST = { y: 1.5, ahead: 0.85, right: 0.12 } as const;
const RELEASE = { y: SHOT.release.y, ahead: SHOOT_STAND.stepback.z - SHOT.release.z, right: SHOT.release.x } as const;
const DRIBBLES = 2;

/** The ball at a `shoot:play` level: `eyes` is where the camera is now, `floor` where the ball lies on the standing court. */
export function ballInPlay(play: number, eyes: { x: number; z: number }, floor: Point): Point {
  const by = (h: { y: number; ahead: number; right: number }): Point => ({ x: eyes.x + h.right, y: h.y, z: eyes.z - h.ahead });
  if (play < PLAY.caught) {
    const [k, hand] = [smooth(play / PLAY.caught), by(HAND)];
    return { x: mix(floor.x, hand.x, k), y: mix(floor.y, hand.y, k), z: mix(floor.z, hand.z, k) };
  }
  if (play < PLAY.dribbled) {
    // Hangs at the hand, hits the floor hard half way through each dribble.
    const u = (((play - PLAY.caught) / (PLAY.dribbled - PLAY.caught)) * DRIBBLES) % 1;
    const down = 1 - Math.abs(2 * u - 1);
    return by({ y: mix(HAND.y, RADIUS, down ** 2), ahead: mix(HAND.ahead, FLOOR_AHEAD, down), right: HAND.right });
  }
  const gathering = play < PLAY.steppedBack;
  const [a, b] = gathering ? [HAND, CHEST] : [CHEST, RELEASE];
  const k = gathering ? smooth((play - PLAY.dribbled) / (PLAY.steppedBack - PLAY.dribbled)) : clamp((play - PLAY.steppedBack) / (1 - PLAY.steppedBack)) ** 2;
  return by({ y: mix(a.y, b.y, k), ahead: mix(a.ahead, b.ahead, k), right: mix(a.right, b.right, k) });
}

/** What the visitor looks at from SHOOT_STAND.end, and on a phone from .endTall: the arc, the rim and every sign. */
export const SHOOT_LOOK = { x: -0.35, y: 4.7, z: -8.6 } as const;
export const SHOOT_LOOK_TALL = { x: -0.33, y: 4.15, z: -8.6 } as const;

/** Slow motion: seconds the ball takes from the hand to the rim (FLIGHT_SECONDS at real speed). Seven signs pass every 0.44 s. */
export const SLOW_SECONDS = 3.5;

/** The end view: where the eyes are, and radians to the right and up they look. */
const viewOf = (eye: Point, look: Point) => {
  const [dx, dy, dz] = [look.x - eye.x, look.y - eye.y, eye.z - look.z];
  return { eye, yaw: Math.atan2(dx, dz), tilt: Math.atan2(dy, Math.hypot(dx, dz)) };
};
const WIDE = viewOf(SHOOT_STAND.end, SHOOT_LOOK);
const TALL = viewOf(SHOOT_STAND.endTall, SHOOT_LOOK_TALL);

/**
 * The interests' signs, an icon with its name under it, in the order the ball passes them: up the left of the arc,
 * one over its top (with an odd number), and down the right. All measures are shares of how deep in the end view a sign
 * is, so all look the same size: 118 x 142 px at 1280x800, 109 x 130 px on a phone, where the longest name is then 12 px.
 */
export const SIGNS = {
  most: 7,
  /** `aside`: from the middle of the view to a column; `left`, `right`: how high its middle is; `pitch`: from sign to sign; `top`, `over`: the one over the arc, its height and how far right. On a phone the right column sits higher, so its first name clears the jumbotron's. */
  wide: { width: 0.15, height: 0.18, aside: 0.455, left: 0.01, right: -0.09, pitch: 0.215, top: 0.305, over: 0 },
  tall: { width: 0.194, height: 0.2328, aside: 0.217, left: -0.12, right: -0.05, pitch: 0.27, top: 0.415, over: -0.013 },
  /** As the ball passes, the icon flashes up at `scale` times its size for `seconds`, one at a time. There is room for it. */
  flash: { scale: 1.25, seconds: 0.35 },
  /** SignSpot.tilt of the wide view. */
  tilt: WIDE.tilt,
} as const;

export interface SignSpot extends Point {
  width: number;
  height: number;
  /** Radians about y, then about x (Euler order YXZ): the sign faces the visitor at `end` squarely. */
  turn: number;
  tilt: number;
  /** Its line of light: from this point on the sign's edge (the one over the arc: the bottom, a column: the side to the arc) .. */
  tie: Point;
  /** .. to this point of the arc, where the ball is as it passes. */
  on: Point;
  /** `shoot:flight` at that moment: the icon's flash and the sound start here. */
  flight: number;
}

/** `shoot:flight` as the ball passes sign `i` (from 0) of `n`: equal steps of time along the arc, u = 1/(n + 1) to n/(n + 1). */
export const passAt = (i: number, n: number): number => (RIM_LEVEL * (i + 1)) / (n + 1);

/** Sign `i` (from 0) of `n`, in the order of the list, as deep in the view as its point of the arc. `tall`: the window is taller than wide. */
export function signAt(i: number, n: number, tall = false): SignSpot {
  const { eye, yaw, tilt } = tall ? TALL : WIDE;
  const { width, height, aside, left, right, pitch, top, over } = tall ? SIGNS.tall : SIGNS.wide;
  const on = arcAt((i + 1) / (n + 1));
  // 0 over the top, below it up the left side, above it down the right side.
  const side = Math.sign(2 * i - (n - 1));
  const row = (side < 0 ? i : n - 1 - i) - (Math.floor(n / 2) - 1) / 2;
  const across = side === 0 ? over : side * aside;
  const high = side === 0 ? top : (side < 0 ? left : right) + pitch * row;
  const [sy, cy, st, ct] = [Math.sin(yaw), Math.cos(yaw), Math.sin(tilt), Math.cos(tilt)];
  const deep = ((on.x - eye.x) * sy + (eye.z - on.z) * cy) * ct + (on.y - eye.y) * st;
  const at = (a: number, h: number): Point => ({ x: eye.x + deep * (sy * ct + a * cy - h * sy * st), y: eye.y + deep * (st + h * ct), z: eye.z - deep * (cy * ct - a * sy - h * cy * st) });
  return {
    ...at(across, high),
    width: width * deep,
    height: height * deep,
    turn: -yaw,
    tilt,
    tie: side === 0 ? at(over, high - height / 2) : at(across - (side * width) / 2, high),
    on,
    flight: passAt(i, n),
  };
}

/** The flash of sign `i` of `n`: 0 until the ball passes, 1 when it is over (SIGNS.flash.seconds later, in slow motion). */
export const signFlash = (i: number, n: number, flight: number): number => clamp((flight - passAt(i, n)) / ((RIM_LEVEL * SIGNS.flash.seconds) / SLOW_SECONDS));

/**
 * How lit sign `i` of `n` is, 0 to 1: from the moment the ball passes it. With reduced motion the ball is already
 * down (`flight` 1, every flash over) and `shoot:key` lights them one after the other.
 */
export function signLevel(i: number, n: number, flight: number, key: number): number {
  return smooth(signFlash(i, n, flight) * 5) * smooth(key * (n + 1) - i);
}

// --- Press Conference -----------------------------------------------------------------------------------

export const PRESS_SET = {
  room: { width: 14, depth: 16, height: 4.6 },
  /** From `front` back to the wall behind; its floor is `height` up. */
  stage: { width: 9, height: 0.6, front: 0, back: 4.2 },
  /** Three steps up to the stage in the +x direction, on the visitor's way in. */
  steps: { count: 3, fromX: -5.4, toX: -4.5, fromZ: 2.2, toZ: 3.4 },
  /** Where the camera stands up from the tunnel: keep this corner free. */
  entrance: { x: -6.6, z: 3.6 },
  /** `top` is above the stage. */
  table: { x: 0, z: 0.7, width: 4.4, depth: 0.8, top: 0.75 },
  /** The chair, and the eyes of the visitor in it (above the room's floor). */
  seat: { x: 0, z: 1.7, eyes: { x: 0, y: 1.8, z: 1.55 } },
  reporters: { rows: 4, perRow: 8, firstZ: -2.4, lastZ: -7.5 },
  /** The one who asks: second row, a little right of the middle, so a phone has them above the panel. `hand` is the raised hand's height. */
  asker: { x: 0.65, z: -4.1, hand: 1.75 },
} as const;
