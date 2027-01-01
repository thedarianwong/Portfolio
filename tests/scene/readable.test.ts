// Readable things: marked meshes are found, projected to the screen and drawn into the mask the film pass reads.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { collectReadable, fillMask, markReadable, MASK_H, MASK_W, projectMesh } from '../../src/scene/readable';

const cam = (): THREE.PerspectiveCamera => {
  const c = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  c.position.set(0, 0, 5);
  c.updateMatrixWorld();
  return c;
};
const plane = (x = 0, y = 0, z = 0): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5));
  m.position.set(x, y, z);
  return m;
};

describe('markReadable and collectReadable', () => {
  it('finds marked meshes anywhere under a root, and only those', () => {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    const a = markReadable(plane());
    const b = plane();
    inner.add(a);
    root.add(inner, b);
    expect(collectReadable(root)).toEqual([a]);
  });
});

describe('projectMesh', () => {
  it('a plate at the centre of the view covers the centre of the screen, y up', () => {
    const r = projectMesh(plane(), cam());
    expect(r).not.toBeNull();
    expect(r!.x0).toBeLessThan(0.5);
    expect(r!.x1).toBeGreaterThan(0.5);
    expect((r!.x0 + r!.x1) / 2).toBeCloseTo(0.5, 2);
    expect((r!.y0 + r!.y1) / 2).toBeCloseTo(0.5, 2);
  });
  it('a plate above the centre projects to the upper half', () => {
    const r = projectMesh(plane(0, 1), cam());
    expect(r!.y0).toBeGreaterThan(0.5);
  });
  it('moves with the camera, so any stop and any screen shape is followed', () => {
    const c = cam();
    const before = projectMesh(plane(1, 0), c)!;
    c.position.x = 1;
    c.updateMatrixWorld();
    const after = projectMesh(plane(1, 0), c)!;
    expect((after.x0 + after.x1) / 2).toBeCloseTo(0.5, 2);
    expect((before.x0 + before.x1) / 2).toBeGreaterThan(0.5);
    c.aspect = 9 / 19;
    c.updateProjectionMatrix();
    c.position.x = 0;
    c.updateMatrixWorld();
    const tall = projectMesh(plane(), c)!;
    expect(tall.x1 - tall.x0).toBeGreaterThan(before.x1 - before.x0); // the same plate is wider on a tall screen
  });
  it('off screen is null; a box reaching behind the camera makes no zone (a guess would be a shape); a box over the zone limit is not lettering', () => {
    expect(projectMesh(plane(50, 0), cam())).toBeNull();
    expect(projectMesh(plane(0, 0, 6), cam())).toBeNull();
  });
  it('an instanced mesh is boxed by all its instances', () => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial(), 2);
    m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-1, 0, 0));
    m.setMatrixAt(1, new THREE.Matrix4().makeTranslation(1, 0, 0));
    const r = projectMesh(m, cam())!;
    const one = projectMesh(plane(), cam())!;
    expect(r.x1 - r.x0).toBeGreaterThan(one.x1 - one.x0);
  });
});

describe('fillMask', () => {
  const at = (d: Uint8Array, x: number, y: number): number => d[y * MASK_W + x] as number;
  it('is empty with no rects', () => {
    const d = new Uint8Array(MASK_W * MASK_H).fill(9);
    fillMask(d, []);
    expect(d.every((v) => v === 0)).toBe(true);
  });
  it('holds a rect and its margin at 255, and nothing far from it', () => {
    const d = new Uint8Array(MASK_W * MASK_H);
    fillMask(d, [{ x0: 0.4, y0: 0.4, x1: 0.6, y1: 0.6 }]);
    expect(at(d, MASK_W / 2, MASK_H / 2)).toBe(255);
    expect(at(d, Math.floor(0.4 * MASK_W), MASK_H / 2)).toBeGreaterThan(120); // the edge is a soft slope, not a line
    expect(at(d, Math.floor(0.4 * MASK_W) - 4, MASK_H / 2)).toBeLessThan(at(d, MASK_W / 2, MASK_H / 2));
    expect(at(d, 2, 2)).toBe(0);
    expect(at(d, MASK_W - 3, MASK_H - 3)).toBe(0);
  });
  it('row 0 is the bottom of the screen', () => {
    const d = new Uint8Array(MASK_W * MASK_H);
    fillMask(d, [{ x0: 0, y0: 0, x1: 1, y1: 0.05 }]);
    expect(at(d, MASK_W / 2, 0)).toBeGreaterThan(200);
    expect(at(d, MASK_W / 2, MASK_H - 1)).toBe(0);
  });
  it('clips rects that run past the screen', () => {
    const d = new Uint8Array(MASK_W * MASK_H);
    expect(() => fillMask(d, [{ x0: -2, y0: -2, x1: 3, y1: 3 }])).not.toThrow();
    expect(d.every((v) => v > 240)).toBe(true);
  });
});
