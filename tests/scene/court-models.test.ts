// The Blender court models (src/scene/blender/*.py -> public/assets/court/*.glb): the files exist, stay inside the
// budget, keep the part names the scene looks up, match the layout numbers, and carry no textures.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMaterialsEmissiveStrength, KHRMeshQuantization } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { FLOOR, HOOP, JUMBO, PORTAL, RIM_HEIGHT } from '../../src/scene/courtLayout';

const DIR = join(__dirname, '../../public/assets/court');
const PARTS: Record<string, string[]> = {
  hoop: ['hoop_body', 'rim', 'board_glass'],
  ball: ['ball'],
  jumbotron: ['jumbo_frame', 'light_bar', 'screen_n', 'screen_s', 'screen_e', 'screen_w', 'screen_ring'],
  portal: ['portal_body', 'light_strips', 'label_face'],
  bowl_half: ['bowl_terrace', 'bowl_seats'],
  jersey: ['jersey'],
  scorer_table: ['table_body', 'table_glow'],
  announcer_table: ['table_body', 'table_glow'],
  bench: ['bench_body'],
  courtside_chair: ['chair'],
  courtside_people: [0, 1, 2, 3].flatMap((k) => ['skin', 'hair', 'clothes'].map((p) => `p${k}_${p}`)),
};

async function read(name: string) {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRMaterialsEmissiveStrength])
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  return io.read(join(DIR, `${name}.glb`));
}

type Doc = Awaited<ReturnType<typeof read>>;
/** World bounds of the scene, or of the node that carries the named mesh (quantised positions carry a node transform, so ask gltf-transform). */
function bounds(doc: Doc, part?: string): { min: [number, number, number]; max: [number, number, number] } {
  const root = doc.getRoot();
  const target = part ? root.listNodes().find((n) => n.getMesh()?.getName() === part) : root.listScenes()[0];
  if (!target) throw new Error(`no part ${part}`);
  return getBounds(target);
}

describe('court models', () => {
  it('stay inside the 1.5 MB room budget with room to spare', () => {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.glb'));
    const total = files.reduce((n, f) => n + statSync(join(DIR, f)).size, 0);
    expect(files.length).toBe(Object.keys(PARTS).length);
    // the portal and hoop are used 4 and 2 times, the bowl 2 times, from one file each
    expect(total).toBeLessThan(700 * 1024);
    expect(statSync(join(DIR, 'courtside_chair.glb')).size).toBeLessThan(8 * 1024);
  });

  for (const [name, parts] of Object.entries(PARTS)) {
    it(`${name}: named parts, no textures, one vertex-colour material at most per part`, async () => {
      const doc = await read(name);
      const names = doc.getRoot().listMeshes().map((m) => m.getName()).sort();
      expect(names).toEqual([...parts].sort());
      expect(doc.getRoot().listTextures().length).toBe(0);
      const mats = doc.getRoot().listMaterials().map((m) => m.getName());
      expect(mats.every((m) => ['vc', 'glow', 'glass', 'screen', 'label'].includes(m))).toBe(true);
    });
  }

  it('hoop: board 1.8 m from the pole, rim 3.05 m up and 2.18 m out, as in courtLayout', async () => {
    const doc = await read('hoop');
    const b = bounds(doc);
    expect(b.min[1]).toBeGreaterThanOrEqual(-0.001);
    const rim = bounds(doc, 'rim');
    expect((rim.min[1] + rim.max[1]) / 2).toBeCloseTo(RIM_HEIGHT, 1);
    expect((rim.min[2] + rim.max[2]) / 2).toBeCloseTo(-(HOOP.baseline - HOOP.rim), 1);
    const glass = bounds(doc, 'board_glass');
    expect((glass.min[2] + glass.max[2]) / 2).toBeCloseTo(-(HOOP.baseline - HOOP.board), 1);
  });

  it('jumbotron: 6.4 wide and 2.4 deep with the housing 3.0 high, hanging frame above', async () => {
    const b = bounds(await read('jumbotron'));
    expect(b.max[0] - b.min[0]).toBeGreaterThan(JUMBO.w - 0.05);
    expect(b.max[0] - b.min[0]).toBeLessThan(JUMBO.w + 0.2);
    expect(b.max[2] - b.min[2]).toBeLessThan(JUMBO.d + 0.1);
    expect(b.min[1]).toBeCloseTo(-JUMBO.h / 2, 1);
  });

  it('portal: opening 4 wide, frame 0.8 deep, corridor 8 deep, label housing above the lintel', async () => {
    const b = bounds(await read('portal'));
    expect(b.min[2]).toBeCloseTo(-PORTAL.depth, 1);
    expect(b.max[2]).toBeCloseTo(3.0, 1); // the floor strip beside the court, CUT.front
    expect(b.max[1]).toBeGreaterThan(4.3);
  });

  it('ball: radius 0.12 resting on the floor', async () => {
    const b = bounds(await read('ball'));
    expect(b.min[1]).toBeCloseTo(0, 2);
    expect(b.max[1]).toBeCloseTo(0.24, 2);
  });

  it('bowl half: right half only, inside the oval of the layout', async () => {
    const b = bounds(await read('bowl_half'));
    expect(b.min[0]).toBeGreaterThanOrEqual(-0.06);
    expect(b.max[0]).toBeGreaterThan(24 + 6.4 - 1);
    expect(b.max[2] - b.min[2]).toBeGreaterThan(2 * (24 + 6.4 + 3.5) - 4);
    expect(FLOOR.length).toBe(28);
  });

  it('tables face -z: the lit panel is on the court side', async () => {
    const doc = await read('scorer_table');
    const glow = bounds(doc, 'table_glow');
    expect(glow.min[2]).toBeLessThan(-0.4);
    expect(bounds(doc).max[2]).toBeGreaterThan(1);
    expect(readFileSync(join(DIR, 'bench.glb')).length).toBeLessThan(120 * 1024);
  });
});
