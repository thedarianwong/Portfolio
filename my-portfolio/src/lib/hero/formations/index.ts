import { BEATS } from '../beats';
import { SHOT_COUNT } from '../constants';
import {
  createBarsFormation,
  createDriftFormation,
  createLineFormation,
  createNoiseFormation,
  createPipelineFormation,
} from './adFields';
import type { Formation } from '../types';

const BUILDERS: Record<string, () => Formation> = {
  drift: createDriftFormation,
  noise: createNoiseFormation,
  line: createLineFormation,
  bars: createBarsFormation,
  pipeline: createPipelineFormation,
};

/**
 * One formation instance per beat, in beat order. Beats 0 and 5 both use
 * `drift`, but each gets its OWN instance so their layout buffers can differ.
 */
export function createFormations(): Formation[] {
  const formations = BEATS.map((beat) => {
    const build = BUILDERS[beat.formation];
    if (!build) {
      throw new Error(`beat "${beat.id}" wants unknown formation "${beat.formation}"`);
    }
    return build();
  });
  if (formations.length !== SHOT_COUNT) {
    throw new Error(`expected ${SHOT_COUNT} formations, got ${formations.length}`);
  }
  return formations;
}
