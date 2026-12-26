// M3-L effects: trusses and lamp banks, beams, ribbons, floor streaks, crowd. One merged or instanced
// mesh per effect; every level change is a uniform write (no rebuild, no `visible` toggle).
import * as THREE from 'three/webgpu';
import {
  abs, cameraPosition, clamp, dot, exp, float, floor, fract, instancedBufferAttribute, instanceIndex, max, min,
  mix, normalize, normalView, normalWorld, output, positionLocal, positionWorld, sin, smoothstep, uniform, vec2, vec3, vec4,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { QualityTier } from '../types';
import {
  grainFrame,
  phaseOf,
  clusterLayout, COURT_LOOK as L, lampOffsets, MAX_CLUSTERS, type Cluster,
} from './look';
import type { RevealUniforms } from './revealNodes';

type N = ReturnType<typeof float>;
const WALL_X = 16.5;
const WALL_Z = 9.5;
const COURT_HALF = [14, 7.5] as const;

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

function boxGeo(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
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

const GAP_X = 3.4; // tunnel portals (2.4 wide each side, plus 1 m clear) in the north and south walls
const GAP_Z = -2.7; // east and west: the portal at z = -6 ends at -3.6; stands start here

/** Standing spots along the four walls for every terrace row, outside the tunnel mouths. */
function crowdSpots(): Array<{ x: number; z: number; y: number; rotY: number }> {
  const { rows, rowStep, rowRise, firstInset, spacing } = L.crowd;
  const out: Array<{ x: number; z: number; y: number; rotY: number }> = [];
  for (let r = 0; r < rows; r++) {
    const inset = firstInset + r * rowStep;
    const y = (rows - r) * rowRise;
    const run = (from: number, to: number, f: (t: number) => void): void => {
      for (let t = from + spacing / 2; t < to; t += spacing) if (rnd(t * 5.3 + r * 2.1) > 0.2) f(t + (rnd(t * 9.1 + r) - 0.5) * 0.12);
    };
    for (const sx of [-1, 1]) {
      run(GAP_X, 13.6, (t) => out.push({ x: sx * t, z: -WALL_Z + inset, y, rotY: 0 }));
      run(GAP_X, 13.6, (t) => out.push({ x: sx * t, z: WALL_Z - inset, y, rotY: Math.PI }));
    }
    // West and east walls: z from the far tunnel to the south corner.
    run(GAP_Z, 8.9, (t) => out.push({ x: -WALL_X + inset, z: t, y, rotY: Math.PI / 2 }));
    run(GAP_Z, 8.9, (t) => out.push({ x: WALL_X - inset, z: t, y, rotY: -Math.PI / 2 }));
  }
  return out;
}

function structureGeometry(): THREE.BufferGeometry {
  const { truss } = L;
  const parts: THREE.BufferGeometry[] = [];
  for (const z of [truss.zFar, truss.zNear]) {
    parts.push(boxGeo(29, truss.thick, truss.thick, 0, truss.y + 0.5, z), boxGeo(29, truss.thick, truss.thick, 0, truss.y - 0.1, z));
    for (let x = -14; x <= 14; x += 1.75) parts.push(boxGeo(0.12, 0.6, 0.12, x, truss.y + 0.2, z));
  }
  for (const c of clusterLayout()) parts.push(boxGeo(1.7, 0.16, 1.0, c.pos[0], c.pos[1] - 0.12, c.pos[2]));
  // Terraces for the crowd: a block per row and wall segment, rising toward the wall.
  const { rows, rowStep, rowRise, firstInset } = L.crowd;
  for (let r = 0; r < rows; r++) {
    const inset = firstInset + r * rowStep;
    const h = (rows - r) * rowRise;
    const c = h / 2;
    for (const sx of [-1, 1]) {
      const mid = (GAP_X + 13.6) / 2 + 1;
      const len = 13.6 - GAP_X + 2;
      parts.push(boxGeo(len, h, rowStep, sx * mid, c, -WALL_Z + inset), boxGeo(len, h, rowStep, sx * mid, c, WALL_Z - inset));
      parts.push(boxGeo(rowStep, h, 8.9 - GAP_Z, sx * (WALL_X - inset), c, (GAP_Z + 8.9) / 2));
    }
  }
  return merged(parts);
}

// --- Ribbons -----------------------------------------------------------------------------------------

function ribbonGeometry(): THREE.BufferGeometry {
  const { ribbon } = L;
  const parts: THREE.BufferGeometry[] = [];
  for (const y of [ribbon.yLower, ribbon.yUpper]) {
    const x = WALL_X - ribbon.inset;
    const z = WALL_Z - ribbon.inset;
    const t = 0.05;
    parts.push(
      boxGeo(x * 2, ribbon.height, t, 0, y, -z),
      boxGeo(x * 2, ribbon.height, t, 0, y, z),
      boxGeo(t, ribbon.height, z * 2, -x, y, 0),
      boxGeo(t, ribbon.height, z * 2, x, y, 0),
    );
  }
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
export function floorMaterial(u: RevealUniforms): THREE.MeshStandardNodeMaterial {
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
  const clusters = clusterLayout();
  let streaks: N = float(0) as unknown as N;
  clusters.forEach((c, i) => {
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
  const broken = h2.mul(0.5).add(0.6).mul(float(1).sub(seam.mul(0.5)));
  // A faint warm self-glow keeps the dark floor corners brown: cool light on near-black reads teal after tone mapping.
  m.emissiveNode = col(s.color).mul(streaks).mul(broken).mul(s.strength).add(col([0.97, 0.52, 0.15]).mul(f.warmGlow).mul(tone)) as never;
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

function shuffled<T>(a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(i * 3.7) * (i + 1));
    [r[i], r[j]] = [r[j] as T, r[i] as T];
  }
  return r;
}

function buildCrowd(u: RevealUniforms): Crowd {
  const c = L.crowd;
  const spots = shuffled(crowdSpots());
  const nFig = Math.min(spots.length, L.tiers.high.figures, Math.floor(18500 / 84));
  // A smooth low-poly bust, revolved: seat, shoulders, neck, head. 6 segments, 84 triangles. Shoulders about 2.2 head widths, sloping, tall torso.
  const geo = new THREE.LatheGeometry(
    ([[0.001, 0], [0.2, 0.02], [0.25, 0.3], [0.07, 0.38], [0.06, 0.46], [0.115, 0.56], [0.09, 0.66], [0.001, 0.7]] as const).map(([x, y]) => new THREE.Vector2(x, y)),
    6,
  );
  const fillA = new Float32Array(nFig);
  const secA = new Float32Array(nFig);
  const mat4 = new THREE.Matrix4();
  const fm = new THREE.MeshBasicNodeMaterial();
  const figures = new THREE.InstancedMesh(geo, fm, nFig);
  spots.slice(0, nFig).forEach((s, i) => {
    // Height, lean and a slight turn vary per person.
    const sc = 1.15 + rnd(i * 1.3) * 0.6;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd(i * 2.1) - 0.5) * 0.14, s.rotY + (rnd(i * 3.7) - 0.5) * 0.5, (rnd(i * 5.9) - 0.5) * 0.2));
    mat4.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(sc * (1 + rnd(i * 7.7) * 0.15), sc, sc * 0.7));
    figures.setMatrixAt(i, mat4);
    const sec = section(s.x, s.z);
    secA[i] = sec;
    fillA[i] = fillAt(sec, i);
  });
  const fillN = instancedBufferAttribute(new THREE.InstancedBufferAttribute(fillA, 1)) as unknown as N;
  const secN = instancedBufferAttribute(new THREE.InstancedBufferAttribute(secA, 1)) as unknown as N;
  const fill = smoothstep(fillN, fillN.add(0.1), u.crowd) as unknown as N;
  const lit = bankByIndex(u, secN);
  const top = clamp(positionLocal.y.div(0.7), 0, 1);
  fm.colorNode = mix(col(c.empty), col(c.silhouette).add(col([0.16, 0.22, 0.34]).mul(lit).mul(clamp(normalWorld.y, 0, 1).pow(2)).mul(top.mul(0.6).add(0.4)).mul(0.2)), fill) as never;
  fm.positionNode = positionLocal.add(vec3(sin(swayPhase.add(fillN.mul(40))).mul(c.sway).mul(top), 0, 0)) as never;
  own(fm);
  figures.frustumCulled = false;

  // Phone lights in the upper stands: flat quads on the wall faces, 2 triangles each.
  const walls: Array<{ x: number; z: number; rotY: number; len: number; axis: 'x' | 'z' }> = [
    { x: 0, z: -WALL_Z + 0.05, rotY: 0, len: 13.4, axis: 'x' },
    { x: 0, z: WALL_Z - 0.05, rotY: Math.PI, len: 13.4, axis: 'x' },
    { x: -WALL_X + 0.05, z: 0, rotY: Math.PI / 2, len: 8.6, axis: 'z' },
    { x: WALL_X - 0.05, z: 0, rotY: -Math.PI / 2, len: 8.6, axis: 'z' },
  ];
  const pts: Array<{ x: number; y: number; z: number; rotY: number }> = [];
  for (const w of walls) {
    for (let r = 0; r < c.phone.rows; r++) {
      const y = c.phone.y0 + ((c.phone.y1 - c.phone.y0) * r) / (c.phone.rows - 1);
      for (let t = -w.len; t <= w.len; t += c.phone.spacing) {
        const j = t + (rnd(t * 7 + r * 13 + w.rotY) - 0.5) * 0.4;
        // Keep clear of the tunnel signs' columns and the jumbotron block on the north wall.
        if (w.axis === 'x' && Math.abs(j) < 3.2 && w.z < 0 && y < 7.6) continue;
        if (rnd(j * 3.3 + y * 9) < 0.28) continue;
        pts.push(w.axis === 'x' ? { x: j + w.x, y, z: w.z, rotY: w.rotY } : { x: w.x, y, z: j + w.z, rotY: w.rotY });
      }
    }
  }
  const sp = shuffled(pts).slice(0, L.tiers.high.phones);
  const pm = new THREE.MeshBasicNodeMaterial();
  const phones = new THREE.InstancedMesh(new THREE.PlaneGeometry(c.phone.size, c.phone.size * 1.7), pm, sp.length);
  const pf = new Float32Array(sp.length);
  sp.forEach((s, i) => {
    mat4.compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.rotY), new THREE.Vector3(1, 1, 1));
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
      figures.count = Math.min(Math.floor(nFig * k.share), k.figures);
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
  const lampGeo = new THREE.BoxGeometry(L.lamp.size, 0.1, L.lamp.size);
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
      for (const o of offs) {
        lamps.setMatrixAt(n, m4.makeTranslation(c.pos[0] + o[0], c.pos[1] + o[1], c.pos[2] + o[2]));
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
