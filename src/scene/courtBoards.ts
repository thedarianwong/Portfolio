// The lit boards round the arena (Darian 2027-01-01: the court looked empty): on the strip between the two bowls, or along the
// stands' low front wall except at the tunnels. One mesh, one small texture: the site's name and Darian's, never a sponsor.
// Part of the models' own chunk: it comes in with the stands.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texture as tslTexture, uv } from 'three/tsl';
import { inCut, LOWER, ovalAt, RIBBON } from './courtLayout';

/** On the floor, the board's face: a little in front of the wall, off the floor and under the first row. */
export const BOARDS = { r: LOWER.r0 - 0.14, bottom: 0.14, top: 0.9, panel: 3.1, margin: 0.1 } as const;
/** Between the lower and the upper bowl, from one light line to the other. */
export const STRIP = { r: RIBBON.r + 0.04, bottom: RIBBON.y[0] as number, top: RIBBON.y[1] as number, panel: 4.9 } as const;
/** Where the boards are: the strip (the courtside people hide most of the floor ones), the floor, or both; one mesh whichever it is. */
export const BOARDS_AT: 'strip' | 'floor' | 'both' = 'strip' as 'strip' | 'floor' | 'both';

/** The panels in order round the floor; deep colours of the rooms, letters at 7 : 1 or better (tested). */
export const BOARD_LETTER = '#fff0d8';
export const boardPanels = (name: string, site: string): ReadonlyArray<{ text: string; fill: string }> => [
  { text: site, fill: '#123a60' },
  { text: name, fill: '#5a2446' },
  { text: site, fill: '#123a60' },
  { text: name, fill: '#74381f' },
];

export interface BoardPoint {
  x: number;
  z: number;
  /** Metres from the start of its run. */
  s: number;
}

/** The unbroken stretches of wall between the tunnels' cuts, each a list of points in the order the letters read. Pure. */
export function boardRuns(stepDeg = 0.75): BoardPoint[][] {
  const n = Math.round(360 / stepDeg);
  const open = (i: number): boolean => {
    const p = ovalAt(BOARDS.r, i * stepDeg);
    return !inCut(p.x, p.z, Infinity, BOARDS.margin);
  };
  let first = 0;
  while (first < n && open(first)) first++; // start inside a cut, so no run is split at 0 degrees
  const runs: BoardPoint[][] = [];
  let run: BoardPoint[] = [];
  for (let k = 0; k <= n; k++) {
    const i = (first + k) % n;
    if (!open(i)) {
      if (run.length > 2) runs.push(run);
      run = [];
      continue;
    }
    const p = ovalAt(BOARDS.r, i * stepDeg);
    const last = run[run.length - 1];
    run.push({ x: p.x, z: p.z, s: last ? last.s + Math.hypot(p.x - last.x, p.z - last.z) : 0 });
  }
  return runs;
}

/** The ring as one geometry. Each run holds a whole number of panels, so no word is cut at a tunnel. */
export function boardGeometry(cells: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let cell = 0;
  for (const run of boardRuns()) {
    const length = run[run.length - 1]!.s;
    const panels = Math.max(1, Math.round(length / BOARDS.panel));
    const base = pos.length / 3;
    run.forEach((p, i) => {
      const u = (cell + (p.s / length) * panels) / cells;
      pos.push(p.x, BOARDS.bottom, p.z, p.x, BOARDS.top, p.z);
      uvs.push(u, 0, u, 1);
      if (i > 0) {
        const a = base + i * 2;
        index.push(a - 2, a, a - 1, a - 1, a, a + 1);
      }
    });
    cell = (cell + panels) % cells;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The whole ring between the bowls, a whole number of rounds of the panels, so no word is cut where it closes. */
export function stripGeometry(cells: number): THREE.BufferGeometry {
  const n = 480;
  const pts = Array.from({ length: n + 1 }, (_, i) => ovalAt(STRIP.r, (i * 360) / n));
  let s = 0;
  const at = pts.map((p, i) => (i ? (s += Math.hypot(p.x - pts[i - 1]!.x, p.z - pts[i - 1]!.z)) : 0));
  const panels = Math.round(s / STRIP.panel / cells) * cells;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, STRIP.bottom, p.z, p.x, STRIP.top, p.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap((d) => [((d / s) * panels) / cells, 0, ((d / s) * panels) / cells, 1]), 2));
  g.setIndex(Array.from({ length: n }, (_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]).flat());
  g.computeVertexNormals();
  return g;
}

/** The painted panels side by side; null without a 2D canvas (tests). */
function paintBoards(panels: ReturnType<typeof boardPanels>): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W * panels.length;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  panels.forEach((p, i) => {
    g.fillStyle = p.fill;
    g.fillRect(i * W, 0, W, H);
    g.font = '800 66px "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif';
    g.fillStyle = BOARD_LETTER;
    g.fillText(p.text.toUpperCase(), (i + 0.5) * W, H / 2 + 4, W * 0.84);
  });
  g.fillStyle = 'rgba(255, 240, 216, 0.55)';
  g.fillRect(0, 0, c.width, 5);
  g.fillRect(0, H - 5, c.width, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function createBoards(name: string, site: string): THREE.Mesh {
  const panels = boardPanels(name, site);
  const map = paintBoards(panels);
  const geos = [BOARDS_AT !== 'strip' ? boardGeometry(panels.length) : null, BOARDS_AT !== 'floor' ? stripGeometry(panels.length) : null].filter((g) => g !== null);
  const m = new THREE.MeshBasicNodeMaterial({ name: 'boards', fog: false, side: THREE.DoubleSide });
  if (map) m.colorNode = tslTexture(map, uv()).rgb.mul(0.8) as never;
  else m.color.set(panels[0]!.fill);
  const mesh = new THREE.Mesh(mergeGeometries(geos), m);
  mesh.name = 'boards';
  return mesh;
}
