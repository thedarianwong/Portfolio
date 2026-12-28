import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { washScale } from '../../src/scene/arena';

const luma = (c: THREE.Color, k: number): number => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) * k;

describe('tunnel washes', () => {
  it('no room washes brighter than the red one, so the press room does not glare', () => {
    const level = (room: 'press' | 'projects' | 'work' | 'research'): number => {
      const c = new THREE.Color(PALETTES[room].field);
      return luma(c, washScale(c));
    };
    const cap = level('projects') * 1.001 + 0.3;
    for (const r of ['press', 'work', 'research'] as const) expect(level(r)).toBeLessThanOrEqual(cap);
    expect(level('press')).toBeLessThanOrEqual(0.3 + 1e-9);
  });
});
