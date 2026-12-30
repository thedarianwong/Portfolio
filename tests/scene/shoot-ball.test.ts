// Shoot Around's ball and its shadow are hidden by scale, never by `visible`: a warm-up or a restore that shows every part (it
// puts back what it saw) must not leave a second ball drawn under the hoop.
import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { createShootAround } from '../../src/scene/shootAround';
import { FIXTURE_EXHIBITS } from './fixtures';

vi.stubGlobal('document', {
  createElement: () => {
    const g = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : () => ({ addColorStop() {}, width: 10 })), set: (o, k: string, v) => ((o[k] = v), true) });
    return { width: 0, height: 0, getContext: () => g };
  },
});

describe('the room ball', () => {
  it('is drawn only while the ball is in play, and never by `visible` alone', () => {
    const room = createShootAround({ exhibits: FIXTURE_EXHIBITS, tier: 'low', moveBall: () => {} });
    const balls: THREE.Mesh[] = [];
    room.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && ((m.geometry as THREE.BufferGeometry).type === 'SphereGeometry' || m.renderOrder === 1)) balls.push(m);
    });
    expect(balls.length).toBe(2); // the ball and its shadow
    const drawn = (): number => balls.filter((b) => b.visible && b.scale.x > 0).length;
    expect(drawn()).toBe(0);
    room.group.traverse((o) => {
      o.visible = true; // a warm-up's or a restore's "show every part"
    });
    expect(drawn()).toBe(0);
    room.setLevel('shoot:play', 1);
    expect(drawn()).toBe(2);
    room.setLevel('shoot:play', 0);
    room.setLevel('shoot:flight', 0);
    room.group.traverse((o) => {
      o.visible = true;
    });
    expect(drawn()).toBe(0);
    room.dispose();
  });
});
