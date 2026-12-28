// One colour per tunnel: the label's rim is the room's colour (same hue as the room's field, lifted to the lit edge's lightness).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { PALETTES } from '../../src/data/palettes';
import { edgeColour } from '../../src/scene/courtPaint';

const ROOMS = ['projects', 'work', 'research', 'press'] as const;

describe('tunnel colours', () => {
  it.each(ROOMS)('%s: the label rim keeps the room hue', (room) => {
    const field = new THREE.Color(PALETTES[room].field);
    const edge = new THREE.Color(edgeColour(PALETTES[room].field));
    const a = { h: 0, s: 0, l: 0 };
    const b = { h: 0, s: 0, l: 0 };
    field.getHSL(a);
    edge.getHSL(b);
    if (a.s > 0.1) expect(Math.abs(a.h - b.h)).toBeLessThan(0.02);
    expect(b.l).toBeGreaterThanOrEqual(Math.min(a.l, 0.55) - 0.01);
  });
  it('four rooms, four different edge colours', () => {
    expect(new Set(ROOMS.map((r) => edgeColour(PALETTES[r].field))).size).toBe(4);
  });
});
