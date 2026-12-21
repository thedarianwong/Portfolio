// The only module the lead loads, and only through import(). Nothing else in src/ imports src/scene.
import type { CreateScene } from '../types';
import { createHallScene } from './hall';

export const createScene: CreateScene = createHallScene;
export { createHallScene } from './hall';
export type { HallScene, SceneStats } from './hall';
export { HallUnsupportedError } from './renderer';
export { chooseTier, readSignals, TIER_SETTINGS } from './quality';
export type { TierSignals, TierSettings } from './quality';
