// Readable things (ADR-005): the jumbotron's words, names on flags and plates, jerseys, tapes, signs. The film pass must never
// lay light over them, so every mesh that carries words is marked here, and each frame the marked meshes' boxes are projected to
// the screen and drawn into a small mask the film pass reads. This follows the pieces wherever the camera is (every stop, every
// screen shape, mid-walk), instead of guessing that words sit in the middle of the picture.
import * as THREE from 'three/webgpu';

/** Marks a mesh as carrying words: the film keeps light off it. */
export function markReadable<T extends THREE.Object3D>(o: T): T {
  o.userData.readable = true;
  return o;
}

/** Every marked mesh under a root. Collected once when a set is built, not each frame. */
export function collectReadable(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o.userData.readable === true && (o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}

/** A zone larger than this share of the screen is not lettering (a wall, a floor): it is dropped. */
export const MAX_ZONE = 0.12;

/** A box on the screen in 0..1, x to the right and y up (the film pass's screenUV). */
export interface ClearRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The mask's size in texels. Coarse on purpose: the texture's own filtering is the soft edge. */
export const MASK_W = 96;
export const MASK_H = 54;
/** Grown on every side, as a share of the screen, so the edge of the light falls clear of the letters. */
export const MASK_MARGIN = 0.008;

const corner = new THREE.Vector3();
const local = new THREE.Box3();

/** The screen box of a mesh's own bounding box, or null when it is behind the camera or off screen. */
export function projectMesh(mesh: THREE.Mesh, camera: THREE.Camera): ClearRect | null {
  // An instanced mesh's own box holds all its instances (signs laid in a row); a plain one's is its geometry's.
  const inst = mesh as THREE.InstancedMesh;
  if (inst.isInstancedMesh) {
    if (!inst.boundingBox) inst.computeBoundingBox();
    local.copy(inst.boundingBox as THREE.Box3);
  } else {
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    local.copy(geo.boundingBox as THREE.Box3);
  }
  mesh.updateWorldMatrix(true, false);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const x of [local.min.x, local.max.x])
    for (const y of [local.min.y, local.max.y])
      for (const z of [local.min.z, local.max.z]) {
        corner.set(x, y, z).applyMatrix4(mesh.matrixWorld);
        // Behind the near plane the projection flips and a zone would be a guess: no zone (the words are then too close to be in view).
        if (corner.clone().applyMatrix4(camera.matrixWorldInverse).z >= -0.01) return null;
        corner.project(camera);
        x0 = Math.min(x0, corner.x);
        x1 = Math.max(x1, corner.x);
        y0 = Math.min(y0, corner.y);
        y1 = Math.max(y1, corner.y);
      }
  const r = { x0: x0 * 0.5 + 0.5, y0: y0 * 0.5 + 0.5, x1: x1 * 0.5 + 0.5, y1: y1 * 0.5 + 0.5 };
  if (r.x1 < 0 || r.y1 < 0 || r.x0 > 1 || r.y0 > 1) return null;
  return (r.x1 - r.x0) * (r.y1 - r.y0) > MAX_ZONE ? null : r;
}

/** Fills the mask (one byte a texel, row 0 at the bottom): 255 inside any rect grown by the margin, 0 elsewhere. */
export function fillMask(data: Uint8Array, rects: readonly ClearRect[]): void {
  data.fill(0);
  for (const r of rects) {
    const xa = Math.max(0, Math.floor((r.x0 - MASK_MARGIN) * MASK_W));
    const xb = Math.min(MASK_W - 1, Math.ceil((r.x1 + MASK_MARGIN) * MASK_W) - 1);
    const ya = Math.max(0, Math.floor((r.y0 - MASK_MARGIN) * MASK_H));
    const yb = Math.min(MASK_H - 1, Math.ceil((r.y1 + MASK_MARGIN) * MASK_H) - 1);
    for (let y = ya; y <= yb; y++) data.fill(255, y * MASK_W + xa, y * MASK_W + xb + 1);
  }
  blur(data);
}

/** Two passes of a 5-texel box blur each way, so the zone's edge is a wide soft slope, not a line. */
function blur(data: Uint8Array): void {
  const tmp = new Uint8Array(data.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < MASK_H; y++)
      for (let x = 0; x < MASK_W; x++) {
        let t = 0;
        for (let k = -2; k <= 2; k++) t += data[y * MASK_W + Math.min(MASK_W - 1, Math.max(0, x + k))] as number;
        tmp[y * MASK_W + x] = t / 5;
      }
    for (let y = 0; y < MASK_H; y++)
      for (let x = 0; x < MASK_W; x++) {
        let t = 0;
        for (let k = -2; k <= 2; k++) t += tmp[Math.min(MASK_H - 1, Math.max(0, y + k)) * MASK_W + x] as number;
        data[y * MASK_W + x] = t / 5;
      }
  }
}
