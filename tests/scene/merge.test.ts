// The small merge used by the first court frame's code gives what three's own merge gives.
import * as THREE from 'three/webgpu';
import { mergeGeometries as three } from 'three/addons/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { mergeGeometries } from '../../src/scene/merge';

const same = (a: THREE.BufferGeometry, b: THREE.BufferGeometry): void => {
  expect(Object.keys(a.attributes).sort()).toEqual(Object.keys(b.attributes).sort());
  for (const n of Object.keys(a.attributes)) expect(Array.from(a.getAttribute(n).array)).toEqual(Array.from(b.getAttribute(n).array));
  expect(a.index ? Array.from(a.index.array) : null).toEqual(b.index ? Array.from(b.index.array) : null);
};

describe('mergeGeometries', () => {
  it('matches three for indexed geometry', () => {
    const list = [new THREE.BoxGeometry(1, 2, 3), new THREE.PlaneGeometry(2, 2).translate(1, 0, 0)];
    same(mergeGeometries(list), three(list)!);
  });
  it('matches three for non-indexed geometry with a colour attribute', () => {
    const list = [new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), new THREE.SphereGeometry(1, 6, 4).toNonIndexed()];
    for (const g of list) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(0.5), 3));
    same(mergeGeometries(list), three(list)!);
  });
  it('throws for mixed index state, different attributes and an empty list', () => {
    expect(() => mergeGeometries([new THREE.BoxGeometry(), new THREE.BoxGeometry().toNonIndexed()])).toThrow();
    const a = new THREE.BoxGeometry();
    const b = new THREE.BoxGeometry();
    b.deleteAttribute('uv');
    expect(() => mergeGeometries([a, b])).toThrow();
    expect(() => mergeGeometries([])).toThrow();
  });
});
