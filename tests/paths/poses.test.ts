// The standing poses match the scene's end frames and the spec, so "back to court" never jumps; lens conversions.
import { describe, expect, it } from 'vitest';
import { fovFromMm, inRoom, mmFromFov, PLACE_POSES, TALL_POSES } from '../../src/paths/poses';
import { END_FRAMES } from '../../src/scene/rig';
import { distance, rig, viewAngleDeg } from './support';

describe('poses', () => {
  // The Locker and Film rooms join this once scene-dev's half (rig.ts) is merged; until then the spec's table below is the check.
  it.each(['court', 'projects', 'education', 'personal', 'press'] as const)('%s: the copy of the end frame matches src/scene/rig.ts exactly', (place) => {
    expect(PLACE_POSES[place]).toEqual(END_FRAMES[place]);
  });

  it("the Locker and Film rooms stand where the spec's tables say, a phone somewhere else", async () => {
    const at = (z: number, y: number, far: number, lens: number) => ({ position: { x: 0, y: 1.6, z }, target: { x: 0, y, z: far }, lens });
    expect(PLACE_POSES.work).toEqual(inRoom('work', at(3.2, 1.3, -4.6, 52)));
    expect(TALL_POSES.work).toEqual(inRoom('work', at(0, 1.25, -4.6, 56)));
    expect(PLACE_POSES.research).toEqual(inRoom('research', at(0, 2.1, -6, 50)));
    expect(TALL_POSES.research).toEqual(inRoom('research', at(1.7, 2.0, -6, 62)));
    const [desk, phone] = [await rig({ aspect: 1280 / 800 }), await rig({ aspect: 390 / 844 })];
    for (const room of ['work', 'research'] as const) {
      expect(desk.paths.endPose(room)).toEqual(PLACE_POSES[room]);
      expect(phone.paths.endPose(room)).toEqual(TALL_POSES[room]);
    }
    expect(phone.paths.endPose('projects')).toEqual(PLACE_POSES.projects);
  });

  it("endPose('reveal') is the M2 court frame within 1 cm and 0.5 deg; rooms keep theirs", async () => {
    const { paths } = await rig();
    const p = paths.endPose('reveal');
    expect(distance(p, END_FRAMES.court)).toBeLessThan(0.01);
    expect(viewAngleDeg(p, END_FRAMES.court)).toBeLessThan(0.5);
    expect(p.fov).toBe(END_FRAMES.court.fov);
    for (const room of ['projects', 'education', 'personal', 'press'] as const) {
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
