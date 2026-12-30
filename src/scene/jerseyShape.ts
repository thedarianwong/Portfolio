// The rafter jersey's outline and its one even band. The Blender model (blender/jersey.py, BAND_W) and the coded stand-in draw the same
// silhouette with the same band all round (hem, sides, armholes, the neck's lowest point), so the swap does not show. Metres of a jersey
// 1.0 wide and 1.5 high at the chest line; the cloth is scaled by JERSEY_SCALE where it hangs. No three.js drawing here, only shapes.
import * as THREE from 'three/webgpu';

/** The band, metres: the width of the model's side band, and now of the hem and the neck as well. Keep equal to BAND_W in jersey.py. */
export const BAND_W = 0.055;
/** The model's UV u is the distance to the outline over this (metres): the shader draws the band where it is under BAND_W. Keep equal to DIST_SCALE in jersey.py. */
export const DIST_SCALE = 0.2;
/** The model's measurements, metres: hem and chest line, top, and the lowest point of the neck. */
export const JERSEY_Y = { hem: -0.75, top: 0.75, neck: 0.3 } as const;
/** The model's whole mesh runs from the hem to the top of its hanger cord; the painted cell is mapped onto this height. */
export const MODEL_Y = { min: -0.75, max: 0.988 } as const;

/** Jersey silhouette: tank top with armholes and a scooped neck, centred, about 1.0 x 1.5 m. */
export function jerseyShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.75);
  s.lineTo(0.5, -0.75);
  s.lineTo(0.5, 0.05);
  s.quadraticCurveTo(0.34, 0.2, 0.4, 0.75);
  s.lineTo(0.22, 0.75);
  s.quadraticCurveTo(0.15, 0.3, 0, 0.3);
  s.quadraticCurveTo(-0.15, 0.3, -0.22, 0.75);
  s.lineTo(-0.4, 0.75);
  s.quadraticCurveTo(-0.34, 0.2, -0.5, 0.05);
  s.closePath();
  return s;
}

/** The outline's points moved `d` metres inward everywhere (mitred at the corners): the edge of the body inside the band. */
export function insetPoints(points: readonly THREE.Vector2[], d: number): THREE.Vector2[] {
  const pts = points.filter((p, i) => i === 0 || p.distanceTo(points[i - 1] as THREE.Vector2) > 1e-6);
  if (pts.length > 1 && (pts[0] as THREE.Vector2).distanceTo(pts[pts.length - 1] as THREE.Vector2) < 1e-6) pts.pop();
  let area = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as THREE.Vector2;
    area += p.x * q.y - q.x * p.y;
  });
  const ccw = area > 0;
  return pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length] as THREE.Vector2;
    const b = pts[(i + 1) % pts.length] as THREE.Vector2;
    const n = (u: THREE.Vector2, v: THREE.Vector2): THREE.Vector2 => {
      const e = v.clone().sub(u).normalize();
      return ccw ? new THREE.Vector2(-e.y, e.x) : new THREE.Vector2(e.y, -e.x); // the inward side
    };
    const n1 = n(a, p);
    const n2 = n(p, b);
    const m = n1.clone().add(n2);
    const len = m.length();
    if (len < 1e-6) return p.clone().addScaledVector(n1, d);
    m.divideScalar(len);
    return p.clone().addScaledVector(m, d / Math.max(0.35, m.dot(n1)));
  });
}

export function bodyShape(d = BAND_W): THREE.Shape {
  return new THREE.Shape(insetPoints(jerseyShape().getPoints(12), d));
}

/** Half the width of the cloth at height y (the armhole's outer edge): 0.5 below the armhole, narrowing to 0.4 at the top. */
export function halfWidthAt(y: number): number {
  if (y <= 0.05) return 0.5;
  // The armhole is a quadratic Bezier (0.5, 0.05) (0.34, 0.2) (0.4, 0.75), monotone in y.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2;
    const yt = (1 - t) ** 2 * 0.05 + 2 * (1 - t) * t * 0.2 + t * t * 0.75;
    if (yt < y) lo = t;
    else hi = t;
  }
  const t = (lo + hi) / 2;
  return (1 - t) ** 2 * 0.5 + 2 * (1 - t) * t * 0.34 + t * t * 0.4;
}

/**
 * Where the lettering goes, in metres up the jersey (y of the model, up is positive). The name and the number are one group, centred
 * between the neck's band and the hem's band (optically: a hair high), so the clear space above the name is at least half its letter
 * height, and the number stays the hero. `nameH` and `numberH` are letter (cap) heights in metres.
 */
export function chestLayout(nameH: number, numberH: number, gap = 0.07, lift = 0.015): { nameTop: number; nameBottom: number; numberTop: number; numberBottom: number; clearTop: number; clearBottom: number } {
  const top = JERSEY_Y.neck - BAND_W; // under the neck band
  const bottom = JERSEY_Y.hem + BAND_W; // over the hem band
  const group = nameH + gap + numberH;
  const space = top - bottom - group;
  const clearTop = space / 2 - lift;
  const nameTop = top - clearTop;
  const nameBottom = nameTop - nameH;
  const numberTop = nameBottom - gap;
  const numberBottom = numberTop - numberH;
  return { nameTop, nameBottom, numberTop, numberBottom, clearTop, clearBottom: numberBottom - bottom };
}
