// Shared builders for primitive sets. All three.js code here is reachable only through src/scene/index.
import * as THREE from 'three/webgpu';
import type { Exhibit, Palettes, PickTarget, QualityTier, RetireLevel, RoomMove, RoomPalette, ShootLevel, WalkLight } from '../../types';
import type { ModelSlot } from '../modelSwap';
import type { RevealUniforms } from '../revealNodes';

export interface BuildContext {
  exhibits: readonly Exhibit[];
  palette: RoomPalette;
  palettes: Palettes;
  /** The quality tier now, so a room paints its textures once, for the right size. */
  tier?: QualityTier;
  /** Tests only: the Hall's Blender trophies, already parsed. Left out, the room fetches them itself. */
  trophies?: import('./projectsCases').Trophies | null;
}

export interface BuiltSet {
  group: THREE.Group;
  pickables: THREE.Mesh[];
  /** Lights whose shadow map follows the quality tier. */
  shadowLights: THREE.SpotLight[];
  /** Reveal light levels (court only): one uniform per RevealLight. */
  reveal?: RevealUniforms;
  /** Called with the quality tier on build and whenever it changes (caps, contact shadows). */
  onTier?: (tier: QualityTier) => void;
  /** Walk-in light level, 0..1. Called for every WalkLight on build and on each change; a set ignores the ones it does not use. */
  setWalkLevel?: (light: WalkLight, level: number) => void;
  /** Walk-in prop level, 0 before .. 1 finished (M5). Called for every RoomMove on build and on each change. */
  setMoveLevel?: (move: RoomMove, level: number) => void;
  /** The Retirement's levels (court only), at rest on build: the standing court. Called for each RetireLevel on build and on each change. */
  setRetireLevel?: (level: RetireLevel, value: number) => void;
  /** Shoot Around's levels (court only), 0 at rest. Called for each ShootLevel on build and on each change. */
  setShootLevel?: (level: ShootLevel, value: number) => void;
  /** Brings in Shoot Around's code (court only). Resolves true when it came in just now, so the hall can compile it. */
  loadShoot?: () => Promise<boolean>;
  /** Resolves when the set's late assets (a font) are in. showPlace waits for it only briefly. */
  ready?: Promise<void>;
  /** The pointer is over this pickable, or over none (null). Mouse and pen only. */
  setHover?: (target: PickTarget | null) => void;
  /** Called every drawn frame (and by renderNow) with the time in ms and the real camera, for eased effects and props that follow the eyes. */
  update?: (nowMs: number, camera: THREE.Camera) => void;
  /** Brings the layout of what can be picked up to date for the camera's present shape (its aspect), without moving any clock. Called before a measure or a pick, so no drawn frame is needed first. */
  fit?: (camera: THREE.Camera) => void;
  /** Blender models that replace coded shapes while the court is covered (the court only; see modelSwap.ts). Each applies a loaded model. */
  models?: ModelSlot<THREE.Group>[];
  /** The court stop faced or being turned to: a room id, or null for the hoop (the jumbotron's ring screen names it). */
  setFaced?: (id: string | null) => void;
  /** Frees what disposeTree cannot reach: textures held by shader nodes. */
  dispose?: () => void;
}

/**
 * A room built in stages. Each `yield` lets the page draw a frame; a yielded promise is waited for (briefly).
 * The set exists only when the generator returns it, so a room is never seen half built.
 */
export type StagedBuild = Generator<Promise<void> | void, BuiltSet, void>;

export function std(color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0): THREE.MeshStandardNodeMaterial {
  return new THREE.MeshStandardNodeMaterial({ color, roughness, metalness });
}

/** Self-lit material. `boost` above 1 pushes it over the bloom threshold on high tier. */
export function glow(color: THREE.ColorRepresentation, boost = 2.5): THREE.MeshStandardNodeMaterial {
  const c = new THREE.Color(color);
  return new THREE.MeshStandardNodeMaterial({ color: c.clone().multiplyScalar(0.2), emissive: c, emissiveIntensity: boost, roughness: 0.5 });
}

export function box(
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  parent?: THREE.Object3D,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent?.add(m);
  return m;
}

export function setPick(mesh: THREE.Mesh, target: PickTarget): void {
  mesh.userData.pick = target;
}

/** Key spot, optional rim point and a faint ambient from the palette (ADR-002). */
export function placeLights(
  palette: RoomPalette,
  o: { keyAt: [number, number, number]; keyTo: [number, number, number]; keyIntensity: number; angle: number; rimAt: [number, number, number]; rimIntensity: number; ambient: number; penumbra?: number },
): { group: THREE.Group; key: THREE.SpotLight } {
  const group = new THREE.Group();
  const key = new THREE.SpotLight(palette.keyLight, o.keyIntensity, 0, o.angle, o.penumbra ?? 0.6, 2);
  key.position.set(...o.keyAt);
  key.target.position.set(...o.keyTo);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 40;
  group.add(key, key.target);
  if (palette.rimLight) {
    const rim = new THREE.PointLight(palette.rimLight, o.rimIntensity, 0, 2);
    rim.position.set(...o.rimAt);
    group.add(rim);
  }
  group.add(new THREE.AmbientLight(palette.keyLight, o.ambient));
  return { group, key };
}

export interface ShellOptions {
  width: number;
  depth: number;
  height: number;
  floor: THREE.ColorRepresentation;
  wall: THREE.ColorRepresentation;
  /** Optional painted colour for the floor and for the walls and ceiling (a node); the colours above stay as the fallback. */
  floorNode?: unknown;
  wallNode?: unknown;
}

/** Floor, ceiling and four walls centred on x = 0, spanning z = -depth/2 .. depth/2. */
export function shell(o: ShellOptions): THREE.Group {
  const g = new THREE.Group();
  const floor = std(o.floor, 0.85);
  const wall = std(o.wall, 0.9);
  if (o.floorNode) floor.colorNode = o.floorNode as never;
  if (o.wallNode) wall.colorNode = o.wallNode as never;
  const { width: w, depth: d, height: h } = o;
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), wall);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = h;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wall);
  back.position.set(0, h / 2, -d / 2);
  back.receiveShadow = true;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wall);
  front.position.set(0, h / 2, d / 2);
  front.rotation.y = Math.PI;
  const left = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wall);
  left.position.set(-w / 2, h / 2, 0);
  left.rotation.y = Math.PI / 2;
  left.receiveShadow = true;
  const right = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wall);
  right.position.set(w / 2, h / 2, 0);
  right.rotation.y = -Math.PI / 2;
  right.receiveShadow = true;
  g.add(floorMesh, ceil, back, front, left, right);
  return g;
}

/** Disposes geometries and materials (and their textures) under `root`. */
export function disposeTree(root: THREE.Object3D): void {
  const seen = new Set<unknown>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) (mesh as THREE.InstancedMesh).dispose();
    if (!seen.has(mesh.geometry)) {
      seen.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (seen.has(m)) continue;
      seen.add(m);
      for (const v of Object.values(m)) if ((v as THREE.Texture | undefined)?.isTexture) (v as THREE.Texture).dispose();
      m.dispose();
    }
  });
}
