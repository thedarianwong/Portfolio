// The net's swish in Shoot Around: still before the ball and after it, pushed out while the ball is in it, up once it has left.
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { DROP_SECONDS } from '../../src/paths/roomSets';
import { HOOP, RIM_HEIGHT } from '../../src/scene/courtLayout';
import { dressCourtModel } from '../../src/scene/courtModels';
import { NET, netAt } from '../../src/scene/netSwish';

describe('the net', () => {
  it('hangs as modelled before the ball and once it lies still', () => {
    for (const t of [-1, 0, DROP_SECONDS, 9]) expect(netAt(t)).toEqual({ ball: 0, bulge: 0, lift: 0, flare: 0, shine: 0 });
  });
  it('bulges with the ball inside, then snaps up', () => {
    expect(netAt(0.08).bulge).toBeGreaterThan(0.04);
    expect(netAt(0.08).lift).toBeLessThan(0);
    const up = Math.max(...Array.from({ length: 30 }, (_, i) => netAt(0.14 + i * 0.01).lift));
    expect(up).toBeGreaterThan(0.15);
    expect(up).toBeLessThan(NET.depth); // never through the rim
  });
  it('has no jump and has calmed down before the end', () => {
    for (let t = 0; t < DROP_SECONDS; t += 0.002) expect(Math.abs(netAt(t + 0.002).lift - netAt(t).lift)).toBeLessThan(0.02);
    expect(Math.abs(netAt(DROP_SECONDS - 0.15).lift)).toBeLessThan(0.01);
  });
  it('is found on the hoop model, and nothing else on it moves', async () => {
    const buf = readFileSync('public/assets/court/hoop.glb');
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
    const scene = dressCourtModel((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(ab, '')).scene, 'hoop');
    scene.updateMatrixWorld(true);
    let moving = 0;
    const v = new THREE.Vector3();
    scene.traverse((o) => {
      const net = (o as THREE.Mesh).geometry?.getAttribute('net');
      if (!net) return;
      const pos = (o as THREE.Mesh).geometry.getAttribute('position');
      for (let i = 0; i < net.count; i++) {
        if (net.getZ(i) === 0) continue;
        moving++;
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        expect(Math.hypot(v.x, v.z - (HOOP.rim - HOOP.baseline))).toBeLessThan(0.26);
        expect(v.y).toBeLessThan(RIM_HEIGHT);
        expect(v.y).toBeGreaterThan(RIM_HEIGHT - 0.46);
      }
    });
    expect(moving).toBeGreaterThan(300);
  });
});
