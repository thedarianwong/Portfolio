// The model loader: its own lazy chunk (GLTFLoader and the meshopt decoder), fetched only when the court starts swapping.
// Models are vertex-coloured with baked occlusion and no textures; their materials are `vc`, `glow` and `glass`.
import * as THREE from 'three/webgpu';
import { attribute, vec3, vec4 } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createAudience } from './courtAudienceMesh';
import { createRetirement } from './retirement';

/** How much brighter than its vertex colour a `glow` part shines. */
export const GLOW_GAIN = 2;

/** The node material for a glTF material, by its name. Vertex colours carry the colour and the baked occlusion. */
export function courtMaterial(src: THREE.Material, hasColour = true): THREE.Material {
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
      g.opacity = m.opacity;
      // Rough, so the key light shows as a faint wide sheen: a sharp highlight went through bloom as a lamp and hid the painted square.
      g.roughness = Math.max(m.roughness, 0.85);
      g.metalness = 0;
      return g;
    }
    default: {
      const g = new THREE.MeshStandardNodeMaterial({ name: src.name || 'vc', roughness: m.roughness ?? 0.7, metalness: m.metalness ?? 0 });
      if (hasColour) g.colorNode = vec4(colour.x, colour.y, colour.z, 1) as never;
      else g.color.copy(m.color);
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
      now = courtMaterial(was, hasColour);
      made.set(key, now);
    }
    mesh.material = now;
    mesh.castShadow = now.name !== 'glass' && now.name !== 'glow';
    mesh.receiveShadow = false;
  });
  // The audience's instancing code lives in this chunk too: its models carry the builder with them.
  if (name.startsWith('courtside_')) scene.userData.createAudience = createAudience;
  // The Retirement's painting and spotlight ride with the jersey model, in this chunk.
  if (name === 'jersey') scene.userData.createRetirement = createRetirement;
  return scene;
}
