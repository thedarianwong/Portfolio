import { LAND_B, SHOT_COUNT } from '../constants';
import { createSkylineFormation } from './skyline';
import type { Formation } from '../types';

/**
 * A stand-in for a formation that has not been built yet: it holds the
 * previous shot's resolved geometry so the timeline runs end-to-end without
 * crashing. Replaced one at a time by the remaining shot tasks.
 */
function createPendingFormation(id: string, base: Formation): Formation {
  return {
    id,
    layout: (vp, buf) => base.layout(vp, buf),
    // Freeze the base at its fully-resolved moment rather than passing `t`
    // through, so a placeholder shot holds a still frame instead of looping
    // the previous shot's animation.
    sample: (i, _t, vp, buf, out) => base.sample(i, LAND_B, vp, buf, out),
  };
}

export function createFormations(): Formation[] {
  const skyline = createSkylineFormation();
  const formations: Formation[] = [
    skyline,
    createPendingFormation('line', skyline),
    createPendingFormation('guild', skyline),
    createPendingFormation('training', skyline),
    createPendingFormation('pipeline', skyline),
    createPendingFormation('present', skyline),
  ];
  if (formations.length !== SHOT_COUNT) {
    throw new Error(`expected ${SHOT_COUNT} formations, got ${formations.length}`);
  }
  return formations;
}
