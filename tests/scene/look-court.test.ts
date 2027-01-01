// M3-L court caps: draw calls, triangles, beam overdraw, beams never contain the camera, one shadow light.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/data/palettes';
import { COURT_POSE, DROP_LAND, DROP_TOP } from '../../src/paths/poses';
import { buildArena } from '../../src/scene/arena';
import { buildEffects, holders } from '../../src/scene/lighting';
import { clusterLayout, COURT_LOOK } from '../../src/scene/look';
import { createRevealUniforms } from '../../src/scene/revealNodes';
import { courtStops, LOWER, rowTread, UPPER } from '../../src/scene/courtLayout';
import type { CameraPose, QualityTier } from '../../src/types';
import { FIXTURE_EXHIBITS } from './fixtures';

const TIERS: QualityTier[] = ['high', 'medium', 'low'];
const tris = (m: THREE.Mesh): number => {
  const g = m.geometry;
  const per = (g.index ? g.index.count : g.attributes['position']!.count) / 3;
  return per * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
};
const drawn = (root: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (!(m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.InstancedMesh).count > 0)) out.push(m);
  });
  return out;
};

describe('effects caps per tier', () => {
  const cap = {
    // Crowd: phone lights are 2-triangle quads on the painted people (no crowd geometry of its own).
    high: { effectTris: 8000, crowdTris: 2800 },
    medium: { effectTris: 6000, crowdTris: 1800 },
    low: { effectTris: 3000, crowdTris: 1200 },
  } as const;

  for (const tier of TIERS) {
    it(`${tier}: four effect draws, one crowd draw, triangles within the table`, () => {
      const fx = buildEffects(createRevealUniforms());
      fx.setTier(tier);
      const meshes = drawn(fx.group);
      const crowd = [fx.crowd.phones].filter((m) => meshes.includes(m));
      const effects = meshes.filter((m) => !crowd.includes(m as THREE.InstancedMesh));
      expect(effects).toHaveLength(4);
      expect(crowd).toHaveLength(1);
      expect(effects.reduce((n, m) => n + tris(m), 0)).toBeLessThanOrEqual(cap[tier].effectTris);
      expect(crowd.reduce((n, m) => n + tris(m), 0)).toBeLessThanOrEqual(cap[tier].crowdTris);
      const k = COURT_LOOK.tiers[tier];
      const beams = effects.find((m) => (m.geometry as THREE.ConeGeometry).type === 'ConeGeometry') as THREE.InstancedMesh;
      expect(beams.count).toBe(k.clusters);
      const lamps = effects.find((m) => (m.geometry as THREE.CylinderGeometry).type === 'CylinderGeometry' && (m as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh;
      expect(lamps.count).toBe(k.clusters * k.lamps);
      expect(fx.crowd.phones.count).toBeLessThanOrEqual(k.phones);
    });
  }

  it('every tier draws phone lights at the spec counts (600, 900, 1,400)', () => {
    const fx = buildEffects(createRevealUniforms());
    for (const [tier, phones] of [['low', 600], ['medium', 900], ['high', 1400]] as const) {
      fx.setTier(tier);
      expect(fx.crowd.phones.count, tier).toBe(phones);
    }
  });

  it('no cut-out figures are built: the crowd is the painted one plus phone lights, each phone a 2-triangle quad', () => {
    const fx = buildEffects(createRevealUniforms());
    expect(Object.keys(fx.crowd).sort()).toEqual(['phones', 'setTier']);
    expect((fx.crowd.phones.geometry.index?.count ?? 0) / 3).toBe(2);
  });

  it('phone holders are cells of the painted grid, on its risers, and there are enough for the high tier', () => {
    const hs = holders();
    expect(hs.length).toBeGreaterThanOrEqual(COURT_LOOK.tiers.high.phones);
    for (const h of hs) {
      expect(Number.isInteger(h.cell) && h.cell >= 0).toBe(true);
      const p = h.upper ? UPPER : LOWER;
      expect(h.pos.y).toBeGreaterThan(rowTread(p, h.row));
      expect(h.pos.y).toBeLessThan(rowTread(p, p.rows - 1));
    }
  });

  it('every beam starts at its cluster', () => {
    const fx = buildEffects(createRevealUniforms());
    const beams = fx.group.children.find((c) => (c as THREE.Mesh).geometry?.type === 'ConeGeometry') as THREE.InstancedMesh;
    const m = new THREE.Matrix4();
    clusterLayout().forEach((c, i) => {
      beams.getMatrixAt(i, m);
      // Scaling x and z only: the apex (local +y) stays on the cluster.
      const apex = new THREE.Vector3(0, COURT_LOOK.beam.length / 2, 0).applyMatrix4(m);
      expect(apex.distanceTo(new THREE.Vector3(...c.pos))).toBeLessThan(1e-4);
    });
  });
});

// --- Beam overdraw and camera containment, from the projection -------------------------------------

type P = [number, number];
function hull(pts: P[]): P[] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P, a: P, b: P): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = (list: P[]): P[] => {
    const h: P[] = [];
    for (const q of list) {
      while (h.length >= 2 && cross(h[h.length - 2]!, h[h.length - 1]!, q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...build(p), ...build(p.slice().reverse())];
}
function clip(poly: P[], axis: 0 | 1, sign: 1 | -1): P[] {
  const inside = (q: P): boolean => sign * q[axis] <= 1;
  const out: P[] = [];
  poly.forEach((cur, i) => {
    const prev = poly[(i + poly.length - 1) % poly.length]!;
    if (inside(cur) !== inside(prev)) {
      const t = (sign - prev[axis]) / (cur[axis] - prev[axis]);
      out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]);
    }
    if (inside(cur)) out.push(cur);
  });
  return out;
}
const area = (poly: P[]): number => Math.abs(poly.reduce((s, q, i) => s + q[0] * poly[(i + 1) % poly.length]![1] - poly[(i + 1) % poly.length]![0] * q[1], 0)) / 2;

function camera(pose: CameraPose, aspect: number): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(pose.fov, aspect, 0.1, 160);
  c.position.set(pose.position.x, pose.position.y, pose.position.z);
  c.lookAt(pose.target.x, pose.target.y, pose.target.z);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  return c;
}

/** Summed on-screen area of the first `n` beams over the viewport area (the viewport is 4 in NDC). */
function overdraw(cam: THREE.PerspectiveCamera, n: number, width: number): number {
  const { length } = COURT_LOOK.beam;
  const radius = COURT_LOOK.beam.radius * width;
  let total = 0;
  for (const c of clusterLayout().slice(0, n)) {
    const apex = new THREE.Vector3(...c.pos);
    const dir = new THREE.Vector3(...c.dir);
    const axis = dir.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
    const up = axis.clone().cross(dir).normalize();
    // Sample the cone surface; samples behind the camera drop out, the rest bound the visible part.
    const ndc: P[] = [];
    for (let h = 0; h <= 12; h++) {
      const ring = apex.clone().addScaledVector(dir, (h / 12) * length);
      for (let k = 0; k < (h === 0 ? 1 : 28); k++) {
        const a = (k / 28) * Math.PI * 2;
        const v = ring.clone().addScaledVector(axis, Math.cos(a) * radius * (h / 12)).addScaledVector(up, Math.sin(a) * radius * (h / 12));
        if (v.clone().applyMatrix4(cam.matrixWorldInverse).z > -cam.near) continue;
        const q = v.project(cam);
        ndc.push([q.x, q.y]);
      }
    }
    if (ndc.length < 3) continue;
    let poly = hull(ndc);
    for (const [axisIx, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) poly = poly.length ? clip(poly, axisIx, sign) : poly;
    total += poly.length ? area(poly) : 0;
  }
  return total / 4;
}

function lerpPose(a: CameraPose, b: CameraPose, t: number): CameraPose {
  const l = (x: number, y: number): number => x + (y - x) * t;
  return {
    position: { x: l(a.position.x, b.position.x), y: l(a.position.y, b.position.y), z: l(a.position.z, b.position.z) },
    target: { x: l(a.target.x, b.target.x), y: l(a.target.y, b.target.y), z: l(a.target.z, b.target.z) },
    fov: l(a.fov, b.fov),
  };
}

const POSES: Array<[string, CameraPose]> = [
  ['drop top', DROP_TOP],
  ['drop land', DROP_LAND],
  ...[0.25, 0.5, 0.75].map((t) => [`reveal ${t}`, lerpPose(DROP_LAND, COURT_POSE, t)] as [string, CameraPose]),
  ['end', COURT_POSE],
  ...courtStops().map((s) => [`stop ${s.id ?? 'hoop'}`, s.pose] as [string, CameraPose]),
];
const ASPECTS: Array<[string, number]> = [['1280x800', 1280 / 800], ['390x844', 390 / 844]];

describe('beam overdraw and camera', () => {
  for (const tier of TIERS) {
    it(`${tier}: summed beam area stays within the cap at every pose and size`, () => {
      const limit = { high: 1.5, medium: 0.8, low: 0.35 }[tier];
      for (const [name, pose] of POSES)
        for (const [size, aspect] of ASPECTS) {
          const o = overdraw(camera(pose, aspect), COURT_LOOK.tiers[tier].clusters, COURT_LOOK.tiers[tier].beamWidth);
          expect(o, `${tier} ${name} ${size}`).toBeLessThanOrEqual(limit);
        }
    });
  }

  it('no beam contains the camera at any pose', () => {
    const { length, radius } = COURT_LOOK.beam;
    for (const [name, pose] of POSES)
      for (const c of clusterLayout()) {
        const rel = new THREE.Vector3(pose.position.x - c.pos[0], pose.position.y - c.pos[1], pose.position.z - c.pos[2]);
        const dir = new THREE.Vector3(...c.dir);
        const along = rel.dot(dir);
        if (along < 0 || along > length) continue;
        const off = rel.clone().addScaledVector(dir, -along).length();
        expect(off, name).toBeGreaterThan((along / length) * radius);
      }
  });
});

describe('court lights and contact shadows', () => {
  const ctx = { exhibits: FIXTURE_EXHIBITS, palette: PALETTES.court, palettes: PALETTES };

  it('exactly one light can cast shadows: the key; the rest are the rim and ambient', () => {
    const set = buildArena(ctx);
    const lights: THREE.Light[] = [];
    set.group.traverse((o) => {
      if ((o as THREE.Light).isLight) lights.push(o as THREE.Light);
    });
    expect(lights.filter((l) => (l as THREE.SpotLight).isSpotLight)).toHaveLength(1);
    expect(set.shadowLights).toHaveLength(1);
    expect(lights.filter((l) => !(l as THREE.SpotLight).isSpotLight).map((l) => l.type).sort()).toEqual(['AmbientLight', 'PointLight']);
    expect(lights.filter((l) => (l as THREE.AmbientLight).isAmbientLight)[0]!.intensity).toBeLessThanOrEqual(0.12); // M6-B golden hour: the shade is lifted from 0.04 to 0.12, still the faintest light
  });

  it('every tier grounds the ball, hoop bases, benches and tables with soft contact shadows; the chairs bring their own', () => {
    const set = buildArena(ctx);
    const round = set.group.getObjectByName('contact-shadows')! as THREE.Mesh;
    for (const tier of ['high', 'medium', 'low'] as const) {
      set.onTier!(tier);
      expect(round.visible, tier).toBe(true);
    }
    // The two hoop bases, the two benches and the two tables (6 quads); the ball's blob is a mesh of its own (it goes with the ball);
    // the chairs' blobs come with the chairs.
    expect(round.geometry.getAttribute('position').count).toBe(24);
    expect((set.group.getObjectByName('contact-shadow-ball') as THREE.Mesh).geometry.getAttribute('position').count).toBe(4);
  });

  it('every tunnel label is on its own sign level; corridor, spill, halo and trim are one mesh each, on the sign levels by vertex', () => {
    const set = buildArena(ctx);
    const out: string[] = [];
    const own: THREE.Mesh[] = [];
    set.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const part = (mesh.material as { userData?: { revealPart?: { kind: string; light?: string } } } | undefined)?.userData?.revealPart;
      if (part?.kind === 'light' && part.light?.startsWith('sign:')) out.push(part.light);
      if (part?.kind === 'own' && mesh.geometry?.getAttribute?.('aRoom')) own.push(mesh);
    });
    for (const room of ['projects', 'work', 'research', 'press']) expect(out.filter((l) => l === `sign:${room}`)).toHaveLength(1);
    expect(own).toHaveLength(4);
    for (const m of own) expect(new Set(Array.from(m.geometry.getAttribute('aRoom').array))).toEqual(new Set([0, 1, 2, 3]));
  });

  it('low-tier court stays under ADR-002: 60 draw calls and 100k triangles', () => {
    const set = buildArena(ctx);
    set.onTier!('low');
    const meshes = drawn(set.group);
    expect(meshes.length).toBeLessThanOrEqual(60);
    expect(meshes.reduce((n, m) => n + tris(m), 0)).toBeLessThanOrEqual(100_000);
  });
});

describe('no rebuilds on a light sweep (check 4)', () => {
  it('a 0-to-1 sweep of every RevealLight, crowd included, leaves every material version and node untouched', () => {
    const set = buildArena({ exhibits: FIXTURE_EXHIBITS, palette: PALETTES.court, palettes: PALETTES });
    const mats = new Map<THREE.Material, { version: number; out: unknown; color: unknown }>();
    set.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const x of m === undefined ? [] : Array.isArray(m) ? m : [m]) {
        const n = x as THREE.Material & { outputNode?: unknown; colorNode?: unknown };
        mats.set(x, { version: x.version, out: n.outputNode, color: n.colorNode });
      }
    });
    expect(mats.size).toBeGreaterThan(15);
    for (const light of Object.keys(set.reveal!) as Array<keyof NonNullable<typeof set.reveal>>)
      for (const v of [0, 0.1, 0.35, 0.7, 1]) set.reveal![light].value = v;
    for (const [m, before] of mats) {
      const n = m as THREE.Material & { outputNode?: unknown; colorNode?: unknown };
      expect(m.version).toBe(before.version);
      expect(n.outputNode).toBe(before.out);
      expect(n.colorNode).toBe(before.color);
    }
    expect(Object.keys(set.reveal!)).toContain('crowd');
  });
});
