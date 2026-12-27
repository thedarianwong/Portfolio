// Brand colours must come out of the screen as themselves. The renderer tone-maps the whole frame with AgX at the very end
// (WebGPURenderer has no per-material switch for it), and AgX pulls saturated colours toward grey and lifts darks: Vancity's
// red-orange comes out pink, navy comes out teal. So the plates, jerseys and ball are drawn unlit, and what they output is the
// colour that AgX turns back into the one they should show: found by a few corrective steps in the shader (`inverseAgxNode`) and,
// for checking, in plain numbers (`agx`, `nearestAgx`). Copied from three's AgXToneMapping (exposure 1).
/* eslint-disable @typescript-eslint/no-explicit-any -- TSL's node types do not compose through reassignment; the colours here are plain vec3 nodes */
import { clamp, log2, mat3, max, pow, vec3 } from 'three/tsl';

type N = any;

type V3 = readonly [number, number, number];
type M3 = readonly [V3, V3, V3]; // three columns, as three's mat3 takes them

const SRGB_TO_REC2020: M3 = [[0.6274, 0.0691, 0.0164], [0.3293, 0.9195, 0.088], [0.0433, 0.0113, 0.8956]];
const REC2020_TO_SRGB: M3 = [[1.6605, -0.1246, -0.0182], [-0.5876, 1.1329, -0.1006], [-0.0728, -0.0083, 1.1187]];
const INSET: M3 = [[0.856627153315983, 0.137318972929847, 0.11189821299995], [0.0951212405381588, 0.761241990602591, 0.0767994186031903], [0.0482516061458583, 0.101439036467562, 0.811302368396859]];
const OUTSET: M3 = [[1.1271005818144368, -0.1413297634984383, -0.14132976349843826], [-0.11060664309660323, 1.157823702216272, -0.11060664309660294], [-0.016493938717834573, -0.016493938717834257, 1.2519364065950405]];
const MIN_EV = -12.47393;
const MAX_EV = 4.026069;

const mulV = (m: M3, v: V3): V3 => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];

const poly = (x: number): number => 15.5 * x ** 6 - 40.14 * x ** 5 + 31.96 * x ** 4 - 6.868 * x ** 3 + 0.4298 * x ** 2 + 0.1191 * x - 0.00232;

/** AgX as three applies it (exposure 1): linear sRGB in, linear sRGB out, both 0..1. */
export function agx(c: V3): V3 {
  let v = mulV(INSET, mulV(SRGB_TO_REC2020, c));
  v = v.map((x) => Math.min(1, Math.max(0, (Math.log2(Math.max(x, 1e-10)) - MIN_EV) / (MAX_EV - MIN_EV)))) as unknown as V3;
  v = v.map(poly) as unknown as V3;
  v = mulV(OUTSET, v);
  v = v.map((x) => Math.max(0, x) ** 2.2) as unknown as V3;
  return mulV(REC2020_TO_SRGB, v).map((x) => Math.min(1, Math.max(0, x))) as unknown as V3;
}

/**
 * The linear colour whose `agx` is closest to `t` (scaled by `scale`, held below `ceiling` so nothing glares): start at the
 * target and correct by what AgX got wrong, `steps` times. Some saturated targets cannot be reached (AgX leaks light into the
 * weak channels of a strong colour), so the nearest reachable one is returned.
 */
export function nearestAgx(t: V3, ceiling = 0.85, steps = 8, scale = 1): V3 {
  const want = t.map((x) => Math.min(ceiling, Math.max(0, x * scale))) as unknown as V3;
  let c = [...want];
  for (let i = 0; i < steps; i++) {
    const f = agx(c as unknown as V3);
    c = c.map((v, j) => Math.max(0, v + want[j]! - f[j]!));
  }
  return c as unknown as V3;
}

const mat = (m: M3): N => mat3(vec3(...m[0]), vec3(...m[1]), vec3(...m[2]));

/** AgX on a vec3 node, as in three. */
function agxNode(c: N): N {
  let v: N = max(mat(INSET).mul(mat(SRGB_TO_REC2020).mul(c)), 1e-10);
  v = clamp(log2(v).sub(MIN_EV).div(MAX_EV - MIN_EV), 0, 1);
  const x2 = v.mul(v);
  const x3 = x2.mul(v);
  const x4 = x2.mul(x2);
  const p = x4.mul(x2).mul(15.5).sub(x4.mul(v).mul(40.14)).add(x4.mul(31.96)).sub(x3.mul(6.868)).add(x2.mul(0.4298)).add(v.mul(0.1191)).sub(0.00232);
  return clamp(mat(REC2020_TO_SRGB).mul(pow(max(mat(OUTSET).mul(p), 0), vec3(2.2))), 0, 1);
}

/**
 * The shader version of `nearestAgx`, on a vec3 node of the colour to show (linear). Exactly 0 in gives exactly 0 out, so a
 * room at level 0 stays black.
 */
export function inverseAgxNode(target: unknown, ceiling = 0.85, steps = 8, scale = 1): unknown {
  const t: N = clamp((target as N).mul(scale), 0, ceiling);
  let c: N = t;
  for (let i = 0; i < steps; i++) c = max(c.add(t.sub(agxNode(c))), 0);
  return c.mul(clamp(max(max(t.r, t.g), t.b).mul(500), 0, 1));
}
