// The plain room shell (floor, ceiling, four walls) only the Press Conference uses: kept out of common.ts so the court's code,
// which loads first, does not carry it.
import * as THREE from 'three/webgpu';
import { std } from './common';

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
