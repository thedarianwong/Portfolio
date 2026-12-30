// The court's link to Shoot Around: "came in just now" is said once (one compile, not one per visit), a failed chunk is asked again,
// and the room's ball and its shadow are hidden by scale (a warm-up that shows every part must not leave a second ball under the hoop).
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ShootAround } from '../../src/scene/shootAround';
import { FIXTURE_EXHIBITS } from './fixtures';

const made = { fail: 0, rooms: 0 };
vi.mock('../../src/scene/shootAround', async (orig) => {
  const real = await orig<typeof import('../../src/scene/shootAround')>();
  return {
    ...real,
    createShootAround: () => {
      if (made.fail > 0) {
        made.fail--;
        throw new Error('chunk failed');
      }
      made.rooms++;
      return { group: new THREE.Group(), proxies: [], setLevel() {}, update() {}, dispose() {} } as unknown as ShootAround;
    },
  };
});

const { createShootLink } = await import('../../src/scene/shootLink');
const link = (): ReturnType<typeof createShootLink> =>
  createShootLink({ exhibits: FIXTURE_EXHIBITS, tier: 'low', moveBall: () => {}, attach: () => {} });
afterEach(() => {
  made.fail = 0;
  made.rooms = 0;
});

describe('shootLink.load', () => {
  it('says "came in just now" only the first time: one compile, however often the room is attached', async () => {
    const l = link();
    expect(await l.load()).toBe(true);
    expect(await l.load()).toBe(false);
    expect(await l.load()).toBe(false);
    expect(made.rooms).toBe(1);
  });

  it('two asks at once: one of them says so', async () => {
    const l = link();
    const got = await Promise.all([l.load(), l.load()]);
    expect(got.filter(Boolean)).toHaveLength(1);
  });

  it('a level that loads the room first does not use up the answer: the next load() still says so', async () => {
    const l = link();
    l.setLevel('shoot:key', 1);
    await new Promise((r) => setTimeout(r, 10));
    expect(made.rooms).toBe(1);
    expect(await l.load()).toBe(true);
    expect(await l.load()).toBe(false);
  });

  it('a failed chunk is not kept for the visit: the next ask tries again and then says so', async () => {
    made.fail = 1;
    const l = link();
    expect(await l.load()).toBe(false);
    expect(await l.load()).toBe(true);
    expect(made.rooms).toBe(1);
  });
});
