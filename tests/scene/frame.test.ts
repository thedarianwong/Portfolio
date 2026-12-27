import { describe, expect, it } from 'vitest';
import { project, yawBetween } from '../../src/scene/frame';

const pose = { position: { x: 0, y: 1.6, z: 0 }, target: { x: 0, y: 1.6, z: -10 }, fov: 90 };

describe('frame maths', () => {
  it('the target is the screen centre and a point at the field-of-view edge is at 1', () => {
    expect(project(pose, 1, { x: 0, y: 1.6, z: -10 })).toMatchObject({ x: 0, y: 0, depth: 10 });
    expect(project(pose, 1, { x: 5, y: 1.6, z: -5 }).x).toBeCloseTo(1, 6);
    expect(project(pose, 2, { x: 5, y: 1.6, z: -5 }).x).toBeCloseTo(0.5, 6);
    expect(project(pose, 1, { x: 0, y: 6.6, z: -5 }).y).toBeCloseTo(1, 6);
  });
  it('a point behind the camera has no positive depth', () => {
    expect(project(pose, 1, { x: 0, y: 1.6, z: 3 }).depth).toBeLessThan(0);
  });
  it('right is +x on screen', () => {
    expect(project(pose, 1, { x: 1, y: 1.6, z: -5 }).x).toBeGreaterThan(0);
  });
  it('yaw between poses is signed and short', () => {
    const right = { ...pose, target: { x: 10, y: 1.6, z: -10 } };
    expect(yawBetween(pose, right)).toBeCloseTo(45, 6);
    expect(yawBetween(right, pose)).toBeCloseTo(-45, 6);
  });
});
