import { describe, expect, it } from 'vitest';
import { DOOR } from '../../src/shot/arc';
import { doorCamera, followBall, followCamera, project, projectSegment } from '../../src/shot/view';

describe('door camera', () => {
  for (const [w, h] of [[1280, 800], [390, 844], [844, 390]] as const) {
    it(`keeps the hands, the rim and the arc's top in frame at ${w}x${h}`, () => {
      const cam = doorCamera(w, h);
      const rim = project(cam, DOOR.rim)!;
      const hands = project(cam, DOOR.release)!;
      expect(rim.x).toBeCloseTo(w / 2, 6);
      expect(rim.y).toBeGreaterThan(0);
      expect(rim.y).toBeLessThan(h / 2);
      expect(hands.y).toBeGreaterThan(h * 0.75);
      expect(hands.y).toBeLessThan(h);
      // The backboard fits across.
      const edge = project(cam, { x: DOOR.boardWidth / 2, y: DOOR.boardBottom, z: DOOR.boardZ })!;
      expect(edge.x).toBeLessThan(w);
    });
  }
  it('clips segments that cross behind the camera', () => {
    const cam = doorCamera(390, 844);
    expect(project(cam, { x: 0, y: 1.5, z: -2 })).toBeNull();
    expect(projectSegment(cam, { x: 0, y: 1.5, z: -2 }, { x: 0, y: 1.5, z: -3 })).toBeNull();
    const s = projectSegment(cam, { x: 1, y: 0, z: -2 }, { x: 1, y: 0, z: 5 })!;
    expect(Number.isFinite(s[0].x) && Number.isFinite(s[0].y)).toBe(true);
  });
});

describe('follow-through camera', () => {
  it('starts exactly on the door camera, so the make does not jump', () => {
    expect(followCamera(0, 390, 844)).toEqual(doorCamera(390, 844));
  });
  it('drops through the rim ring, inside the rim', () => {
    let prev = followCamera(0, 390, 844);
    let crossings = 0;
    for (let i = 1; i <= 1000; i++) {
      const c = followCamera(i / 1000, 390, 844);
      if (prev.pos.y >= DOOR.rim.y && c.pos.y < DOOR.rim.y) {
        crossings++;
        expect(Math.hypot(c.pos.x - DOOR.rim.x, c.pos.z - DOOR.rim.z)).toBeLessThan(DOOR.rimRadius);
      }
      prev = c;
    }
    expect(crossings).toBe(1);
  });
  it('moves smoothly (no jumps between close progress values) and clamps', () => {
    let prev = followCamera(0, 1280, 800);
    for (let i = 1; i <= 500; i++) {
      const c = followCamera(i / 500, 1280, 800);
      expect(Math.hypot(c.pos.x - prev.pos.x, c.pos.y - prev.pos.y, c.pos.z - prev.pos.z)).toBeLessThan(0.05);
      expect(Math.abs(c.pitch - prev.pitch)).toBeLessThan(0.05);
      prev = c;
    }
    expect(followCamera(-1, 1280, 800)).toEqual(followCamera(0, 1280, 800));
    expect(followCamera(9, 1280, 800)).toEqual(followCamera(1, 1280, 800));
  });
  it('keeps the ball in view while it falls through the net', () => {
    for (const p of [0.3, 0.5, 0.65, 0.8, 0.9, 1]) {
      const cam = followCamera(p, 390, 844);
      const b = project(cam, followBall(p))!;
      expect(b).not.toBeNull();
      expect(b.x).toBeGreaterThan(0);
      expect(b.x).toBeLessThan(390);
      expect(b.y).toBeGreaterThan(0);
      expect(b.y).toBeLessThan(844);
    }
  });
});
