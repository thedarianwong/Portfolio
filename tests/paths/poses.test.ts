// The court end pose matches the M2 end frame, so "back to court" never jumps; lens conversions.
import { describe, expect, it } from 'vitest';
import { fovFromMm, mmFromFov, PLACE_POSES } from '../../src/paths/poses';
import { END_FRAMES } from '../../src/scene/rig';
import { distance, rig, viewAngleDeg } from './support';

describe('poses', () => {
  it('copies of the M2 end frames match src/scene/rig.ts exactly', () => {
    expect(PLACE_POSES).toEqual(END_FRAMES);
  });

  it("endPose('reveal') is the M2 court frame within 1 cm and 0.5 deg; rooms keep theirs", async () => {
    const { paths } = await rig();
    const p = paths.endPose('reveal');
    expect(distance(p, END_FRAMES.court)).toBeLessThan(0.01);
    expect(viewAngleDeg(p, END_FRAMES.court)).toBeLessThan(0.5);
    expect(p.fov).toBe(END_FRAMES.court.fov);
    for (const room of ['projects', 'work', 'research', 'education', 'personal', 'press'] as const) {
      expect(paths.endPose(room)).toEqual(END_FRAMES[room]);
    }
    // endPose hands out copies.
    p.position.x = 99;
    expect(paths.endPose('reveal').position.x).toBe(0);
  });

  it('lens mm <-> vertical FOV on a 24 mm sensor', () => {
    expect(mmFromFov(75)).toBeCloseTo(15.64, 2);
    expect(mmFromFov(50)).toBeCloseTo(25.73, 2);
    expect(fovFromMm(mmFromFov(58))).toBeCloseTo(58, 9);
  });
});
