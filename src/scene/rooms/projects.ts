// Walk of Fame, greybox (M4-0): a grand hall at the real sizes with grey blocks, a red carpet and three
// frames that pick their category. Every walk light visibly does something so the timing can be judged:
// key = the key spot, fill = a sky and floor wash, rise = gold climbing the columns, drape = the banners
// lowering, spot 1/2/3 = the only light on a frame, the end wall around it and a pool on the floor below it (frames are revealed, not lit by key or fill). The dressed look is M4-2.
// At every level 0 the room renders fully black: lights are scaled to 0, nothing here is self-lit at 0,
// the fog is black and there is no haze.
import * as THREE from 'three/webgpu';
import { float, length, positionLocal, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl';
import type { WalkLight } from '../../types';
import { frameSlots, FRAME_Z, HALL_BANNER, HALL_CARPET_WIDTH, HALL_COLUMN_X, HALL_COLUMN_Z, HALL_SIZE, type FrameSpot } from '../layout';
import { clampLevel } from '../reveal';
import { box, setPick, shell, std, type BuildContext, type BuiltSet } from './common';

const KEY_INTENSITY = 900;
const FILL_INTENSITY = 1.5;
const COLUMN_HEIGHT = HALL_SIZE.height;
const SLEEVE_HEIGHT = COLUMN_HEIGHT - 0.6;
const BANNER_DROP = HALL_BANNER.top - HALL_BANNER.bottom;
/** A zero scale is a degenerate matrix; level 0 uses this instead, with the material dark. */
const TINY = 1e-3;

export function buildProjects({ palette }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  const { width, depth, height } = HALL_SIZE;
  group.add(shell({ width, depth, height, floor: 0x4b4e53, wall: 0x75787d }));

  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(HALL_CARPET_WIDTH, depth), std(palette.field, 0.9));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = 0.01;
  carpet.receiveShadow = true;
  group.add(carpet);

  // Columns: 5 pairs, one instanced draw. Rise: a gold sleeve per column that grows up from the floor.
  const columnSlots = HALL_COLUMN_Z.flatMap((z) => [-HALL_COLUMN_X, HALL_COLUMN_X].map((x) => ({ x, z })));
  const columns = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.5, COLUMN_HEIGHT, 20), std(0x9a9da3, 0.7), columnSlots.length);
  const sleeveMat = new THREE.MeshStandardNodeMaterial({ color: palette.accent, roughness: 0.4, metalness: 0.6, emissive: palette.accent, emissiveIntensity: 0 });
  const sleeves = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.53, 0.58, SLEEVE_HEIGHT, 20).translate(0, SLEEVE_HEIGHT / 2, 0), sleeveMat, columnSlots.length);
  const m = new THREE.Matrix4();
  columnSlots.forEach((c, i) => columns.setMatrixAt(i, m.makeTranslation(c.x, COLUMN_HEIGHT / 2, c.z)));
  const placeSleeves = (level: number): void => {
    columnSlots.forEach((c, i) => sleeves.setMatrixAt(i, m.compose(new THREE.Vector3(c.x, 0, c.z), new THREE.Quaternion(), new THREE.Vector3(1, Math.max(level, TINY), 1))));
    sleeves.instanceMatrix.needsUpdate = true;
  };
  placeSleeves(0);
  columns.castShadow = columns.receiveShadow = true;
  sleeves.castShadow = true;
  // The instance matrices change at run time: a bounding sphere cached at level 0 would cull the grown sleeves.
  columns.frustumCulled = sleeves.frustumCulled = false;
  group.add(columns, sleeves);

  // Banners: 3 pairs of flat planes hanging from y 9.5; drape lowers each one to y 5.5.
  const bannerSlots = HALL_BANNER.z.flatMap((z) => [-HALL_BANNER.x, HALL_BANNER.x].map((x) => ({ x, z })));
  const bannerMat = new THREE.MeshStandardNodeMaterial({ color: 0x8e2430, roughness: 0.85, side: THREE.DoubleSide, emissive: 0x8e2430, emissiveIntensity: 0 });
  const banners = new THREE.InstancedMesh(new THREE.PlaneGeometry(HALL_BANNER.width, 1).translate(0, -0.5, 0), bannerMat, bannerSlots.length);
  const placeBanners = (level: number): void => {
    bannerSlots.forEach((b, i) =>
      banners.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, HALL_BANNER.top, b.z), new THREE.Quaternion(), new THREE.Vector3(1, Math.max(level * BANNER_DROP, TINY), 1))),
    );
    banners.instanceMatrix.needsUpdate = true;
  };
  placeBanners(0);
  banners.castShadow = true;
  banners.frustumCulled = false;
  group.add(banners);

  // Frames are revealed, not found lit: the frames and the end wall around them ignore the key and the fill and
  // show only what their own spot level gives them (self-lit materials), so the hall opens first and the frames
  // come last. Each spot has one level uniform shared by its frame, its wall glow and its floor pool.
  const spotLevel = new Map<FrameSpot, ReturnType<typeof uniform<'float'>>>();
  const slots = frameSlots();
  for (const slot of slots) spotLevel.set(slot.spot, uniform(0));
  const wallMat = new THREE.MeshBasicNodeMaterial();
  const wallBase = new THREE.Color(0x75787d);
  let glow: ReturnType<typeof float> = float(0) as never;
  for (const slot of slots) {
    const d = length(vec2(positionLocal.x.sub(slot.x), positionLocal.y.add(height / 2).sub(slot.y).mul(0.7)));
    glow = glow.add(float(1).sub(smoothstep(1.5, 5.5, d)).mul(spotLevel.get(slot.spot)!)) as never;
  }
  wallMat.colorNode = vec3(wallBase.r, wallBase.g, wallBase.b).mul(glow.clamp(0, 1)) as never;
  const endWall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMat);
  endWall.position.set(0, height / 2, -depth / 2 + 0.02);
  group.add(endWall);

  const selfLit = (color: THREE.ColorRepresentation, level: ReturnType<typeof uniform<'float'>>, gain: number): THREE.MeshBasicNodeMaterial => {
    const c = new THREE.Color(color);
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.colorNode = vec3(c.r, c.g, c.b).mul(level.mul(gain)) as never;
    mat.userData.level = level;
    return mat;
  };
  const poolGeo = new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2);
  for (const slot of slots) {
    const target = { kind: 'category', category: slot.category } as const;
    const level = spotLevel.get(slot.spot)!;
    const frame = box(selfLit(0x8f9298, level, 0.85), slot.width, slot.height, 0.12, slot.x, slot.y, slot.z);
    const face = box(selfLit(0xe4ded0, level, 1), slot.width - 0.3, slot.height - 0.3, 0.06, slot.x, slot.y, slot.z + 0.08);
    for (const m of [frame, face]) {
      m.castShadow = m.receiveShadow = false;
      setPick(m, target);
    }
    group.add(frame, face);
    pickables.push(frame, face);
    const pool = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    pool.fog = false;
    pool.colorNode = vec3(1, 0.82, 0.48) as never;
    pool.opacityNode = float(1).sub(smoothstep(0.1, 0.5, length(uv().sub(0.5)))).mul(level).mul(0.7) as never;
    const mesh = new THREE.Mesh(poolGeo, pool);
    mesh.position.set(slot.x, 0.02, FRAME_Z + 2.4);
    group.add(mesh);
  }

  // Lights, always in the scene so a level never changes the shader; only intensity moves.
  const key = new THREE.SpotLight(0xfff1d6, 0, 0, 0.85, 0.6, 2);
  key.position.set(0, 11, 2);
  key.target.position.set(0, 0, -8);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 40;
  const fill = new THREE.HemisphereLight(0xdfe6f0, 0x8a7a6a, 0);
  group.add(key, key.target, fill);

  const setWalkLevel = (light: WalkLight, raw: number): void => {
    const level = clampLevel(raw);
    switch (light) {
      case 'room:key':
        key.intensity = KEY_INTENSITY * level;
        break;
      case 'room:fill':
        fill.intensity = FILL_INTENSITY * level;
        break;
      case 'room:rise':
        placeSleeves(level);
        sleeveMat.emissiveIntensity = 1.4 * level;
        break;
      case 'room:drape':
        placeBanners(level);
        bannerMat.emissiveIntensity = 0.25 * level;
        break;
      case 'room:spot:1':
      case 'room:spot:2':
      case 'room:spot:3': {
        const spot = Number(light.slice(-1)) as FrameSpot;
        const u = spotLevel.get(spot);
        if (u) u.value = level;
        break;
      }
      default:
        break; // 'tunnel' and the reveal lights belong to the court
    }
  };

  return { group, pickables, shadowLights: [key], setWalkLevel };
}
