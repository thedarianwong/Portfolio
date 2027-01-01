// The phone lights and the painted people near the tunnels: no light in front of a mouth, sign, frame, aisle steps or rails from any of
// the five stops (desktop and phone), no light where the shader paints nobody, and nobody painted half cut by a wall, step or rail.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { cellCentre, geoHidden } from '../../src/scene/courtBowl';
import { AISLE, CUT, courtStops, FACE, LOWER, rowTread, SIGN, TUNNELS, tunnelRotY, type TunnelSpot } from '../../src/scene/courtLayout';
import { courtSolids, partlyCovered } from '../../src/scene/courtSight';
import { phoneSpots } from '../../src/scene/lighting';

const SHAPES = { desk: 1280 / 800, phone: 390 / 844 } as const;

type P2 = [number, number];
function hull(pts: P2[]): P2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = (list: P2[]): P2[] => {
    const h: P2[] = [];
    for (const q of list) {
      while (h.length >= 2 && cross(h[h.length - 2]!, h[h.length - 1]!, q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...build(p), ...build([...p].reverse())];
}
const inside = (h: P2[], q: P2): boolean => h.every((a, i) => {
  const b = h[(i + 1) % h.length]!;
  return (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) >= 0;
});

/** A box in a tunnel's frame (across, along, height) as eight world corners. */
function box(t: TunnelSpot, a0: number, a1: number, l0: number, l1: number, y0: number, y1: number): THREE.Vector3[] {
  const rot = tunnelRotY(t);
  const out: THREE.Vector3[] = [];
  for (const a of [a0, a1]) for (const l of [l0, l1]) for (const y of [y0, y1]) {
    const lz = -l;
    out.push(new THREE.Vector3(t.x + a * Math.cos(rot) + lz * Math.sin(rot), y, t.z - a * Math.sin(rot) + lz * Math.cos(rot)));
  }
  return out;
}

/** What must stay clear of lights at each tunnel: the face with its mouth, frame and sign, and the aisle strips with their steps and rails. */
function features(t: TunnelSpot): Array<[string, THREE.Vector3[]]> {
  const side = CUT.halfW + CUT.wall;
  return [
    ['face, mouth, frame and sign', box(t, -FACE.w / 2, FACE.w / 2, CUT.face - 0.1, CUT.face + 0.1, 0, SIGN.y + SIGN.h / 2 + 0.1)],
    ['left aisle, steps and rail', box(t, -side - AISLE.w, -CUT.halfW, -CUT.front, CUT.face, 0, 1.7)],
    ['right aisle, steps and rail', box(t, CUT.halfW, side + AISLE.w, -CUT.front, CUT.face, 0, 1.7)],
  ];
}

/** Where lights would be drawn in front of a tunnel feature from some stop: a description per hit. */
function frontHits(lights: ReadonlyArray<{ pos: THREE.Vector3 }>, aspect: number): string[] {
  const hits: string[] = [];
  for (const stop of courtStops()) {
    const cam = new THREE.PerspectiveCamera(stop.pose.fov, aspect, 0.1, 160);
    cam.position.set(stop.pose.position.x, stop.pose.position.y, stop.pose.position.z);
    cam.lookAt(stop.pose.target.x, stop.pose.target.y, stop.pose.target.z);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    for (const t of TUNNELS) {
      for (const [what, corners] of features(t)) {
        const proj = corners.map((c) => c.clone().project(cam));
        if (proj.some((p) => p.z > 1 || p.z < -1)) continue; // partly behind the camera: not in view as a whole
        const h = hull(proj.map((p) => [p.x, p.y] as P2));
        const far = Math.max(...corners.map((c) => c.distanceTo(cam.position)));
        lights.forEach((l, i) => {
          const q = l.pos.clone().project(cam);
          if (q.z < -1 || q.z > 1 || l.pos.distanceTo(cam.position) >= far) return;
          if (inside(h, [q.x, q.y])) hits.push(`${stop.id ?? 'hoop'}: ${what} at ${t.room}, light ${i}`);
        });
      }
    }
  }
  return hits;
}

describe('phone lights stay off the tunnels', () => {
  const lights = phoneSpots();

  it('there are lights, and every one is on a cell the shader paints (not hoop, aisle or sign strip)', () => {
    expect(lights.length).toBeGreaterThan(1000);
    for (const h of lights) {
      if (h.upper) continue;
      const c = cellCentre(LOWER, h.row, h.cell);
      expect(geoHidden(h.row, c.x, c.z)).toBe(false);
    }
  });

  it('the checker works: a light 1 m in front of a tunnel\'s sign is found from the stop that faces it', () => {
    const t = TUNNELS[1]!;
    const [p] = box(t, 0, 0, CUT.face - 1, CUT.face - 1, SIGN.y, SIGN.y);
    expect(frontHits([{ pos: p! }], SHAPES.desk).length).toBeGreaterThan(0);
  });

  for (const [shape, aspect] of Object.entries(SHAPES)) {
    it(`${shape}: no light is drawn in front of a mouth, sign, frame, aisle step or rail from any of the five stops`, () => {
      expect(frontHits(lights, aspect).slice(0, 5)).toEqual([]);
    });
  }
});

describe('nobody is painted half cut at a tunnel', () => {
  it('every painted person of the lower bowl is whole at every stop', () => {
    const solids = courtSolids();
    let counted = 0;
    const bad: string[] = [];
    for (let row = 0; row < LOWER.rows; row++) {
      const { cells } = cellCentre(LOWER, row, 0);
      for (let cell = 0; cell < cells; cell++) {
        const c = cellCentre(LOWER, row, cell);
        if (geoHidden(row, c.x, c.z)) continue;
        counted++;
        const hit = partlyCovered(c.x, rowTread(LOWER, row) + 0.3, rowTread(LOWER, row) + 0.9, c.z, solids);
        if (hit) bad.push(`row ${row} cell ${cell} (${c.x.toFixed(1)}, ${c.z.toFixed(1)}): ${hit}`);
      }
    }
    expect(counted).toBeGreaterThan(1300);
    expect(bad.slice(0, 8)).toEqual([]);
  });
});
