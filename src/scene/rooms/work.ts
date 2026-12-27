// Locker room (M5-A rough): a hallway, a door, and a round room whose lockers stand on a ring around the visitor.
// Plain shapes at real scale, neutral jerseys, blank logo spots. See docs/specs/m5-a-locker-film.md.
//   key   = a spot on bay -1 (the plate exhibit's locker)        fill  = a wide spot from the opening, and a faint hemisphere
//   rise  = the line of light under the door, the spill, and the warm wash on the hallway
//   spot1 = the phone's glow on the hallway                       spot2 = the other exhibit lockers light up
//   spot3 = the plate exhibit's jersey lights up                  drape = not used here
//   move1 = the phone: up, two jolts, away  move2 = the door  move3 = the plate slides into bay -1
// The hallway is self-lit (it ignores fill, key and spot 2 and 3: light does not pass a shut door). With every walk light
// at 0 the room renders fully black. Props are moved out of view, never hidden (pre-warming skips hidden meshes).
import * as THREE from 'three/webgpu';
import { exp, float, length, min, mix, positionWorld, smoothstep, uniform, uv, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Exhibit, PickTarget, RoomMove, WalkLight } from '../../types';
import { bayPoint, LOCKER_DOOR, LOCKER_RING, lockerBays } from '../lockerLayout';
import { clampLevel } from '../reveal';
import { setPick, type BuildContext, type BuiltSet } from './common';
import { LOCKER_LOOK as L } from './workLook';

/** Where the visitor can turn in this room: loaded with the room, used by SceneApi.roomStops. */
export { lockerStops as workStops } from '../lockerView';

type Level = ReturnType<typeof uniform<'float'>>;

const R = LOCKER_RING;
const W = R.bayWidth;
const DOOR = LOCKER_DOOR;
const hex = (h: number): THREE.Color => new THREE.Color(h);
const rgb = (c: readonly [number, number, number]) => vec3(c[0], c[1], c[2]);

/** The jersey's colour: the company's when the look says so and the exhibit has one, otherwise neutral. */
export function jerseyColour(e: Exhibit, company: boolean = L.companyColours): number {
  if (company && e.jersey && /^#[0-9a-fA-F]{6}$/.test(e.jersey)) return parseInt(e.jersey.slice(1), 16);
  return L.colours.neutralJersey;
}

/** A box baked into vertex colours so a whole locker row can be one draw. `m` places it in the room. */
function cbox(w: number, h: number, d: number, x: number, y: number, z: number, colour: number, m?: THREE.Matrix4): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  if (m) g.applyMatrix4(m);
  const c = hex(colour);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function tint(g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const c = hex(colour);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  return g.index ? g.toNonIndexed() : g;
}
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const p of parts) {
    p.deleteAttribute('uv');
    if (!p.attributes.normal) p.computeVertexNormals();
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

/** The open locker's frame: back, sides, top, base, a rod and a violet cap, front face at z = 0 and back at -depth. */
function openShell(): THREE.BufferGeometry {
  const H = R.height;
  const D = R.depth;
  const t = 0.04;
  return merge([
    cbox(W - 0.04, H, 0.03, 0, H / 2, -D + 0.015, L.colours.interior),
    cbox(t, H, D, -(W - 0.04) / 2 + t / 2, H / 2, -D / 2, L.colours.wood),
    cbox(t, H, D, (W - 0.04) / 2 - t / 2, H / 2, -D / 2, L.colours.wood),
    cbox(W - 0.04, 0.06, D, 0, H - 0.03, -D / 2, L.colours.wood),
    cbox(W - 0.04, 0.1, D, 0, 0.05, -D / 2, L.colours.woodDark),
    cbox(W - 0.04, 0.05, 0.05, 0, H - 0.03, -0.02, L.colours.accent),
    tint(plain(new THREE.CylinderGeometry(0.012, 0.012, W - 0.12, 8).rotateZ(Math.PI / 2).translate(0, 1.76, -0.3)), 0x9a9aa4),
  ]);
}

/** A closed locker: a door with a handle and vent slits. */
function closedLocker(m: THREE.Matrix4, colour: number): THREE.BufferGeometry[] {
  const H = R.height;
  const D = R.depth;
  return [
    cbox(W - 0.03, H, D, 0, H / 2, -D / 2, colour, m),
    cbox(0.03, 0.2, 0.03, 0.34, 1.1, 0.012, 0x15110e, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 1.92, 0.005, 0x15110e, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 1.86, 0.005, 0x15110e, m),
    cbox(W - 0.3, 0.02, 0.02, 0, 1.8, 0.005, 0x15110e, m),
  ];
}

const JERSEY_SHAPE = (): THREE.Shape => {
  const s = new THREE.Shape();
  const pts: Array<[number, number]> = [[-0.17, 0], [-0.07, 0], [0, -0.1], [0.07, 0], [0.17, 0], [0.19, -0.12], [0.26, -0.25], [0.26, -0.75], [-0.26, -0.75], [-0.26, -0.25], [-0.19, -0.12]];
  s.moveTo(...(pts[0] as [number, number]));
  for (const p of pts.slice(1)) s.lineTo(...p);
  s.closePath();
  return s;
};

/** Two swapping arrows, as flat shapes (a trade icon: no lettering). */
function arrowsGeometry(): THREE.BufferGeometry {
  const arrow = (dir: 1 | -1, y: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    const L1 = 0.02;
    const head = 0.014;
    s.moveTo(-L1 * dir, y - 0.004);
    s.lineTo(L1 * dir - head * dir * 0.2, y - 0.004);
    s.lineTo(L1 * dir - head * dir * 0.2, y - 0.012);
    s.lineTo((L1 + head) * dir, y);
    s.lineTo(L1 * dir - head * dir * 0.2, y + 0.012);
    s.lineTo(L1 * dir - head * dir * 0.2, y + 0.004);
    s.lineTo(-L1 * dir, y + 0.004);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  };
  return merge([arrow(1, 0.014), arrow(-1, -0.014)]);
}

export function buildWork({ exhibits }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const own = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);
  const mat = <T extends THREE.Material>(m: T): T => (mats.push(m), m);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = group): THREE.Mesh => {
    const o = new THREE.Mesh(own(g), m);
    parent.add(o);
    return o;
  };

  // Levels. Shader terms read these uniforms, so a level change never recompiles anything.
  const rise: Level = uniform(0);
  const phoneGlow: Level = uniform(0);
  const spot2: Level = uniform(0);
  const spot3: Level = uniform(0);
  const door: Level = uniform(1);
  const phoneAt = uniform(new THREE.Vector3(0, -50, 0));
  const state = { spot1: 0, m1: 1, m2: 1, m3: 1 };
  group.userData.levels = { rise, phoneGlow, spot2, spot3, door };

  const bays = lockerBays(exhibits);
  const exhibitBay = new Map(bays.map((b) => [b.bay, b]));
  const wood = mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8 }));

  // ---- Room: floor, ceiling, the band above the lockers, a rug ---------------------------------------------------------
  const floor = mesh(new THREE.CircleGeometry(R.radius + R.depth + 0.1, 56).rotateX(-Math.PI / 2), mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.floor, roughness: 0.6 })));
  floor.receiveShadow = true;
  mesh(new THREE.CircleGeometry(R.radius + R.depth + 0.1, 56).rotateX(Math.PI / 2).translate(0, R.ceiling, 0), mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.ceiling, roughness: 0.9 })));
  const band = mesh(
    new THREE.CylinderGeometry(R.radius + 0.02, R.radius + 0.02, R.ceiling - R.height, 56, 1, true).translate(0, (R.ceiling + R.height) / 2, 0),
    mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.band, roughness: 0.85, side: THREE.BackSide })),
  );
  band.receiveShadow = true;
  mesh(new THREE.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2).translate(0, 0.006, 0), mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.rug, roughness: 1 })));

  // ---- Plain lockers (one draw) and the divider at bay 0 ---------------------------------------------------------------
  const plainParts: THREE.BufferGeometry[] = [];
  const m4 = new THREE.Matrix4();
  for (let bay = -(R.bays / 2 - 1); bay <= R.bays / 2; bay++) {
    const wrapped = ((bay % R.bays) + R.bays) % R.bays; // 0..27 around the ring
    if (R.doorBays.includes(wrapped) || exhibitBay.has(bay)) continue;
    const p = bayPoint(bay);
    m4.makeRotationY(p.rotY).setPosition(p.x, 0, p.z);
    plainParts.push(...closedLocker(m4.clone(), bay === 0 ? L.colours.accent : L.colours.wood));
  }
  const plainLockers = mesh(merge(plainParts), wood);
  plainLockers.castShadow = true;
  plainLockers.receiveShadow = true;

  // ---- Exhibit lockers --------------------------------------------------------------------------------------------------
  const shellGeo = own(openShell());
  const jerseyGeo = own(new THREE.ShapeGeometry(JERSEY_SHAPE()));
  const logoGeo = own(new THREE.CircleGeometry(0.17, 24));
  const plateGeo = own(new THREE.BoxGeometry(0.9, 0.26, 0.03));
  const shellKey = mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75 }));
  const shellOther = mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75 }));
  shellOther.emissiveNode = rgb(L.spot.shell).mul(vertexColor().rgb).mul(spot2.mul(L.spot.shellStrength)) as never;
  const logoMat = mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.logoSpot, roughness: 0.6 }));
  const plateMat = mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.plate, roughness: 0.4, metalness: 0.5 }));
  const exById = new Map(exhibits.map((e) => [e.id, e]));
  let slidingPlate: THREE.Mesh | null = null;
  const plateParts: THREE.BufferGeometry[] = [];

  for (const b of bays) {
    const e = exById.get(b.id)!;
    const locker = new THREE.Group();
    locker.position.set(b.x, 0, b.z);
    locker.rotation.y = b.rotY;
    group.add(locker);
    const target: PickTarget = { kind: 'exhibit', id: b.id };
    const shell = mesh(shellGeo, b.plate ? shellKey : shellOther, locker);
    shell.castShadow = true;
    shell.receiveShadow = true;
    // The rect labels follow is the open face, not the box behind it.
    shell.userData.screenBox = [-(W - 0.04) / 2, 0, 0, (W - 0.04) / 2, R.height, 0];
    setPick(shell, target);
    pickables.push(shell);

    const jerseyMat = mat(new THREE.MeshStandardNodeMaterial({ color: jerseyColour(e), roughness: 0.85, side: THREE.DoubleSide }));
    const jc = hex(jerseyColour(e));
    const level = b.plate ? spot3 : spot2;
    jerseyMat.emissiveNode = vec3(jc.r, jc.g, jc.b).mul(level.mul(L.spot.jersey)) as never;
    const jersey = mesh(jerseyGeo, jerseyMat, locker);
    jersey.position.set(0, 1.72, -0.3);
    setPick(jersey, target);
    pickables.push(jersey);

    // A blank spot where the company's logo goes.
    const logo = mesh(logoGeo, logoMat, locker);
    logo.position.set(0, 1.96, -R.depth + 0.035);

    // The plate: the plate exhibit's own slides in, the others are fixed (one merged draw).
    if (b.plate) {
      slidingPlate = mesh(plateGeo, plateMat, locker);
      slidingPlate.position.set(0, 0.5, -R.depth + 0.05);
    } else {
      const g = plateGeo.clone().translate(0, 0.5, -R.depth + 0.05);
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(b.x, 0, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.rotY, 0)), new THREE.Vector3(1, 1, 1)));
      plateParts.push(g);
    }
  }
  if (plateParts.length) mesh(merge(plateParts.map((g) => (g.deleteAttribute('uv'), g))), plateMat);

  // ---- Door wall (room side), hallway, door leaf ------------------------------------------------------------------------
  const holeOf = (): THREE.Path => {
    const h = new THREE.Path();
    const hw = DOOR.opening.width / 2;
    h.moveTo(-hw, 0);
    h.lineTo(-hw, DOOR.opening.height);
    h.lineTo(hw, DOOR.opening.height);
    h.lineTo(hw, 0);
    h.closePath();
    return h;
  };
  const wallHalf = R.radius * Math.sin(((R.doorBays[0]! - 0.5) * Math.PI * 2) / R.bays) + 0.02;
  const roomWall = new THREE.Shape();
  roomWall.moveTo(-wallHalf, 0);
  roomWall.lineTo(wallHalf, 0);
  roomWall.lineTo(wallHalf, R.ceiling);
  roomWall.lineTo(-wallHalf, R.ceiling);
  roomWall.closePath();
  roomWall.holes.push(holeOf());
  const roomWallMesh = mesh(new THREE.ShapeGeometry(roomWall).rotateY(Math.PI).translate(0, 0, DOOR.wallZ), mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.wood, roughness: 0.85 })));
  roomWallMesh.receiveShadow = true;

  const hallW = DOOR.hall.width / 2;
  const hallH = DOOR.hall.height;
  const hallLen = DOOR.hall.farZ - DOOR.wallZ;
  const hallWall = new THREE.Shape();
  hallWall.moveTo(-hallW, 0);
  hallWall.lineTo(hallW, 0);
  hallWall.lineTo(hallW, hallH);
  hallWall.lineTo(-hallW, hallH);
  hallWall.closePath();
  hallWall.holes.push(holeOf());
  const hc = L.colours.hall;
  const quad = (w: number, h: number, colour: number): THREE.BufferGeometry => tint(plain(new THREE.PlaneGeometry(w, h)), colour);
  const hall = merge([
    tint(plain(new THREE.ShapeGeometry(hallWall).translate(0, 0, DOOR.wallZ + 0.004)), hc.wall), // the door wall, hallway side
    quad(hallW * 2, hallLen, hc.floor).rotateX(-Math.PI / 2).translate(0, 0, DOOR.wallZ + hallLen / 2),
    quad(hallW * 2, hallLen, hc.ceiling).rotateX(Math.PI / 2).translate(0, hallH, DOOR.wallZ + hallLen / 2),
    quad(hallLen, hallH, hc.wall).rotateY(Math.PI / 2).translate(-hallW, hallH / 2, DOOR.wallZ + hallLen / 2),
    quad(hallLen, hallH, hc.wall).rotateY(-Math.PI / 2).translate(hallW, hallH / 2, DOOR.wallZ + hallLen / 2),
  ]);
  // Self-lit by the phone's glow and the warm light under the door; blind to fill, key and the spots.
  const hallMaterial = (side: THREE.Side): THREE.MeshBasicNodeMaterial => {
    const m = mat(new THREE.MeshBasicNodeMaterial({ side }));
    const d = length(positionWorld.sub(phoneAt));
    const phone = phoneGlow.mul(float(1).div(d.div(L.phone.radius).pow(2).add(1))).mul(L.phone.strength);
    const spill = rise.mul(exp(positionWorld.z.sub(DOOR.wallZ).negate().div(L.rise.reach)).mul(L.rise.hall));
    m.colorNode = vertexColor().rgb.mul(rgb(L.phone.colour).mul(phone).add(rgb(L.rise.color).mul(spill))) as never;
    return m;
  };
  mesh(hall, hallMaterial(THREE.FrontSide));

  const leafPivot = new THREE.Group();
  leafPivot.position.set(DOOR.hingeX, 0, DOOR.wallZ + 0.03);
  group.add(leafPivot);
  const leafGeo = tint(plain(new THREE.BoxGeometry(DOOR.opening.width - 0.01, DOOR.opening.height - 0.01, 0.05).translate(DOOR.opening.width / 2, DOOR.opening.height / 2, 0)), hc.door);
  mesh(leafGeo, hallMaterial(THREE.DoubleSide), leafPivot);

  // ---- The light under the door and the spill through it ---------------------------------------------------------------------
  const addMat = (colour: unknown, alpha: unknown): THREE.MeshBasicNodeMaterial => {
    const m = mat(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.colorNode = colour as never;
    m.opacityNode = alpha as never;
    return m;
  };
  const warm = rgb(L.rise.color);
  const line = mesh(
    new THREE.PlaneGeometry(DOOR.opening.width - 0.04, 0.34).rotateX(-Math.PI / 2).translate(0, 0.012, DOOR.wallZ + 0.19),
    addMat(warm.mul(1.6), uv().y.pow(2.2).mul(min(rise.mul(L.rise.line), 1))),
  );
  line.frustumCulled = false;
  const opened = smoothstep(0.05, 0.5, door);
  const fan = mesh(
    new THREE.PlaneGeometry(4.2, 5.8).rotateX(-Math.PI / 2).translate(0, 0.014, DOOR.wallZ - 2.9),
    addMat(mix(warm, vec3(1, 0.85, 0.6), 0.4), float(1).sub(uv().y).pow(1.5).mul(float(1).sub(uv().x.sub(0.5).abs().mul(2)).pow(1.3)).mul(rise).mul(opened).mul(L.rise.fan)),
  );
  fan.frustumCulled = false;

  // ---- The phone: a plain slab with a swap-arrows icon, held at arm's length, following the real camera -----------------------
  const phone = new THREE.Group();
  group.add(phone);
  const body = mesh(new THREE.BoxGeometry(0.075, 0.155, 0.009), mat(new THREE.MeshStandardNodeMaterial({ color: L.colours.phoneBody, roughness: 0.3 })), phone);
  body.frustumCulled = false;
  const screenMat = mat(new THREE.MeshBasicNodeMaterial());
  screenMat.colorNode = rgb(L.phone.screen).mul(phoneGlow.mul(0.9).add(0.0)) as never;
  const screen = mesh(new THREE.PlaneGeometry(0.066, 0.142).translate(0, 0, 0.0051), screenMat, phone);
  screen.frustumCulled = false;
  const arrowMat = mat(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }));
  arrowMat.colorNode = vec3(1, 1, 1).mul(phoneGlow) as never;
  const arrows = mesh(arrowsGeometry().scale(0.85, 0.85, 1).translate(0, 0, 0.0055), arrowMat, phone);
  arrows.frustumCulled = false;

  // ---- Lights: always in the scene, only intensity moves ----------------------------------------------------------------------
  const key = new THREE.SpotLight(L.key.color, 0, 0, L.key.angle, L.key.penumbra, 2);
  key.position.set(...L.key.at);
  key.target.position.set(...L.key.to);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 14;
  const fill = new THREE.SpotLight(L.fill.color, 0, 0, L.fill.angle, L.fill.penumbra, 2);
  fill.position.set(...L.fill.at);
  fill.target.position.set(...L.fill.to);
  const hemi = new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, 0);
  group.add(key, key.target, fill, fill.target, hemi);

  const setWalkLevel = (light: WalkLight, raw: number): void => {
    const level = clampLevel(raw);
    switch (light) {
      case 'room:key':
        key.intensity = L.key.intensity * level;
        break;
      case 'room:fill':
        fill.intensity = L.fill.intensity * level;
        hemi.intensity = L.hemi.intensity * level;
        break;
      case 'room:rise':
        rise.value = level;
        break;
      case 'room:spot:1':
        state.spot1 = level;
        phoneGlow.value = level * phoneShown(state.m1);
        break;
      case 'room:spot:2':
        spot2.value = level;
        break;
      case 'room:spot:3':
        spot3.value = level;
        break;
      default:
        break; // 'drape' is not used here; 'tunnel' and the reveal lights belong to the court
    }
  };

  const setMoveLevel = (move: RoomMove, raw: number): void => {
    const level = clampLevel(raw);
    if (move === 'room:move:1') {
      state.m1 = level;
      phoneGlow.value = state.spot1 * phoneShown(level);
    } else if (move === 'room:move:2') {
      state.m2 = level;
      door.value = level;
      leafPivot.rotation.y = level * L.doorOpen;
    } else {
      state.m3 = level;
      // The plate rises out of the locker's base: under the floor it is out of view, never hidden.
      if (slidingPlate) slidingPlate.position.y = 0.5 - (1 - level) * 0.9;
    }
  };

  // ---- The phone follows the camera ---------------------------------------------------------------------------------------------
  const tmp = new THREE.Vector3();
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0, 0));
  const update = (_now: number, camera: THREE.Camera): void => {
    const p = phonePlace(state.m1);
    tmp.set(p.x, p.y, p.z).applyQuaternion(camera.quaternion).add(camera.position);
    phoneAt.value.copy(tmp);
    phone.position.copy(tmp).sub(group.position);
    phone.quaternion.copy(camera.quaternion).multiply(tilt);
    phone.updateMatrixWorld(true);
  };

  return {
    group,
    pickables,
    shadowLights: [key],
    setWalkLevel,
    setMoveLevel,
    update,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/** The phone in camera space for room:move:1: 0 below the view, 0.5 held up and read (two jolts on the way), 1 away again. */
export function phonePlace(m1: number): { x: number; y: number; z: number } {
  const s = smoothstep01(m1 / 0.5);
  const away = smoothstep01((m1 - 0.5) / 0.5);
  const bump = (c: number, w: number): number => Math.max(0, 1 - Math.abs(m1 - c) / w);
  const jolt = (bump(0.22, 0.05) + bump(0.36, 0.05)) * Math.sin(m1 * 900);
  const y = -0.62 + s * 0.5 - away * 0.58 + jolt * 0.012;
  return { x: 0.06 + jolt * 0.006, y, z: -0.5 };
}
/** How much of the phone's glow is on: none while it is below the view or away, so a finished room is not lit by it. */
export function phoneShown(m1: number): number {
  return smoothstep01(m1 / 0.12) * (1 - smoothstep01((m1 - 0.75) / 0.2));
}
function smoothstep01(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}
