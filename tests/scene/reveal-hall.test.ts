// Hall-level reveal lighting: setLightLevel writes uniforms on the built court and never swaps a
// material or its output node. The court builds through attachRoom without a renderer.
import { describe, expect, it, vi } from 'vitest';
import type { BuiltSet } from '../../src/scene/rooms/common';
import { PALETTES } from '../../src/data/palettes';
import { REVEAL_LIGHTS } from '../../src/scene/reveal';
import { FIXTURE_EXHIBITS } from './fixtures';

const builtCourts: BuiltSet[] = [];
vi.mock('../../src/scene/arena', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../src/scene/arena')>();
  return {
    ...mod,
    buildArenaStaged: function* (ctx: Parameters<typeof mod.buildArena>[0]) {
      const set = yield* mod.buildArenaStaged(ctx);
      builtCourts.push(set);
      return set;
    },
  };
});

vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, innerWidth: 100, innerHeight: 100, setTimeout, clearTimeout });
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));

const { createHallScene } = await import('../../src/scene/hall');

async function court(before?: (s: ReturnType<typeof createHallScene>) => void) {
  const scene = createHallScene({ bus: { emit: () => {} }, exhibits: FIXTURE_EXHIBITS, palettes: PALETTES });
  before?.(scene);
  await scene.attachRoom('court');
  const set = builtCourts.at(-1)!;
  return { scene, set };
}

function materials(set: BuiltSet): Array<{ id: string; output: unknown }> {
  const out: Array<{ id: string; output: unknown }> = [];
  set.group.traverse((o) => {
    const m = (o as { material?: { uuid: string; outputNode?: unknown } }).material;
    if (m && 'outputNode' in m) out.push({ id: m.uuid, output: m.outputNode });
  });
  return out;
}

describe('hall reveal lighting', () => {
  it('every light is 1 after the court builds, and every court material is masked', async () => {
    const { set } = await court();
    expect(set.reveal).toBeDefined();
    for (const l of REVEAL_LIGHTS) expect(set.reveal![l].value).toBe(1);
    const mats = materials(set);
    expect(mats.length).toBeGreaterThan(10);
    for (const m of mats) expect(m.output).not.toBeNull();
  });

  it('setLightLevel writes only that uniform, clamped, and keeps every material and output node', async () => {
    const { scene, set } = await court();
    const before = materials(set);
    const uniforms = { ...set.reveal! };
    scene.setLightLevel('house:2', 0.3);
    scene.setLightLevel('sign:work', 7);
    scene.setLightLevel('rafters', -1);
    for (const l of REVEAL_LIGHTS) {
      expect(set.reveal![l]).toBe(uniforms[l]);
      const want = l === 'house:2' ? 0.3 : l === 'rafters' ? 0 : 1;
      expect(set.reveal![l].value).toBe(want);
    }
    const after = materials(set);
    expect(after.length).toBe(before.length);
    after.forEach((m, i) => {
      expect(m.id).toBe(before[i]!.id);
      expect(m.output).toBe(before[i]!.output);
    });
  });

  it('a level set before the court builds is applied when it builds', async () => {
    const { set } = await court((s) => s.setLightLevel('jumbotron', 0));
    expect(set.reveal!.jumbotron.value).toBe(0);
    expect(set.reveal!['house:1'].value).toBe(1);
  });

  it('ignores unknown light names', async () => {
    const { scene, set } = await court();
    scene.setLightLevel('nope' as never, 0);
    for (const l of REVEAL_LIGHTS) expect(set.reveal![l].value).toBe(1);
  });
});
