import { ACTS, ACT_COUNT } from '../acts';
import {
  createBarsFormation,
  createCandlesFormation,
  createDriftFormation,
  createLineFormation,
  createNetworkFormation,
  createNoiseFormation,
  createPipelineFormation,
} from './adFields';
import type { Formation } from '../types';

const BUILDERS: Record<string, () => Formation> = {
  drift: createDriftFormation,
  noise: createNoiseFormation,
  line: createLineFormation,
  network: createNetworkFormation,
  bars: createBarsFormation,
  candles: createCandlesFormation,
  pipeline: createPipelineFormation,
};

/**
 * One formation instance per act, in act order. Acts may share a formation id
 * (hero and contact both drift), but each gets its OWN instance so their
 * layout buffers stay independent.
 */
export function createFormations(): Formation[] {
  const formations = ACTS.map((act) => {
    const build = BUILDERS[act.formation];
    if (!build) {
      throw new Error(`act "${act.id}" wants unknown formation "${act.formation}"`);
    }
    return build();
  });
  if (formations.length !== ACT_COUNT) {
    throw new Error(`expected ${ACT_COUNT} formations, got ${formations.length}`);
  }
  return formations;
}
