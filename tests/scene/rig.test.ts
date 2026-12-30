import { describe, expect, it } from 'vitest';
import { END_FRAMES, endFrame, EYE_HEIGHT } from '../../src/scene/rig';
import type { PlaceId } from '../../src/types';

const PLACES: PlaceId[] = ['court', 'projects', 'work', 'research', 'education', 'personal', 'press'];

describe('END_FRAMES', () => {
  it.each(PLACES)('%s has a valid standing pose', (place) => {
    const p = endFrame(place);
    expect(p.position).not.toEqual(p.target);
    expect(p.fov).toBeGreaterThanOrEqual(30);
    expect(p.fov).toBeLessThanOrEqual(75);
    expect(p.position.y).toBe(place === 'press' ? 1.8 : EYE_HEIGHT); // the press chair's eyes are 1.8 (PRESS_SET.seat)
  });
  it('covers exactly the seven places', () => expect(Object.keys(END_FRAMES).sort()).toEqual([...PLACES].sort()));
  it('education looks up at the rafters', () => expect(END_FRAMES.education.target.y).toBeGreaterThan(6));
  it('returns copies, not the shared table', () => {
    const p = endFrame('court');
    p.position.x = 999;
    expect(END_FRAMES.court.position.x).not.toBe(999);
  });
});
