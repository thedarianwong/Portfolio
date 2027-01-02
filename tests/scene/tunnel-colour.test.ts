// The tunnels wear their buttons' colours: the plate and its rim are the button's fill and accent, the light the same hue lit up.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { DOORS } from '../../src/data/doors';
import { LABEL_LETTER } from '../../src/scene/courtPaint';

const ROOMS = ['projects', 'work', 'research', 'press'] as const;
const css = readFileSync('src/ui/buttons.css', 'utf8');
const hue = (hex: string): number => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }).h;
const lum = (hex: string): number => {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};

describe('tunnel colours', () => {
  it.each(ROOMS)('%s: the plate is the button, the rim its accent', (room) => {
    const rule = css.slice(css.indexOf(`[data-room='${room}'] {`)).split('}')[0]!;
    expect(rule).toContain(`--btn: ${DOORS[room].plate};`);
    expect(rule).toContain(`--btn-ac: ${DOORS[room].rim};`);
  });
  it.each(ROOMS)('%s: the light keeps the colour (the gold Hall of Fame leans to its accent)', (room) => {
    expect(Math.abs(hue(DOORS[room].light) - hue(DOORS[room].plate))).toBeLessThan(room === 'projects' ? 0.08 : 0.03);
  });
  it.each(ROOMS)('%s: the name reads on its plate', (room) => {
    expect((lum(LABEL_LETTER) + 0.05) / (lum(DOORS[room].plate) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
  it('four rooms, four lights', () => {
    expect(new Set(ROOMS.map((r) => DOORS[r].light)).size).toBe(4);
  });
});
