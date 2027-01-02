// The lit boards along the stands' front wall: clear of every tunnel, whole words only, readable, our own names only; and the look of the back hoop.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { BOARD_LETTER, BOARDS, boardGeometry, boardPanels, boardRuns, createBoards, STRIP, stripGeometry } from '../../src/scene/courtBoards';
import { CUT, inTunnel, LOWER, RIBBON, TUNNELS, UPPER } from '../../src/scene/courtLayout';
import { courtMaterial } from '../../src/scene/courtModels';

const lum = (hex: string): number => {
  const c = new THREE.Color(hex); // linear already
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};

describe('the boards round the court', () => {
  it('run along the wall between the four tunnels and never cross one', () => {
    const runs = boardRuns();
    expect(runs).toHaveLength(4);
    for (const p of runs.flat()) {
      for (const t of TUNNELS) {
        const q = inTunnel(t, p.x, p.z);
        expect(q.along > -CUT.front && Math.abs(q.across) < CUT.halfW + CUT.wall).toBe(false);
      }
    }
  });
  it('sit under the first row', () => {
    expect(BOARDS.top).toBeLessThan(LOWER.y0);
    expect(BOARDS.r).toBeLessThan(LOWER.r0);
  });
  it('hold whole panels in every run, so no word is cut', () => {
    const g = boardGeometry(4);
    const u = g.getAttribute('uv');
    let at = 0;
    for (const run of boardRuns()) {
      const first = u.getX(at) * 4;
      const last = u.getX(at + run.length * 2 - 1) * 4;
      expect(last - first).toBeCloseTo(Math.round(last - first), 4);
      at += run.length * 2;
    }
  });
  it('face the court', () => {
    const g = boardGeometry(4);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i += 7) expect(n.getX(i) * p.getX(i) + n.getZ(i) * p.getZ(i)).toBeLessThan(0);
  });
  it('say only the two names, in letters at 7 : 1 or better', () => {
    const panels = boardPanels('Darian Wong', 'MyCareer');
    expect(new Set(panels.map((p) => p.text))).toEqual(new Set(['Darian Wong', 'MyCareer']));
    for (const p of panels) expect((lum(BOARD_LETTER) + 0.05) / (lum(p.fill) + 0.05)).toBeGreaterThanOrEqual(7);
  });
  it('on the strip: between the two light lines, behind them, in front of the upper bowl, and whole where the ring closes', () => {
    expect([STRIP.bottom, STRIP.top]).toEqual([...RIBBON.y]);
    expect(STRIP.r).toBeGreaterThan(RIBBON.r);
    expect(STRIP.r).toBeLessThan(UPPER.r0 - 0.2);
    const u = stripGeometry(4).getAttribute('uv');
    const rounds = u.getX(u.count - 1) - u.getX(0);
    expect(rounds).toBeCloseTo(Math.round(rounds), 4);
  });
  it('are one mesh', () => {
    expect(createBoards('a', 'b').children).toHaveLength(0);
  });
});

describe('the back hoop', () => {
  it('has light of its own on the stand and the glass; no other model does', () => {
    for (const name of ['vc', 'glass']) {
      const src = new THREE.MeshStandardMaterial({ name });
      expect((courtMaterial(src, true, false, false, true) as THREE.MeshStandardNodeMaterial).emissiveNode).toBeTruthy();
      expect((courtMaterial(src, true) as THREE.MeshStandardNodeMaterial).emissiveNode).toBeFalsy();
    }
  });
});
