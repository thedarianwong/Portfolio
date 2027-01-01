// A small mergeGeometries for the first court frame's code: the same result as three's BufferGeometryUtils.mergeGeometries for plain
// geometry (same attribute names, all indexed or all not, no morph targets or groups), at a fraction of the size. The rooms loaded
// later keep using three's own; this only keeps that module out of the scene chunk, which must stay small for the first frame.
import * as THREE from 'three/webgpu';

/** Joins geometries into one; throws when there are none or their attributes or index state differ (three's logs and returns null). */
export function mergeGeometries(list: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const first = list[0];
  if (!first) throw new Error('merge: nothing to merge');
  const names = Object.keys(first.attributes);
  const indexed = first.index !== null;
  for (const g of list) {
    if ((g.index !== null) !== indexed) throw new Error('merge: mixed index state');
    const have = Object.keys(g.attributes);
    if (have.length !== names.length || !names.every((n) => have.includes(n))) throw new Error('merge: different attributes');
  }
  const out = new THREE.BufferGeometry();
  for (const n of names) {
    const a = first.getAttribute(n);
    const Array = a.array.constructor as new (length: number) => THREE.TypedArray;
    const data = new Array(list.reduce((s, g) => s + g.getAttribute(n).array.length, 0));
    let at = 0;
    for (const g of list) {
      data.set(g.getAttribute(n).array, at);
      at += g.getAttribute(n).array.length;
    }
    out.setAttribute(n, new THREE.BufferAttribute(data, a.itemSize, a.normalized));
  }
  if (indexed) {
    const ids: number[] = [];
    let base = 0;
    for (const g of list) {
      const ix = g.index as THREE.BufferAttribute;
      for (let i = 0; i < ix.count; i++) ids.push(ix.getX(i) + base);
      base += g.getAttribute('position').count;
    }
    out.setIndex(ids);
  }
  return out;
}
