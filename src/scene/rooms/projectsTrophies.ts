// The Hall's trophies from Blender (public/assets/hall/trophies.glb, one small file: hero cup, star trophy, medal, ribbon).
// Loaded in the background while the room is built; the room waits for it only briefly and builds the coded shapes if it
// is late or missing, so nothing is ever swapped in after the room shows (no pop). Only geometry is used: the room shades it.
import * as THREE from 'three/webgpu';
import type { Trophies } from './projectsCases';

const NAMES = { cup: 'hero_cup', star: 'star_trophy', medal: 'medal', ribbon: 'ribbon' } as const;

/** Position, normal and uv only, with the file's baked occlusion kept as a grey `color`; the node's own matrix applied. */
function clean(mesh: THREE.Mesh): THREE.BufferGeometry {
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  const n = src.attributes.position!.count;
  // The file is quantised (meshopt): read through getX/Y/Z so every attribute is a plain Float32Array.
  const floats = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute => {
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) out.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
    return new THREE.BufferAttribute(out, 3);
  };
  g.setAttribute('position', floats(src.attributes.position!));
  g.setAttribute('normal', floats(src.attributes.normal!));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  const col = src.attributes.color;
  const grey = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) grey.fill(col ? col.getX(i) : 1, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(grey, 3));
  if (src.index) g.setIndex(Array.from(src.index.array));
  g.applyMatrix4(mesh.matrixWorld);
  return g;
}

/** The four shapes out of a parsed file, or null if one is missing. */
export function trophiesFrom(scene: THREE.Object3D): Trophies | null {
  scene.updateMatrixWorld(true);
  const found: Partial<Record<keyof typeof NAMES, THREE.BufferGeometry>> = {};
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const [key, name] of Object.entries(NAMES) as Array<[keyof typeof NAMES, string]>) if (o.name === name) found[key] = clean(mesh);
  });
  const { cup, star, medal, ribbon } = found;
  return cup && star && medal && ribbon ? { cup, star, medal, ribbon } : null;
}

/** Null on any failure (no network, no DOM in tests): the room then uses its coded shapes. */
export async function loadTrophies(): Promise<Trophies | null> {
  if (typeof document === 'undefined') return null;
  try {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
    const base = import.meta.env.BASE_URL ?? '/';
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}assets/hall/trophies.glb`);
    return trophiesFrom(gltf.scene);
  } catch {
    return null;
  }
}
