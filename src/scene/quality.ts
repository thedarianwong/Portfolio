// Quality tiers (FR-22). Pure: no three import, so it can ship in the entry chunk if the lead wants.
import type { QualityTier } from '../types';

export interface TierSignals {
  hardwareConcurrency?: number;
  /** Chromium only; undefined elsewhere. */
  deviceMemory?: number;
  devicePixelRatio: number;
  coarsePointer: boolean;
  /** Short side of the screen in CSS px. */
  screenShortSide: number;
}

export interface TierSettings {
  /** Upper bound for the renderer pixel ratio. */
  dprCap: number;
  /** Shadow map edge in px, 0 = no shadow maps. */
  shadowMapSize: 0 | 1024 | 2048;
  bloom: boolean;
}

/** Starting values, tuned in M6. */
export const TIER_SETTINGS: Record<QualityTier, TierSettings> = {
  low: { dprCap: 1.5, shadowMapSize: 0, bloom: false },
  medium: { dprCap: 1.75, shadowMapSize: 1024, bloom: false },
  high: { dprCap: 2, shadowMapSize: 2048, bloom: true },
};

const TIERS: readonly string[] = ['high', 'medium', 'low'];

export function isTier(value: unknown): value is QualityTier {
  return typeof value === 'string' && TIERS.includes(value);
}

/** `?quality=high|medium|low` wins; anything else is ignored. */
export function chooseTier(signals: TierSignals, search = ''): QualityTier {
  const forced = new URLSearchParams(search).get('quality');
  if (isTier(forced)) return forced;

  const cores = signals.hardwareConcurrency ?? 4;
  const mem = signals.deviceMemory;
  if ((mem !== undefined && mem <= 2) || cores <= 2) return 'low';
  if (signals.coarsePointer && signals.screenShortSide <= 480) return 'low';
  if (!signals.coarsePointer && cores >= 8 && (mem === undefined || mem >= 8)) return 'high';
  return 'medium';
}

/** Reads the signals from the browser. Not unit tested; chooseTier is. */
export function readSignals(): TierSignals {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
    devicePixelRatio: window.devicePixelRatio || 1,
    coarsePointer: window.matchMedia('(pointer: coarse)').matches,
    screenShortSide: Math.min(window.screen.width, window.screen.height),
  };
}
