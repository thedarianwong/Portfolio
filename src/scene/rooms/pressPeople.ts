// The Press Conference's reporters: the court's own seated people and chairs (the same models), tinted dark, four rows of eight
// facing the stage, with press cameras on tripods around them. One of them (the asker) raises a hand.
import * as THREE from 'three/webgpu';
import { attribute, uniform, instancedBufferAttribute, mix, step, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PRESS_SET } from '../../paths/roomSets';
import { CLOTH_TONES, HAIR_TONES, SKIN_TONES } from '../courtAudience';
import { bake } from '../courtAudienceMesh';

export interface Reporter {
  x: number;
  z: number;
  variant: 0 | 1 | 3;
  skin: number;
  hair: number;
  cloth: number;
  asker: boolean;
}

const rng = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Where everyone sits: rows of `perRow` from `firstZ` to `lastZ`, a row shifted a little against the one before it. The asker is one of them. */
export function reporterSeats(): Reporter[] {
  const R = PRESS_SET.reporters;
  const next = rng(2028);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)] as T;
  const out: Reporter[] = [];
  for (let r = 0; r < R.rows; r++) {
    const z = R.firstZ + ((R.lastZ - R.firstZ) * r) / (R.rows - 1);
    for (let c = 0; c < R.perRow; c++) {
      // The asker is second row, column 4, on PRESS_SET.asker; the other rows are shifted a little against it.
      const x = PRESS_SET.asker.x + (c - 4) * 1.6 + (ROW_SHIFT[r] ?? 0);
      // The front row is the camera's nearest: its outer four seats stay empty, so no big figure is cut by the frame's edge or seen at a bent angle.
      if (r === 0 && Math.abs(c - 3.5) > 2) continue;
      const asker = r === 1 && c === 4;
      const n = next();
      out.push({
        x,
        z,
        // The asker is always the calm seated figure (variant 0: both hands down), so it has exactly the arm we raise and one at rest.
        // Variants 0 and 1 keep their hands on their laps; 3 reaches out to the side and touched its neighbour, so it is not used here.
        variant: asker || n < 0.6 ? 0 : 1,
        skin: pick(SKIN_TONES),
        hair: pick(HAIR_TONES),
        // Dark: a quarter of the court's brightness range is kept.
        cloth: pick(CLOTH_TONES.slice(0, 10)),
        asker,
      });
    }
  }
  // The one who asks stands clear: nobody sits within arm's reach of them.
  const asker = out.find((s) => s.asker);
  return asker ? out.filter((s) => s.asker || Math.hypot(s.x - asker.x, s.z - asker.z) > 1.75) : out;
}

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh);
  });
  return list;
};

export interface PressPeople {
  group: THREE.Group;
  /** The asker's raised hand, 0 down .. 1 up. */
  setHand(level: number): void;
  /** Where each holds a device (room coordinates): the flash comes from here. */
  cameras: { x: number; y: number; z: number }[];
  /** Screens and lenses that glow with the room's fill. */
  setFill(level: number): void;
  dispose(): void;
}

const DARK = 1.15;
/** Where the press cameras stand: yaw 0 looks towards +z (the stage). The first four are near the front and the sides. */
const TRIPODS = [
  { x: -3.7, z: -9.2, yaw: 0.12 },
  { x: -1.3, z: -9.4, yaw: 0.04 },
  { x: 1.3, z: -9.4, yaw: -0.04 },
  { x: 3.7, z: -9.2, yaw: -0.12 },
  { x: -5.9, z: -4.6, yaw: 0.65 },
  { x: 5.9, z: -4.6, yaw: -0.65 },
] as const;
const ROW_SHIFT = [0.2, 0, -0.25, 0.15];

/** Builds the figures from the two loaded court models. */
export function buildPressPeople(peopleModel: THREE.Object3D, chairModel: THREE.Object3D, seats: Reporter[]): PressPeople {
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const tmp = new THREE.Object3D();
  const color = new THREE.Color();
  const place = (mesh: THREE.InstancedMesh, i: number, s: Reporter): void => {
    tmp.position.set(s.x, 0, s.z);
    tmp.rotation.set(0, Math.PI, 0); // the models face -z; the reporters face the stage
    tmp.scale.set(1, 1, 1);
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
  };
  // Chairs: the model's own parts and materials, instanced.
  for (const part of meshesOf(chairModel)) {
    const mesh = new THREE.InstancedMesh(bake(part, chairModel), part.material as THREE.Material, seats.length);
    mesh.frustumCulled = false;
    seats.forEach((s, i) => place(mesh, i, s));
    group.add(mesh);
  }
  // People: one mesh per variant, three tints each.
  const parts = meshesOf(peopleModel);
  const head: Record<number, { top: number; front: number }> = {};
  for (let v = 0; v < 4; v++) {
    const kinds = ['skin', 'hair', 'clothes'] as const;
    const geoms = kinds.flatMap((kind, k) => {
      const part = parts.find((p) => p.name === `p${v}_${kind}`);
      if (!part) return [];
      const g = bake(part, peopleModel);
      g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(k), 1));
      if (kind === 'skin') {
        g.computeBoundingBox();
        const top = (g.boundingBox as THREE.Box3).max.y;
        let front = Infinity;
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) if (pos.getY(i) > top - 0.22) front = Math.min(front, pos.getZ(i));
        head[v] = { top, front };
      }
      return [g];
    });
    const who = seats.filter((s) => s.variant === v && !s.asker);
    if (!geoms.length || !who.length) continue;
    const skin = new Float32Array(who.length * 3);
    const hair = new Float32Array(who.length * 3);
    const cloth = new Float32Array(who.length * 3);
    const geometry = mergeGeometries(geoms) as THREE.BufferGeometry;
    const tint = (a: Float32Array): never => instancedBufferAttribute(new THREE.InstancedBufferAttribute(a, 3)) as never;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide });
    const c = attribute('color', 'vec4');
    const part = attribute('part', 'float');
    const base = mix(tint(skin), tint(hair), step(0.5, part));
    const colour = mix(base, tint(cloth), step(1.5, part));
    m.colorNode = vec4(vec3(c.x, c.y, c.z).mul(colour).mul(DARK), 1) as never;
    const mesh = new THREE.InstancedMesh(geometry, m, who.length);
    mesh.frustumCulled = false;
    who.forEach((s, j) => {
      place(mesh, j, s);
      color.setHex(s.skin).toArray(skin, j * 3);
      color.setHex(s.hair).toArray(hair, j * 3);
      color.setHex(s.cloth).toArray(cloth, j * 3);
    });
    group.add(mesh);
  }

  // TV cameras on tripods, in a row at the back and one at each side: a body with a long lens and hood, a viewfinder, a red tally light, a handle,
  // three legs and a pan bar. Lighter greys than the room, so they read as cameras in the dark. Nobody holds anything up, so nothing floats.
  const cameras: { x: number; y: number; z: number }[] = [];
  const bodies: THREE.BufferGeometry[] = [];
  const glints: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
    const n = g.getAttribute('position').count;
    const c = new THREE.Color(hex);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    g.deleteAttribute('uv');
    return g;
  };
  const Y = 1.45; // the camera's middle above the floor
  for (const t of TRIPODS) {
    const at = new THREE.Matrix4().makeRotationY(t.yaw).setPosition(t.x, 0, t.z);
    const put = (g: THREE.BufferGeometry, hex: number, into: THREE.BufferGeometry[] = bodies): void => {
      g.applyMatrix4(at);
      into.push(paint(g, hex));
    };
    const GREY = 0x555b68;
    const DARKER = 0x2c3039;
    put(new THREE.BoxGeometry(0.2, 0.22, 0.5).translate(0, Y, -0.02), GREY); // body
    put(new THREE.BoxGeometry(0.16, 0.1, 0.2).translate(0, Y + 0.16, -0.05), DARKER); // top handle block
    put(new THREE.BoxGeometry(0.07, 0.09, 0.22).translate(-0.14, Y + 0.02, -0.12), DARKER); // viewfinder
    put(new THREE.CylinderGeometry(0.085, 0.095, 0.3, 14).rotateX(Math.PI / 2).translate(0, Y + 0.01, 0.38), 0x20232a); // lens barrel
    put(new THREE.CylinderGeometry(0.13, 0.095, 0.1, 14, 1, true).rotateX(Math.PI / 2).translate(0, Y + 0.01, 0.58), 0x1a1c21); // hood
    put(new THREE.CircleGeometry(0.08, 14).rotateY(Math.PI).translate(0, Y + 0.01, 0.538), 0x9ccaff, glints); // glass
    put(new THREE.SphereGeometry(0.018, 8, 6).translate(0.07, Y + 0.12, 0.2), 0xff3b30, glints); // tally light
    put(new THREE.CylinderGeometry(0.035, 0.04, 0.12, 10).translate(0, Y - 0.17, 0), DARKER); // head
    put(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 6).rotateX(Math.PI / 2.3).translate(0.04, Y - 0.2, -0.3), DARKER); // pan bar
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      const leg = new THREE.CylinderGeometry(0.014, 0.02, 1.45, 6);
      leg.translate(0, -0.725, 0).rotateX(0.22).rotateY(a).translate(0, Y - 0.22, 0);
      put(leg, DARKER);
    }
  }
  const fill = uniform(0);
  const props = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.25 });
  props.colorNode = attribute('color', 'vec3') as never;
  group.add(new THREE.Mesh(mergeGeometries(bodies), props));
  const lens = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
  lens.colorNode = attribute('color', 'vec3').mul(1.3).mul(fill) as never;
  group.add(new THREE.Mesh(mergeGeometries(glints), lens));
  disposables.push(props, lens);
  // The flashes come from four reporters, spread over the rows, in front of their faces.
  const crowd = seats.filter((s) => !s.asker);
  for (let k = 0; k < 4; k++) {
    const who = crowd[Math.floor(((k + 0.5) * crowd.length) / 4)];
    if (who) cameras.push({ x: who.x, y: 1.3, z: who.z + 0.3 });
  }

  // The asker: the court's own figure, minus its right arm (cut at the shoulder), and an arm of ours from that shoulder:
  // upper arm, bent elbow, forearm and hand. Hanging at rest; the hand goes up with room:move:1.
  const asker = seats.find((s) => s.asker);
  const mount = new THREE.Group();
  const shoulder = new THREE.Group();
  const elbow = new THREE.Group();
  if (asker) {
    const rows = ['skin', 'hair', 'clothes'] as const;
    const geoms = rows.flatMap((kind, k) => {
      const part = parts.find((q) => q.name === `p${asker.variant}_${kind}`);
      if (!part) return [];
      const g = withoutArm(bake(part, peopleModel));
      g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(k), 1));
      return [g];
    });
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide });
    const c = attribute('color', 'vec4');
    const part = attribute('part', 'float');
    const [skin, hair, cloth] = [asker.skin, asker.hair, asker.cloth].map((hex) => new THREE.Color(hex)) as [THREE.Color, THREE.Color, THREE.Color];
    const base = mix(vec3(skin.r, skin.g, skin.b), vec3(hair.r, hair.g, hair.b), step(0.5, part));
    const colour = mix(base, vec3(cloth.r, cloth.g, cloth.b), step(1.5, part));
    m.colorNode = vec4(vec3(c.x, c.y, c.z).mul(colour).mul(DARK), 1) as never;
    mount.add(new THREE.Mesh(mergeGeometries(geoms) as THREE.BufferGeometry, m));
    disposables.push(m);
    const sleeve = new THREE.MeshStandardNodeMaterial({ color: cloth.clone().multiplyScalar(DARK * 0.9), roughness: 0.85 });
    const bare = new THREE.MeshStandardNodeMaterial({ color: skin.clone().multiplyScalar(DARK * 0.95), roughness: 0.7 });
    disposables.push(sleeve, bare);
    const [UPPER, FORE] = [0.3, 0.27];
    // Faceted like the court's own figures (six sides, flat shading), the parts overlapping so no joint shows a gap: the sleeve
    // reaches over the elbow, the forearm is slightly longer than the elbow to the wrist, and the hand is a flat block-like mitt.
    for (const m of [sleeve, bare]) m.flatShading = true;
    shoulder.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.068, 0), sleeve));
    shoulder.add(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, UPPER + 0.02, 6).translate(0, -UPPER / 2, 0), sleeve));
    elbow.position.y = -UPPER;
    elbow.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 0), sleeve));
    elbow.add(new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.036, FORE + 0.02, 6).translate(0, -FORE / 2 + 0.01, 0), bare));
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.035).translate(0, -FORE - 0.04, 0), bare);
    elbow.add(hand);
    shoulder.add(elbow);
    shoulder.position.set(0.25, 0.99, -0.02); // person space: x is their right, the figure faces -z
    mount.add(shoulder);
    mount.position.set(asker.x, 0, asker.z);
    mount.rotation.y = Math.PI; // faces the stage
    group.add(mount);
  }
  const ease = (k: number): number => k * k * (3 - 2 * k);
  const raise = (level: number): void => {
    const k = ease(Math.min(1, Math.max(0, level)));
    // The arm swings out from the side and up; the elbow folds the forearm to point straight up, a little forward.
    shoulder.rotation.set(-0.25 * k, 0, (115 * Math.PI * k) / 180);
    elbow.rotation.set(0, 0, (65 * Math.PI * k) / 180);
  };
  raise(0);
  return {
    group,
    cameras,
    setHand: raise,
    setFill(level) {
      fill.value = level;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/** The figure without its right arm: every triangle outside the torso (x beyond 0.17) and below the shoulder line (y under 0.99) goes. */
function withoutArm(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const index = g.index;
  const n = index ? index.count : pos.count;
  const keep: number[] = [];
  for (let i = 0; i < n; i += 3) {
    const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    const [cx, cy] = [0, 1].map((axis) => ids.reduce((sum, v) => sum + (axis === 0 ? pos.getX(v) : pos.getY(v)), 0) / 3) as [number, number];
    if (cx > 0.17 && cy < 0.99) continue;
    keep.push(...ids);
  }
  g.setIndex(keep);
  return g;
}
