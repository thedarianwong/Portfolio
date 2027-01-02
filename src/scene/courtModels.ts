// The model loader: its own lazy chunk (GLTFLoader and the meshopt decoder), fetched only when the court starts swapping.
// Models are vertex-coloured with baked occlusion and no textures; their materials are `vc`, `glow` and `glass`.
import * as THREE from 'three/webgpu';
import { attribute, dot, max, positionLocal, positionWorld, smoothstep, step, vec3, vec4 } from 'three/tsl';
import { markReadable } from './readable';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createAudience } from './courtAudienceMesh';
import { createBoards } from './courtBoards';
import { HOOP, RIM_HEIGHT } from './courtLayout';
import { markNet, netUniforms } from './netSwish';
import { createRetirement } from './retirement';

/**
 * The key light stands over the front hoop only, so the back one (z > 0) was a dark shape with empty glass. It gets the same look
 * as light of its own: how much of its own colour the stand shows, and the glass's pale blue (before the glass's opacity).
 */
export const BACK_HOOP = { body: [0.06, 0.3, 0.55], glass: [0.05, 0.36, 0.62] } as const;

/** How much brighter than its vertex colour a `glow` part shines. */
export const GLOW_GAIN = 2;

/** The node material for a glTF material, by its name. Vertex colours carry the colour and the baked occlusion. */
export function courtMaterial(src: THREE.Material, hasColour = true, tint = false, ball = false, hoopBody = false): THREE.Material {
  const m = src as THREE.MeshStandardMaterial;
  const colour = attribute('color', 'vec4');
  switch (src.name) {
    case 'glow': {
      const g = new THREE.MeshBasicNodeMaterial({ name: 'glow', fog: false });
      // A part without vertex colours shines in the material's own emissive colour.
      const e = (src as THREE.MeshStandardMaterial).emissive ?? new THREE.Color(1, 1, 1);
      g.colorNode = (hasColour ? vec3(colour.x, colour.y, colour.z) : vec3(e.r, e.g, e.b)).mul(GLOW_GAIN) as never;
      return g;
    }
    case 'glass': {
      const g = new THREE.MeshStandardNodeMaterial({ name: 'glass', transparent: true, depthWrite: false, side: THREE.DoubleSide });
      g.color.copy(m.color);
      g.opacity = Math.min(m.opacity, 0.14); g.color.set(0xfff4e6);
      // Rough, so the key light shows as a faint wide sheen: a sharp highlight went through bloom as a lamp and hid the painted square.
      g.roughness = Math.max(m.roughness, 0.85);
      g.metalness = 0;
      if (hoopBody) g.emissiveNode = vec3(...BACK_HOOP.glass).mul(step(0, positionWorld.z)) as never;
      return g;
    }
    default: {
      const g = new THREE.MeshStandardNodeMaterial({ name: src.name || 'vc', roughness: m.roughness ?? 0.7, metalness: m.metalness ?? 0 });
      if (hasColour) { const cool = max(colour.z.sub(colour.x), 0); g.colorNode = (tint ? vec4(colour.x.mul(1.1).add(0.01), colour.y.mul(1.15).add(cool.mul(0.42)).add(0.03), colour.z.mul(1.15).add(0.06), 1) : ball ? vec4(colour.x.mul(1.9).add(0.04), colour.y.mul(3).add(0.02), colour.z.mul(3), 1) : hoopBody ? vec4(vec3(1.06, 1, 0.95).mul(dot(colour.rgb as never, vec3(0.3, 0.5, 0.2)) as never).add(vec3(0.012, 0.012, 0.03)) as never, 1) : vec4(colour.x, colour.y, colour.z, 1)) as never; }
      else g.color.copy(m.color);
      if (hoopBody && hasColour) g.emissiveNode = (g.colorNode as unknown as { rgb: ReturnType<typeof vec3> }).rgb.mul(vec3(...BACK_HOOP.body)).mul(step(0, positionWorld.z)) as never;
      return g;
    }
  }
}

/** Loads one model and swaps its materials for node materials. Rejects on any failure. */
export async function loadCourtModel(name: string): Promise<THREE.Group> {
  const base = import.meta.env.BASE_URL ?? '/';
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}assets/court/${name}.glb`);
  return dressCourtModel(gltf.scene, name);
}

const BOARD_CREAM = 0xe9dccb;
const BOARD_ORANGE = 0xe06a30;

/**
 * The painted border and the shooter's square on the backboard's glass: eight bars, built as one mesh with vertex colours
 * (one draw call, not eight). `size` and `mid` are the glass's own box; the bars sit on its plane.
 */
function hoopFrame(size: THREE.Vector3, mid: THREE.Vector3): THREE.Mesh {
  const flatX = size.x < size.z;
  const w = Math.max(size.x, size.z);
  const h = size.y;
  const k = h / 1.07;
  const parts: THREE.BufferGeometry[] = [];
  // `a` is the offset along the glass's width, `y` the offset up; bw by bh is the bar in that plane, 0.07 k deep.
  const bar = (bw: number, bh: number, a: number, y: number, hex: number): void => {
    const box = new THREE.BoxGeometry(flatX ? 0.07 * k : bw, bh, flatX ? bw : 0.07 * k);
    box.translate(mid.x + (flatX ? 0 : a), mid.y + y, mid.z + (flatX ? a : 0));
    const c = new THREE.Color(hex);
    const n = box.getAttribute('position').count;
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) rgb.set([c.r, c.g, c.b], i * 3);
    box.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(box);
  };
  const t = 0.055 * k;
  const W2 = 0.62 * k;
  const H2 = 0.47 * k;
  const low = -h / 2 + 0.17 * k;
  for (const s of [-1, 1]) {
    bar(t, h, s * (w / 2 - t / 2), 0, BOARD_CREAM);
    bar(w, t, 0, s * (h / 2 - t / 2), BOARD_CREAM);
    bar(t, H2, (s * W2) / 2, low + H2 / 2, BOARD_ORANGE);
  }
  bar(W2 + t, t, 0, low, BOARD_ORANGE);
  bar(W2 + t, t, 0, low + H2, BOARD_ORANGE);
  const geometry = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  // The bars were placed in the glass's own space (the mid is the glass's centre), so the mesh sits at the origin of its parent.
  return new THREE.Mesh(geometry, new THREE.MeshBasicNodeMaterial({ vertexColors: true, fog: false }));
}

/** The net's points follow netSwish.ts: pushed out round the ball, and the lower the point the more it rises and opens. */
function swish(mat: THREE.MeshStandardNodeMaterial, metres: number): void {
  const net = attribute('net', 'vec3');
  const u = netUniforms;
  const on = step(0.001, net.z);
  const near = smoothstep(0.55, 0, net.z.sub(u.ball).abs());
  const out = near.mul(u.bulge).mul(smoothstep(0, 0.25, net.z)).add(net.z.pow(1.5).mul(u.flare));
  mat.positionNode = positionLocal.add(vec3(net.x.mul(out), net.z.pow(1.4).mul(u.lift), net.y.mul(out)).mul(on).div(metres)) as never;
  mat.emissiveNode = (mat.emissiveNode as unknown as ReturnType<typeof vec3>).add(vec3(0.5, 0.62, 0.75).mul(on).mul(u.shine)) as never;
}

/** A parsed model's meshes take the court's node materials; the audience's models carry their instancing builder with them. */
export function dressCourtModel(scene: THREE.Group, name: string): THREE.Group {
  const made = new Map<string, THREE.Material>();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const was = mesh.material as THREE.Material;
    const hasColour = mesh.geometry.hasAttribute('color');
    const key = `${was.uuid}:${hasColour}`;
    let now = made.get(key);
    if (!now) {
      now = courtMaterial(was, hasColour, !/people|ball|jersey|hoop/.test(name), name === 'ball', name === 'hoop');
      made.set(key, now);
    }
    mesh.material = now;
    mesh.castShadow = now.name !== 'glass' && now.name !== 'glow';
    mesh.receiveShadow = false;
    // The jumbotron's and the jerseys' words are in these models: the film keeps its light off them like off the coded shapes they replace.
    if (name === 'jumbotron' || name === 'jersey') markReadable(mesh);
  });
  if (name === 'hoop') {
    const glass: THREE.Mesh[] = [];
    scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name === 'glass') glass.push(m); });
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m.material as THREE.Material).name === 'glass' || (m.material as THREE.Material).name === 'glow') return;
      const metres = markNet(m, scene, { y: RIM_HEIGHT, z: HOOP.rim - HOOP.baseline }, THREE.BufferAttribute, new THREE.Vector3());
      swish(m.material as THREE.MeshStandardNodeMaterial, metres);
    });
    for (const g of glass) {
      g.geometry.computeBoundingBox();
      const b = g.geometry.boundingBox!, size = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3());
      g.add(hoopFrame(size, mid));
    }
  }
  // The audience's instancing code lives in this chunk too: its models carry the builder with them.
  if (name.startsWith('courtside_')) scene.userData.createAudience = createAudience;
  // The boards along the stands' front wall come in with the stands.
  if (name === 'bowl_half') scene.userData.createBoards = createBoards;
  // The Retirement's painting and spotlight ride with the jersey model, in this chunk.
  if (name === 'jersey') scene.userData.createRetirement = createRetirement;
  return scene;
}
