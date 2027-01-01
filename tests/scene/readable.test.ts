// Readable things: marked meshes are found, projected to the screen and drawn into the mask the film pass reads.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { collectReadable, fillMask, isShown, markReadable, MASK_H, MASK_W, projectMesh, projectMeshInto } from '../../src/scene/readable';
import { createFilm } from '../../src/scene/film';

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

describe('the zone limit and instanced rows', () => {
  it('a row of signs drawn as one instanced mesh is over MAX_ZONE and gets no zone: each sign needs its own box', () => {
    const row = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.35), new THREE.MeshBasicMaterial(), 7);
    for (let i = 0; i < 7; i++) row.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-3 + i, (i % 2) * 1.6, 0));
    expect(projectMesh(row, cam())).toBeNull();
    const one = plane(-1.6, 0, 0);
    one.scale.set(0.5, 0.7, 1);
    expect(projectMesh(one, cam())).not.toBeNull();
  });
  it('an invisible pick proxy counts only while its sign is lit; a hidden plain mesh never does', () => {
    const proxy = markReadable(plane());
    proxy.visible = false;
    proxy.userData.pickProxy = true;
    expect(isShown(proxy)).toBe(false);
    proxy.userData.lit = true;
    expect(isShown(proxy)).toBe(true);
    const hidden = markReadable(plane());
    hidden.visible = false;
    hidden.userData.lit = true;
    expect(isShown(hidden)).toBe(false);
  });
  it('projectMeshInto matches projectMesh and allocates no result', () => {
    const out = { x0: 0, y0: 0, x1: 0, y1: 0 };
    expect(projectMeshInto(plane(0.3, 0.2), cam(), out)).toBe(true);
    expect(out).toEqual(projectMesh(plane(0.3, 0.2), cam()));
    expect(projectMeshInto(plane(50, 0), cam(), out)).toBe(false);
  });
});

describe('the film mask is refilled only when a box moved', () => {
  it('uploads once for a still set of boxes, again when one moves or the count changes, and frees its texture on dispose', () => {
    const film = createFilm();
    const rects = [{ x0: 0.4, y0: 0.4, x1: 0.5, y1: 0.5 }];
    film.setClear(rects, 1);
    film.setClear(rects, 1);
    film.setClear([{ x0: 0.4, y0: 0.4, x1: 0.5, y1: 0.5 }], 1);
    expect(film.uploads).toBe(1);
    film.setClear([{ x0: 0.45, y0: 0.4, x1: 0.55, y1: 0.5 }], 1);
    expect(film.uploads).toBe(2);
    film.setClear(rects, 0);
    expect(film.uploads).toBe(3);
    film.setClear(rects, 0);
    expect(film.uploads).toBe(3);
    expect(() => film.dispose()).not.toThrow();
  });
});
