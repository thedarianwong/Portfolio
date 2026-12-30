// The rafter jersey (M5-D): one even band all round (hem, sides, armholes, the neck's lowest point), in the model and in the coded
// stand-in alike, and the lettering as one group with clear cloth under the neck band, centred on the chest, clear of the side bands.
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { BAND_W, bodyShape, chestLayout, DIST_SCALE, halfWidthAt, JERSEY_Y, jerseyShape, MODEL_Y } from '../../src/scene/jerseyShape';
import { jerseyLetters } from '../../src/scene/retirement';

const ASSET = join(__dirname, '../../public/assets/court/jersey.glb');

/** Distance of a point to the jersey's outline, metres. */
function distToOutline(x: number, y: number): number {
  const pts = jerseyShape().getPoints(24);
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const t = Math.min(1, Math.max(0, ((x - a.x) * abx + (y - a.y) * aby) / Math.max(abx * abx + aby * aby, 1e-12)));
    best = Math.min(best, Math.hypot(x - (a.x + t * abx), y - (a.y + t * aby)));
  }
  return best;
}

describe('the model jersey', () => {
  it('carries the distance to the outline in every vertex, so the shader draws one even band all round (hem, sides, armholes, neck point); the file is small', async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
    const doc = await io.read(ASSET);
    const prim = doc.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    const pos = prim.getAttribute('POSITION')!;
    const uv = prim.getAttribute('TEXCOORD_0')!;
    const node = doc.getRoot().listNodes().find((n) => n.getMesh())!;
    const sc = node.getWorldScale();
    const tr = node.getWorldTranslation();
    const p: number[] = [];
    const t: number[] = [];
    let worst = 0;
    let atHem = 0;
    let atNeck = Infinity;
    let counted = 0;
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, p);
      uv.getElement(i, t);
      const x = (p[0] as number) * sc[0] + tr[0];
      const y = (p[1] as number) * sc[1] + tr[1];
      if (y > 0.755) continue; // the hanger bar and cord (the cloth's own top edge is 0.75)
      const d = Math.min(distToOutline(x, y), DIST_SCALE);
      worst = Math.max(worst, Math.abs((t[0] as number) * DIST_SCALE - d));
      counted++;
      if (Math.abs(y - JERSEY_Y.hem) < 0.002) atHem = Math.max(atHem, (t[0] as number) * DIST_SCALE);
      // The cloth straight under the neck's lowest point: where the distance first reaches the band is one band below the neckline.
      if (Math.abs(x) < 0.01 && y < JERSEY_Y.neck + 0.001 && (t[0] as number) * DIST_SCALE >= BAND_W - 0.004) atNeck = Math.min(atNeck, JERSEY_Y.neck - y);
    }
    expect(counted).toBeGreaterThan(1000);
    expect(worst, 'every vertex holds its distance to the outline').toBeLessThan(0.004);
    expect(atHem, 'the hem edge is the outline').toBeLessThan(0.004);
    expect(Math.abs(atNeck - BAND_W), 'one band under the neck point').toBeLessThan(0.012);
    expect(statSync(ASSET).size).toBeLessThan(40 * 1024);
    expect(readFileSync(ASSET).length).toBeGreaterThan(1000);
  });
});

describe('the coded stand-in jersey', () => {
  it('has the body one band inside the outline all the way round', () => {
    const outline = jerseyShape().getPoints(12);
    const inner = bodyShape().getPoints(12);
    const dist = (q: THREE.Vector2): number => {
      let best = Infinity;
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i]!;
        const b = outline[(i + 1) % outline.length]!;
        const ab = b.clone().sub(a);
        const t = Math.min(1, Math.max(0, q.clone().sub(a).dot(ab) / Math.max(ab.lengthSq(), 1e-12)));
        best = Math.min(best, q.distanceTo(a.clone().addScaledVector(ab, t)));
      }
      return best;
    };
    const ds = inner.map(dist);
    expect(Math.min(...ds)).toBeGreaterThan(BAND_W - 0.003);
    expect(Math.max(...ds)).toBeLessThan(BAND_W + 0.003);
    // The hem, a side and the neck's lowest point, by name.
    expect(Math.min(...inner.map((q) => q.y)) - JERSEY_Y.hem).toBeCloseTo(BAND_W, 2);
    expect(0.5 - Math.max(...inner.map((q) => q.x))).toBeCloseTo(BAND_W, 2);
    const neckLow = Math.max(...inner.filter((q) => Math.abs(q.x) < 0.02).map((q) => q.y));
    expect(JERSEY_Y.neck - neckLow).toBeCloseTo(BAND_W, 2);
  });
});

describe('the lettering', () => {
  const measure = (t: string, px: number): number => t.length * px * 0.62;
  const ppmY = 600 / (MODEL_Y.max - MODEL_Y.min);
  for (const outline of [false, true]) {
    for (const [name, num] of [['SFU', '26'], ['CHMS', '16'], ['MD', '18']] as const) {
      it(`${name} ${num}${outline ? ' (outlined)' : ''}: clear space under the neck band, a gap of 0.35 to 0.45 letter heights to the number, one centred group, clear of the side bands`, () => {
        const at = jerseyLetters(measure, name, num, outline);
        const cap = at.nameCapM;
        expect(at.layout.clearTop, 'at least half the name height under the neck band').toBeGreaterThanOrEqual(cap / 2);
        const gap = at.layout.nameBottom - at.layout.numberTop; // ink to ink, metres
        expect(gap / cap, 'name to number gap over the name height').toBeGreaterThanOrEqual(0.35);
        expect(gap / cap).toBeLessThanOrEqual(0.45);
        expect(Math.abs(at.layout.clearTop - at.layout.clearBottom), 'centred between neck band and hem band, a hair high').toBeLessThan(0.04);
        expect(at.layout.clearBottom).toBeGreaterThan(0);
        expect(at.number.px, 'the number is as large as before (at most 5% less)').toBeGreaterThanOrEqual(171);
        expect(at.name.px, 'the name at most 10% less').toBeGreaterThanOrEqual(65);
        expect(at.name.px).toBeLessThan(at.number.px);
        const half = measure(name, at.name.px) / 440 / 2;
        expect(half).toBeLessThan(halfWidthAt(at.layout.nameTop) - BAND_W);
        expect(measure(num, at.number.px) / 440 / 2).toBeLessThan(halfWidthAt(at.layout.numberTop) - BAND_W);
        expect(at.name.base).toBeLessThan(at.number.base);
        expect(at.number.base).toBeLessThan(600);
        expect(ppmY).toBeGreaterThan(300);
      });
    }
  }
  it('chestLayout is centred whatever the letter heights', () => {
    const l = chestLayout(0.15, 0.37, 0.06);
    expect(l.clearTop + 0.015).toBeCloseTo(l.clearBottom - 0.015, 6);
  });
});
