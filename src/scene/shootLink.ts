// The court's link to Shoot Around: holds the three levels and brings the room's code in (a lazy chunk) the first time it is
// asked for. Until then, and with every level at 0, the court is exactly the standing court. No three.js import here.
import type { Exhibit, QualityTier, ShootLevel } from '../types';
import type { ShootAround } from './shootAround';
import { SHOOT_LEVELS } from './shootLevels';

export interface ShootLink {
  setLevel(level: ShootLevel, value: number): void;
  /** Resolves true when the code came in just now (new materials to compile), false when it was in, or could not be. */
  load(): Promise<boolean>;
  update(camera: { position: { x: number; z: number }; aspect?: number }): void;
  dispose(): void;
}

export interface ShootLinkOptions {
  exhibits: readonly Exhibit[];
  tier: QualityTier;
  /** Where the court's one ball is drawn; null puts it back at the top of the key. */
  moveBall(at: { x: number; y: number; z: number } | null): void;
  /** Adds what the room draws to the court, and the picking proxies to its pickables. */
  attach(room: ShootAround): void;
}

export function createShootLink(o: ShootLinkOptions): ShootLink {
  const values: Record<ShootLevel, number> = { 'shoot:key': 0, 'shoot:play': 0, 'shoot:flight': 0 };
  let room: ShootAround | null = null;
  let job: Promise<boolean> | null = null;
  let disposed = false;
  // The room's new materials compile once: only the first load() that finds the code in says so.
  let reported = false;
  const ensure = (): Promise<boolean> => {
    // The room's code and the painter of its signs come in together, as two small chunks.
    job ??= Promise.all([import('./shootAround'), import('./shootNames')])
      .then(([m, n]) => {
        if (disposed) return false;
        room = m.createShootAround({ exhibits: o.exhibits, tier: o.tier, moveBall: o.moveBall, names: n.createNameAtlas });
        o.attach(room);
        for (const l of SHOOT_LEVELS) room.setLevel(l, values[l]);
        return true;
      })
      .catch(() => {
        job = null; // a failed chunk is not kept for the visit: the next ask tries again
        return false;
      });
    return job;
  };
  const load = (): Promise<boolean> =>
    ensure().then((came) => {
      if (!came || reported) return false;
      reported = true;
      return true;
    });
  return {
    setLevel(level, value) {
      values[level] = value;
      if (room) room.setLevel(level, value);
      else if (value > 0) void ensure();
    },
    load,
    update: (camera) => room?.update(camera),
    dispose() {
      disposed = true;
      room?.dispose();
      room = null;
    },
  };
}
