// The staged hall build asks for Blender's trophies at the start and waits for them only briefly. A glb that
// arrives after the cases stage, or never, leaves the coded shapes in place and nothing is swapped in later.
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { describe, expect, it, vi } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { buildProjectsStaged } from '../../src/scene/rooms/projects';
import type { Trophies } from '../../src/scene/rooms/projectsCases';
import { trophiesFrom } from '../../src/scene/rooms/projectsTrophies';
import { FIXTURE_EXHIBITS } from './fixtures';

const ask = vi.hoisted(() => ({ load: null as null | (() => Promise<unknown>) }));
vi.mock('../../src/scene/rooms/projectsTrophies', async (orig) => ({
  ...(await orig<typeof import('../../src/scene/rooms/projectsTrophies')>()),
  loadTrophies: () => ask.load!(),
}));

const file = readFileSync(new URL('../../public/assets/hall/trophies.glb', import.meta.url));
const parsed = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, '');
const models = trophiesFrom(parsed.scene) as Trophies;

type Gate = { promise: Promise<Trophies | null>; settle: (t: Trophies | null) => void };
const gate = (): Gate => {
  let settle!: (t: Trophies | null) => void;
  const promise = new Promise<Trophies | null>((resolve) => (settle = resolve));
  return { promise, settle };
};
const caseTris = (group: THREE.Group): number => {
  const cases = group.getObjectByName('cases') as THREE.Group;
  return cases.children.reduce((n, m) => n + (m as THREE.Mesh).geometry.attributes.position!.count / 3, 0);
};

/** Steps the build to the end. `wait` says whether to wait for a yielded promise (a consumer that gave up at 700 ms does not). */
async function run(wait: boolean): Promise<THREE.Group> {
  const made = buildProjectsStaged({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.projects, palettes: PALETTES, tier: 'medium' });
  let step = made.next();
  while (!step.done) {
    if (step.value instanceof Promise && wait) await step.value;
    step = made.next();
  }
  return step.value.group;
}

describe('Blender trophies arriving late or not at all', () => {
  it('uses them when they are on time (the control)', async () => {
    const g = gate();
    ask.load = () => g.promise;
    g.settle(models);
    const withModels = await run(true);
    ask.load = async () => null;
    const coded = await run(true);
    expect(caseTris(withModels)).not.toBe(caseTris(coded));
  });

  it('builds the coded shapes when the glb is late, and never swaps it in afterwards', async () => {
    ask.load = async () => null;
    const coded = caseTris(await run(true));
    const g = gate();
    ask.load = () => g.promise;
    const group = await run(false); // past the wait: the build went on without it
    expect(caseTris(group)).toBe(coded);
    const cases = group.getObjectByName('cases') as THREE.Group;
    const before = cases.children.map((m) => (m as THREE.Mesh).geometry);
    g.settle(models); // now it arrives
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(caseTris(group)).toBe(coded);
    expect(cases.children.map((m) => (m as THREE.Mesh).geometry)).toEqual(before);
  });

  it('builds the coded shapes when the glb failed', async () => {
    ask.load = async () => null;
    const coded = caseTris(await run(true));
    const g = gate();
    ask.load = () => g.promise;
    g.settle(null); // the loader reports a failure as null
    expect(caseTris(await run(true))).toBe(coded);
  });
});
