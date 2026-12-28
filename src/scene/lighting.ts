// M3-L effects: trusses and lamp banks, beams, ribbons, floor streaks, crowd. One merged or instanced
// mesh per effect; every level change is a uniform write (no rebuild, no `visible` toggle).
import * as THREE from 'three/webgpu';
import {
  abs, cameraPosition, clamp, dot, exp, float, floor, fract, instancedBufferAttribute, instanceIndex, max, min, step,
  mix, normalize, normalView, output, positionLocal, positionWorld, sin, smoothstep, uniform, vec2, vec3, vec4,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { QualityTier } from '../types';
import {
  grainFrame,
  phaseOf,
  clusterLayout, COURT_LOOK as L, lampOffsets, MAX_CLUSTERS, type Cluster,
} from './look';
import type { RevealUniforms } from './revealNodes';
import { shirtOf } from './courtBowl';
import { aboveSign, FLOOR, HOOP_SIGHT, inCut, inCutAisle, JUMBO, LOWER, ovalAt, OVAL_LONGER, RIBBON, rowCutLimit, rowR, rowTread, UPPER, type BowlPart } from './courtLayout';

type N = ReturnType<typeof float>;
/** Half the floor's width (x) and length (z), for the honey's fade into the dark surround. */
const COURT_HALF = [FLOOR.width / 2, FLOOR.length / 2] as const;

/** Seconds, advanced by the render loop only while it runs and motion is allowed: paused, seeking and reduced motion hold it. */
const lookFrame = uniform(0);
const hazePhase = uniform(0);
const swayPhase = uniform(0);
const twinklePhase = uniform(0);
const TWINKLE_SPEED = 0.9;
/** Grain frame, an exact integer: renderer.ts hashes it with the pixel index in integer math. */
export const grainFrameNode = lookFrame;
/**
 * Advance the look clock to `seconds`. Everything periodic reads a phase reduced in doubles here, so
 * hours of uptime lose no float32 precision (and the sine never jumps: the phase is the same angle).
 */
export function setLookTime(seconds: number): void {
  lookFrame.value = grainFrame(seconds);
  hazePhase.value = phaseOf(seconds, L.beam.hazeSpeed);
  swayPhase.value = phaseOf(seconds, L.crowd.swaySpeed);
  twinklePhase.value = phaseOf(seconds, TWINKLE_SPEED);
}
/** 1 on tiers with haze drift. */
const hazeOn = uniform(1);
/** Clusters on this tier (a prefix of the 12). */
const clusterCount = uniform(MAX_CLUSTERS);

/** Deterministic 0..1 hash, so layouts and captures repeat. */
function rnd(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const col = (c: readonly [number, number, number]): N => vec3(c[0], c[1], c[2]) as unknown as N;

/** (house level - work light) / (1 - work light), clamped: 0 at the work light. */
function bankOf(u: RevealUniforms, bank: 1 | 2 | 3 | 4): N {
  return clamp(u[`house:${bank}`].sub(L.workLight).div(1 - L.workLight), 0, 1) as unknown as N;
}

/** Bank level picked per instance from a 0..3 index node. */
function bankByIndex(u: RevealUniforms, idx: N): N {
  let sum: N = float(0) as unknown as N;
  for (let b = 0; b < 4; b++) sum = sum.add(bankOf(u, (b + 1) as 1 | 2 | 3 | 4).mul(clamp(float(1).sub(abs(idx.sub(b))), 0, 1))) as unknown as N;
  return sum;
}

function ribbonOf(u: RevealUniforms): N {
  return smoothstep(0.9, 1, min(min(u['house:1'], u['house:2']), min(u['house:3'], u['house:4']))) as unknown as N;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts) as THREE.BufferGeometry;
  parts.forEach((p) => p.dispose());
  return g;
}

function own<T extends THREE.Material>(m: T): T {
  m.userData.revealPart = { kind: 'own' };
  (m as unknown as { outputNode: unknown }).outputNode = vec4(output.rgb, output.a);
  return m;
}

// --- Trusses, lamp housings and the crowd's terraces: one dark merged mesh ---------------------------

/** Seats of one crowd ring: a heading and radius per person, in front of the row's riser. */
interface Spot {
  x: number;
  y: number;
  z: number;
  /** Heading from the centre in radians, clockwise from forward. */
  a: number;
  rotY: number;
}

/** The bowl model's aisles, in degrees of the oval's angle (right half; mirrored), a little over half a metre either side. */
const AISLES = [62, 90, 118];
const inAisle = (r: number, rad: number): boolean => {
  const deg = Math.abs((rad * 180) / Math.PI);
  return AISLES.some((a) => Math.abs(deg - a) < ((0.8 / (r + OVAL_LONGER / 2)) * 180) / Math.PI);
};
/** A seated head is higher than a figure standing on the tread: the seat is 0.45 m up. */
const SEAT_LIFT = 0.2;

/** Every seat of both tiers outside the tunnel windows, with some left empty and each a little off its mark. */
export function crowdSpots(): Spot[] {
  const out: Spot[] = [];
  const parts: Array<[BowlPart, number]> = [[LOWER, 0], [UPPER, 1]];
  for (const [p, pi] of parts) {
    for (let i = 0; i < p.rows; i++) {
      const r = rowR(p, i) + p.depth * 0.5;
      const cut = rowCutLimit(p, i);
      // People are spaced along the ring's own length (about its mean radius), so the oval's ends are as full as its sides.
      const step = L.crowd.spacing / (r + OVAL_LONGER / 2);
      for (let a = step / 2; a < Math.PI * 2; a += step) {
        if (rnd(a * 91 + i * 7.1 + pi * 3.3) < 0.15) continue;
        const j = a - Math.PI + (rnd(a * 13 + i) - 0.5) * step * 0.3;
        const o = ovalAt(r, (j * 180) / Math.PI);
        // Nobody in a cut's aisle (beside its walls, with steps), nor right above a sign, nor behind a hoop's stand: they would be half hidden.
        if (pi === 0 && (inCutAisle(o.x, o.z) || aboveSign(o.x, o.z, i) || (i < HOOP_SIGHT.rows && Math.abs(o.x) < HOOP_SIGHT.halfX && Math.abs(o.z) > HOOP_SIGHT.minZ))) continue;
        if (cut > -Infinity && inCut(o.x, o.z, cut, 0.4)) continue;
        if (inAisle(r, j)) continue;
        const heading = Math.atan2(o.x, -o.z);
        out.push({ x: o.x, y: rowTread(p, i) + SEAT_LIFT, z: o.z, a: heading, rotY: -heading });
      }
    }
  }
  return out;
}

/** The ring truss: two rails and posts in 32 straight pieces, a housing under every cluster. One dark mesh. */
function structureGeometry(): THREE.BufferGeometry {
  const { truss } = L;
  const parts: THREE.BufferGeometry[] = [];
  const piece = (w: number, h: number, d: number, a: number, r: number, y: number): THREE.BufferGeometry =>
    new THREE.BoxGeometry(w, h, d).rotateY(-a).translate(r * Math.sin(a), y, -r * Math.cos(a));
  const chord = 2 * truss.r * Math.sin(Math.PI / truss.segments) + 0.04;
  for (let k = 0; k < truss.segments; k++) {
    const a = ((k + 0.5) / truss.segments) * Math.PI * 2;
    parts.push(piece(chord, truss.thick, truss.thick, a, truss.r, truss.y + 0.5), piece(chord, truss.thick, truss.thick, a, truss.r, truss.y - 0.1), piece(0.12, 0.6, 0.12, a, truss.r, truss.y + 0.2));
  }
  for (const c of clusterLayout()) {
    const a = Math.atan2(c.pos[0], -c.pos[2]);
    parts.push(piece(1.7, 0.16, 1.0, a, truss.r, c.pos[1] - 0.12));
  }
  return merged(parts);
}

// --- Ribbons -----------------------------------------------------------------------------------------

/** Two thin bands round the fascia, seen from inside. */
function ribbonGeometry(): THREE.BufferGeometry {
  // A ring of side radius r is the unit cylinder squeezed to the oval: x by r, z by r + OVAL_LONGER.
  const parts = RIBBON.y.map((y) => new THREE.CylinderGeometry(1, 1, RIBBON.height, 96, 1, true).scale(RIBBON.r, 1, RIBBON.r + OVAL_LONGER).translate(0, y, 0));
  return merged(parts);
}

// --- Beams -------------------------------------------------------------------------------------------

function beamMaterial(u: RevealUniforms): THREE.MeshBasicNodeMaterial {
  const { beam } = L;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.fog = false;
  const idx = instanceIndex.toFloat() as unknown as N;
  const bank = bankByIndex(u, idx.mod(4) as unknown as N);
  const along = positionLocal.y.negate().div(beam.length).add(0.5);
  const edge = abs(normalView.z).pow(1.1);
  const haze = float(1).sub(hazeOn.mul(beam.haze).mul(sin(hazePhase.add(idx.mul(1.7))).mul(0.5).add(0.5)));
  const live = float(1).sub(smoothstep(clusterCount.sub(0.5), clusterCount.add(0.5), idx));
  m.colorNode = col(beam.color);
  m.opacityNode = bank
    .mul(smoothstep(beam.fadeY[0], beam.fadeY[1], positionWorld.y))
    .mul(smoothstep(0, 0.12, along))
    .mul(edge).mul(haze).mul(live).mul(beam.peak);
  return own(m);
}

// --- Floor -------------------------------------------------------------------------------------------

/** Procedural maple planks plus soft lamp streaks stretched toward the viewer. */
export function floorMaterial(u: RevealUniforms, clusterCap = MAX_CLUSTERS): THREE.MeshStandardNodeMaterial {
  const f = L.floor;
  const m = new THREE.MeshStandardNodeMaterial({ color: f.color, roughness: f.roughness });
  const p = positionWorld.xz;
  const hash = (v: unknown): N => fract(sin((v as N).mul(127.1).add(311.7)).mul(43758.5453) as never) as unknown as N;
  const row = floor(p.y.div(f.plank)) as unknown as N;
  const off = hash(row).mul(f.board);
  const x = p.x.add(off);
  const boardId = floor(x.div(f.board)) as unknown as N;
  const h2 = hash(row.mul(31.7).add(boardId));
  const fy = fract(p.y.div(f.plank) as never) as unknown as N;
  const fx = fract(x.div(f.board) as never) as unknown as N;
  const seam = float(1).sub(smoothstep(0, 0.045, min(min(fy, float(1).sub(fy)), min(fx, float(1).sub(fx)).mul(f.board / f.plank))));
  const grain = sin(x.mul(46).add(h2.mul(40)).add(p.y.mul(3))).mul(f.grain).add(sin(p.y.mul(190)).mul(f.grain * 0.4));
  // The honey fades into the dark surround over the last metres, so the court has no hard rim.
  const edge = smoothstep(0, f.edgeFade, min(abs(p.x).negate().add(COURT_HALF[0]), abs(p.y).negate().add(COURT_HALF[1])));
  const tone = h2.mul(0.34).add(0.78).add(grain).mul(edge.mul(1 - f.edgeDark).add(f.edgeDark));
  m.colorNode = col([1, 1, 1]).mul(tone).mul(float(1).sub(seam.mul(0.55))).mul(col([0.97, 0.52, 0.15])) as never;
  m.roughnessNode = float(f.roughness).add(h2.mul(0.06)).add(seam.mul(0.3)) as never;

  // Streaks: for each cluster, a gaussian across the view direction, long toward the camera.
  const s = L.floorStreak;
  // Only the clusters the tier draws: every one is a loop pass for every floor pixel, and phones fill a lot of floor.
  const clusters = clusterLayout(clusterCap);
  let streaks: N = float(0) as unknown as N;
  // Where each beam lands, a soft pool of light on the floor (in the same loop, so no extra draw and no extra pass).
  let pools: N = float(0) as unknown as N;
  clusters.forEach((c, i) => {
    const reach = -c.pos[1] / c.dir[1];
    const aim = vec2(c.pos[0] + c.dir[0] * reach, c.pos[2] + c.dir[2] * reach);
    const pd = p.sub(aim);
    pools = pools.add(exp(dot(pd, pd).div(L.pool.radius * L.pool.radius).negate()).mul(bankOf(u, c.bank)).mul(clamp(clusterCount.sub(i), 0, 1))) as unknown as N;
    const centre = vec2(c.pos[0], c.pos[2]);
    const toCam = normalize(cameraPosition.xz.sub(centre));
    const d = p.sub(centre);
    const a = dot(d, toCam);
    const b = d.x.mul(toCam.y).sub(d.y.mul(toCam.x));
    const widen = float(1).add(max(a, 0).mul(0.16));
    const across = exp(b.div(widen.mul(s.width)).pow(2).negate());
    const along = smoothstep(-0.9, 0.5, a).mul(exp(max(a, 0).div(s.length).mul(2.2).negate()));
    streaks = streaks.add(across.mul(along).mul(bankOf(u, c.bank)).mul(clamp(clusterCount.sub(i), 0, 1))) as unknown as N;
  });
  // The jumbotron's own streak, toward the viewer like a lamp's, in its cool light and at the jumbotron's level.
  {
    const centre = vec2(JUMBO.x, JUMBO.z);
    const toCam = normalize(cameraPosition.xz.sub(centre));
    const d = p.sub(centre);
    const a = dot(d, toCam);
    const b = d.x.mul(toCam.y).sub(d.y.mul(toCam.x));
    const across = exp(b.div(float(1).add(max(a, 0).mul(0.1)).mul(L.jumbo.width)).pow(2).negate());
    const along = smoothstep(0, 4, a).mul(exp(max(a, 0).div(L.jumbo.length).mul(2.2).negate()));
    streaks = streaks.add(across.mul(along).mul(u.jumbotron as unknown as N).mul(L.jumbo.strength / s.strength)) as unknown as N;
  }
  const broken = h2.mul(0.5).add(0.6).mul(float(1).sub(seam.mul(0.5)));
  // A faint warm self-glow keeps the dark floor corners brown: cool light on near-black reads teal after tone mapping.
  m.emissiveNode = col(s.color).mul(streaks).mul(broken).mul(s.strength).add(col(L.pool.color).mul(pools).mul(L.pool.strength).mul(tone)).add(col([0.97, 0.52, 0.15]).mul(f.warmGlow).mul(tone)) as never;
  return m;
}

// --- Crowd -------------------------------------------------------------------------------------------

function section(x: number, z: number): 0 | 1 | 2 | 3 {
  return z < 0 ? (x < 0 ? 0 : 1) : x >= 0 ? 2 : 3;
}

/** Fill threshold: sections go 1..4 in house order, each with jitter, all full at crowd = 1. */
function fillAt(sec: number, i: number): number {
  return ((sec + rnd(i + 5.5) * 0.9) / 4) * 0.9;
}

interface Crowd {
  figures: THREE.InstancedMesh;
  phones: THREE.InstancedMesh;
  setTier(t: QualityTier): void;
}

function shuffled<T>(a: T[], salt = 3.7): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(i * salt) * (i + 1));
    [r[i], r[j]] = [r[j] as T, r[i] as T];
  }
  return r;
}

/** A bust cut-out of 8 triangles (a 10-sided outline: shoulders, neck, head), facing +z. */
function figureGeometry(): THREE.BufferGeometry {
  const { w, h } = L.crowd.figure;
  const s = new THREE.Shape();
  const pts: Array<[number, number]> = [[-0.5, 0], [0.5, 0], [0.5, 0.4], [0.3, 0.56], [0.17, 0.64], [0.2, 0.78], [0.09, 1], [-0.09, 1], [-0.2, 0.78], [-0.17, 0.64], [-0.3, 0.56], [-0.5, 0.4]];
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x * w, y * h) : s.lineTo(x * w, y * h)));
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return g;
}

function buildCrowd(u: RevealUniforms): Crowd {
  const c = L.crowd;
  const spots = crowdSpots();
  const figSpots = shuffled(spots).slice(0, L.tiers.high.figures);
  const nFig = figSpots.length;
  const fillA = new Float32Array(nFig);
  const secA = new Float32Array(nFig);
  const tintA = new Float32Array(nFig);
  const mat4 = new THREE.Matrix4();
  const fm = new THREE.MeshBasicNodeMaterial();
  const figures = new THREE.InstancedMesh(figureGeometry(), fm, nFig);
  figSpots.forEach((s, i) => {
    // Height and a slight turn vary per person; a flat cut-out faces the centre.
    const sc = 0.95 + rnd(i * 1.3) * 0.3;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.rotY + (rnd(i * 3.7) - 0.5) * 0.4);
    mat4.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(sc, sc * (0.9 + rnd(i * 2.2) * 0.2), 1));
    figures.setMatrixAt(i, mat4);
    const sec = section(s.x, s.z);
    secA[i] = sec;
    fillA[i] = fillAt(sec, i);
    tintA[i] = rnd(i * 5.9);
  });
  const fillN = instancedBufferAttribute(new THREE.InstancedBufferAttribute(fillA, 1)) as unknown as N;
  const secN = instancedBufferAttribute(new THREE.InstancedBufferAttribute(secA, 1)) as unknown as N;
  const tintN = instancedBufferAttribute(new THREE.InstancedBufferAttribute(tintA, 1)) as unknown as N;
  const fill = smoothstep(fillN, fillN.add(0.1), u.crowd) as unknown as N;
  const lit = bankByIndex(u, secN);
  const top = clamp(positionLocal.y.div(c.figure.h), 0, 1);
  const shirt = shirtOf(tintN);
  fm.colorNode = mix(col(c.empty), shirt.mul(tintN.mul(0.5).add(0.5)).mul(c.shirt * 1.2).mul(top.mul(0.5).add(0.6)).mul(lit), fill) as never;
  // A person: sways a little; one in four has their arms up (the shoulders lift to head height) and bobs as they cheer. The head is
  // a little rounder than a cut-out, its shoulders narrower or wider per person. Time holds under reduced motion (setLookTime).
  const cheer = step(0.76, fract(tintN.mul(13.7))) as unknown as N;
  const side = smoothstep(0.22, 0.5, abs(positionLocal.x.div(c.figure.w))) as unknown as N;
  const lift = cheer.mul(side).mul(smoothstep(0.15, 0.4, top)).mul(c.figure.h * 0.52) as unknown as N;
  const bob = cheer.mul(abs(sin(swayPhase.mul(3.1).add(fillN.mul(61))))).mul(0.07) as unknown as N;
  const wide = fract(tintN.mul(7.3)).mul(0.3).add(0.85) as unknown as N;
  fm.positionNode = vec3(
    positionLocal.x.mul(wide).add(sin(swayPhase.add(fillN.mul(40))).mul(c.sway).mul(top)),
    positionLocal.y.add(lift).add(bob),
    positionLocal.z,
  ) as never;
  own(fm);
  figures.frustumCulled = false;

  // Phone lights among the seats: flat quads, 2 triangles each, at chest height.
  const sp = shuffled(spots, 5.3).slice(0, L.tiers.high.phones);
  const pm = new THREE.MeshBasicNodeMaterial();
  const phones = new THREE.InstancedMesh(new THREE.PlaneGeometry(c.phone.size, c.phone.size * 1.7), pm, sp.length);
  const pf = new Float32Array(sp.length);
  sp.forEach((s, i) => {
    const up = 0.5 + rnd(i * 4.1) * 0.35;
    mat4.compose(new THREE.Vector3(s.x, s.y + up, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.rotY), new THREE.Vector3(1, 1, 1));
    phones.setMatrixAt(i, mat4);
    pf[i] = fillAt(section(s.x, s.z), i + 900);
  });
  const pfN = instancedBufferAttribute(new THREE.InstancedBufferAttribute(pf, 1)) as unknown as N;
  const twinkle = sin(twinklePhase.add(pfN.mul(97))).mul(0.15).add(0.85);
  pm.colorNode = col(c.phone.color).mul(c.phone.intensity).mul(smoothstep(pfN, pfN.add(0.1), u.crowd)).mul(twinkle) as never;
  own(pm);
  phones.frustumCulled = false;

  return {
    figures,
    phones,
    setTier(t) {
      const k = L.tiers[t];
      figures.count = Math.min(nFig, k.figures);
      figures.visible = k.figures > 0;
      phones.count = Math.min(sp.length, k.phones);
    },
  };
}

// --- Assembly ----------------------------------------------------------------------------------------

export interface Effects {
  group: THREE.Group;
  crowd: Crowd;
  setTier(t: QualityTier): void;
}

export function buildEffects(u: RevealUniforms): Effects {
  const group = new THREE.Group();
  const clusters = clusterLayout();

  // Unlit dark: a lit truss under the key spot read as a stray pale bar.
  const structure = new THREE.Mesh(structureGeometry(), new THREE.MeshBasicNodeMaterial({ color: 0x0b0d12 }));

  const lampMat = new THREE.MeshBasicNodeMaterial();
  const lampCap = MAX_CLUSTERS * L.tiers.high.lamps;
  // Round lamps (a 10-sided disc), not squares: a square, bright lamp bloomed into a white box.
  const lampGeo = new THREE.CylinderGeometry(L.lamp.size / 2, L.lamp.size / 2, 0.08, 10);
  const lampBank = new Float32Array(lampCap);
  const lampAttr = new THREE.InstancedBufferAttribute(lampBank, 1);
  lampAttr.setUsage(THREE.DynamicDrawUsage);
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, lampCap);
  lampMat.colorNode = col(L.lamp.color).mul(L.lamp.intensity).mul(bankByIndex(u, instancedBufferAttribute(lampAttr) as unknown as N)) as never;
  own(lampMat);
  lamps.frustumCulled = false;

  const beams = new THREE.InstancedMesh(new THREE.ConeGeometry(L.beam.radius, L.beam.length, 14, 1, true), beamMaterial(u), MAX_CLUSTERS);
  beams.frustumCulled = false;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const down = new THREE.Vector3(0, -1, 0);
  const placeBeams = (width: number): void => {
    clusters.forEach((c: Cluster, i) => {
      const dir = new THREE.Vector3(...c.dir);
      q.setFromUnitVectors(down, dir);
      const centre = new THREE.Vector3(...c.pos).addScaledVector(dir, L.beam.length / 2);
      beams.setMatrixAt(i, m4.compose(centre, q, new THREE.Vector3(width, 1, width)));
    });
    beams.instanceMatrix.needsUpdate = true;
  };

  const ribbonMat = new THREE.MeshBasicNodeMaterial();
  ribbonMat.side = THREE.BackSide;
  ribbonMat.colorNode = col(L.ribbon.color).mul(L.ribbon.intensity).mul(ribbonOf(u)) as never;
  own(ribbonMat);
  const ribbons = new THREE.Mesh(ribbonGeometry(), ribbonMat);

  const crowd = buildCrowd(u);
  group.add(structure, lamps, beams, ribbons, crowd.figures, crowd.phones);

  const setTier = (t: QualityTier): void => {
    const k = L.tiers[t];
    clusterCount.value = k.clusters;
    hazeOn.value = k.haze ? 1 : 0;
    beams.count = k.clusters;
    placeBeams(k.beamWidth);
    let n = 0;
    const offs = lampOffsets(k.lamps);
    clusters.slice(0, k.clusters).forEach((c) => {
      // A cluster's lamps run along the ring's tangent there.
      const a = Math.atan2(c.pos[0], -c.pos[2]);
      const qa = new THREE.Quaternion().setFromAxisAngle(down.clone().negate(), a);
      for (const o of offs) {
        const at = new THREE.Vector3(o[0], o[1], o[2]).applyQuaternion(qa).add(new THREE.Vector3(...c.pos));
        lamps.setMatrixAt(n, m4.compose(at, qa, new THREE.Vector3(1, 1, 1)));
        lampBank[n++] = c.bank - 1;
      }
    });
    lamps.count = n;
    lamps.instanceMatrix.needsUpdate = true;
    lampAttr.needsUpdate = true;
    crowd.setTier(t);
  };
  setTier('high');
  return { group, crowd, setTier };
}
