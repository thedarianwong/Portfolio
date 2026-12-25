// Seeded, human-like shooters for the make-rate tests. Each session has its own steady bias (a
// visitor who pulls left keeps pulling left) plus per-try noise and the odd wild flick.
export interface Throw {
  angle: number;
  power: number;
}

/** mulberry32: small, fast, deterministic. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(next: () => number): number {
  const u = Math.max(next(), 1e-12);
  const v = next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const PLAYER = {
  /** Typical power a visitor's flick maps to. */
  power: 0.56,
  /** Per-visitor steady bias. */
  biasAngle: 0.1,
  biasPower: 0.1,
  /** Per-try noise. */
  noiseAngle: 0.16,
  noisePower: 0.15,
  /** Share of wild releases (sideways or a limp drag). */
  wild: 0.05,
} as const;

/** One visitor: returns their next release each time it is called. */
export function player(next: () => number): () => Throw {
  const biasA = gauss(next) * PLAYER.biasAngle;
  const biasP = gauss(next) * PLAYER.biasPower;
  return () => {
    if (next() < PLAYER.wild) return { angle: (next() - 0.5) * 1.6, power: next() };
    return {
      angle: biasA + gauss(next) * PLAYER.noiseAngle,
      power: Math.min(1, Math.max(0, PLAYER.power + biasP + gauss(next) * PLAYER.noisePower)),
    };
  };
}
