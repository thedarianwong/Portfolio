// Hall of Fame, dressed (M4-2): a Royal hall with fluted red columns on gold bases, gold arches under a
// barrel vault, a polished checker floor, a red carpet, six flags that carry the project titles, and three
// gold frames that pick their category. Textures are painted at run time (0 asset bytes except the font).
//
// Every walk light visibly does something and all at 0 render the room fully black: lights are scaled to 0,
// every self-lit term is multiplied by a level, there is no haze, and the fog is black.
//   key   = the key spot (with shadows) and the red rim
//   fill  = the sky-and-floor wash, plus a warm uplight on the walls and vault and a glint on the gold
//   rise  = orange light climbing the columns and pooling on the floor at their feet
//   drape = the flags unfurling from their rods
//   spot 1/2/3 = the only light on a frame, the end wall around it, a cone above and a pool below.
// Frames and the end wall ignore key and fill (revealed, not found lit); rise or fill adds a faint gold edge
// so an unlit frame is never a black hole.
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, dot, float, length, max, min, mix, normalWorld, positionLocal, positionWorld, reflect, sin, smoothstep, texture, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PickTarget, QualityTier, WalkLight } from '../../types';
import { frameSlots, FRAME_SIZE, FRAME_Z, HALL_BANNER, HALL_CARPET_WIDTH, HALL_COLUMN_X, HALL_COLUMN_Z, HALL_SIZE, type FrameSpot } from '../layout';
import { clampLevel } from '../reveal';
import { pickKey } from '../screenRect';
import { WALK_LOOK as L } from '../walkLook';
import { setPick, type BuildContext, type BuiltSet, type StagedBuild } from './common';
import { buildCases, type Trophies } from './projectsCases';
import { loadTrophies } from './projectsTrophies';
import { dropFlagBase, FLAG_FONT, paintCarpet, paintFace, paintFlag, paintFlagBase, paintFloor, paintStone } from './projectsPaint';
import { markReadable } from '../readable';

type Level = ReturnType<typeof uniform<'float'>>;

const { width: HALL_W, depth: HALL_D } = HALL_SIZE;
const FLAG_H = HALL_BANNER.top - HALL_BANNER.bottom;
const SPRING = 9.5; // the vault springs from the side walls here and peaks at the hall height
const COL_BASE = 1;
const COL_TOP = 9.4;
const ARCH_Y = 10.3;
const FLAG_COUNT = 6;
const FACE_FRAME = 0.22; // the gold frame's border width, so the face is the opening inside it
const FACE_SIDE_INNER = FRAME_SIZE.side.width - FACE_FRAME * 2;
const FONT_FAMILY = `"${FLAG_FONT}", Georgia, "Times New Roman", serif`;

const v3 = (c: readonly [number, number, number]) => vec3(c[0], c[1], c[2]);
const rgb = (hex: number) => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};

function canvasTexture(c: HTMLCanvasElement | null, repeat?: [number, number]): THREE.CanvasTexture | null {
  if (!c) return null;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function additive(color: THREE.Node, opacity: unknown): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.fog = false;
  m.colorNode = color as never;
  m.opacityNode = opacity as never;
  return m;
}

/** The whole room at once: for tests and callers that cannot wait. */
export function buildProjects(ctx: BuildContext): BuiltSet {
  const steps = buildProjectsStaged(ctx);
  let r = steps.next();
  while (!r.done) r = steps.next();
  return r.value;
}

/**
 * The room in stages: each `yield` is a point where the caller may let the page draw a frame. A yielded
 * promise (the font) is waited for, briefly. The set is complete only when the generator returns it.
 */
export function* buildProjectsStaged({ exhibits, tier = 'medium', trophies: given }: BuildContext): StagedBuild {
  // The font starts loading first, so it is usually in by the time the flags are painted.
  let fontIn = false;
  let ready: Promise<void> = Promise.resolve();
  if (typeof document !== 'undefined' && typeof FontFace !== 'undefined' && document.fonts) {
    const base = import.meta.env.BASE_URL ?? '/';
    const face = new FontFace(FLAG_FONT, `url(${base}fonts/texturina-latin.woff2)`, { weight: '400 800' });
    ready = face
      .load()
      .then((f) => {
        document.fonts.add(f);
        fontIn = true;
      })
      .catch(() => {});
  } else fontIn = true;

  // Blender's trophies, fetched while the textures are painted. Never swapped in after the room has shown.
  let trophies: Trophies | null = given ?? null;
  const trophyAsk: Promise<void> | null = tier === 'low' || given !== undefined ? null : loadTrophies().then((t) => void (trophies = t));

  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  const shaped: THREE.BufferGeometry[] = [];
  const own = <T extends THREE.BufferGeometry>(g: T): T => (shaped.push(g), g);

  // Levels. Lights and eased values live in JS; shader terms read these uniforms, so no level recompiles anything.
  const fill = uniform(0);
  const rise = uniform(0);
  const drape = uniform(0);
  const edge = uniform(0);
  const spots = new Map<FrameSpot, Level>([[1, uniform(0)], [2, uniform(0)], [3, uniform(0)]]);
  const hover = new Map<FrameSpot, Level>([[1, uniform(0)], [2, uniform(0)], [3, uniform(0)]]);
  const hoverGoal = new Map<FrameSpot, number>([[1, 0], [2, 0], [3, 0]]);
  const state = { rise: 0, fill: 0 };
  // Read by tests: the uniforms every shader term is built from.
  group.userData.levels = { fill, rise, drape, edge, spots, hover };

  // ---- Textures -----------------------------------------------------------------------------------------------
  const floorTex = canvasTexture(paintFloor(256), [HALL_W / 2, HALL_D / 2]);
  yield;
  const carpetTex = canvasTexture(paintCarpet(256), [1, HALL_D / HALL_CARPET_WIDTH]);
  yield;
  // One painted stone serves the walls, the vault and the end wall (three textures, three repeats).
  const stoneCanvas = paintStone(256);
  const stoneTex = canvasTexture(stoneCanvas, [6, 2]);
  const vaultTex = canvasTexture(stoneCanvas, [10, 8]);
  yield;

  // ---- Floor, carpet ------------------------------------------------------------------------------------------
  const floor = new THREE.Mesh(
    own(new THREE.PlaneGeometry(HALL_W, HALL_D).rotateX(-Math.PI / 2)),
    new THREE.MeshStandardNodeMaterial({ color: floorTex ? 0xffffff : 0x6a4634, map: floorTex, roughness: 0.16, metalness: 0.25 }),
  );
  floor.receiveShadow = true;
  const carpet = new THREE.Mesh(
    own(new THREE.PlaneGeometry(HALL_CARPET_WIDTH, HALL_D).rotateX(-Math.PI / 2).translate(0, 0.012, 0)),
    new THREE.MeshStandardNodeMaterial({ color: carpetTex ? 0xffffff : 0x28608e, map: carpetTex, roughness: 0.95 }),
  );
  carpet.receiveShadow = true;
  group.add(floor, carpet);

  // ---- Gold ---------------------------------------------------------------------------------------------------
  const goldMat = new THREE.MeshStandardNodeMaterial({ color: L.gold.color, metalness: L.gold.metalness, roughness: L.gold.roughness });
  {
    // A cheap procedural environment: the reflected direction picks a warm bright sky above, a dark floor below,
    // two lamp strips and a hot spot toward the key. No asset; every term is scaled by room:fill.
    const refl = reflect(positionWorld.sub(cameraPosition).normalize(), normalWorld);
    const sky = smoothstep(-0.1, 0.8, refl.y);
    const lamps = smoothstep(0.78, 0.9, sin(refl.y.mul(7).add(refl.x.mul(2.5)))).mul(smoothstep(0.1, 0.5, refl.y));
    const hot = dot(refl, vec3(0, 0.55, 0.83).normalize()).max(0).pow(18);
    const env = sky.mul(0.28).add(lamps.mul(0.9)).add(hot.mul(2.2)).add(0.02);
    goldMat.emissiveNode = rgb(L.gold.color).mul(env.mul(L.gold.env).add(L.gold.glow)).mul(fill) as never;
  }
  const trims = mergeGeometries([
    new THREE.BoxGeometry(0.1, 0.03, HALL_D).translate(-HALL_CARPET_WIDTH / 2 + 0.05, 0.03, 0), // carpet edges
    new THREE.BoxGeometry(0.1, 0.03, HALL_D).translate(HALL_CARPET_WIDTH / 2 - 0.05, 0.03, 0),
    new THREE.BoxGeometry(0.3, 0.3, HALL_D).translate(-HALL_W / 2 + 0.15, SPRING, 0), // cornices under the vault
    new THREE.BoxGeometry(0.3, 0.3, HALL_D).translate(HALL_W / 2 - 0.15, SPRING, 0),
    new THREE.BoxGeometry(0.16, 0.1, HALL_D).translate(-HALL_W / 2 + 0.08, 1.15, 0), // a gold line at dado height
    new THREE.BoxGeometry(0.16, 0.1, HALL_D).translate(HALL_W / 2 - 0.08, 1.15, 0),
  ])!;
  shaped.push(trims);
  group.add(new THREE.Mesh(trims, goldMat));

  yield;
  // ---- Walls, vault, end wall --------------------------------------------------------------------------------
  const wallGeo = mergeGeometries([
    new THREE.PlaneGeometry(HALL_D, SPRING).rotateY(Math.PI / 2).translate(-HALL_W / 2, SPRING / 2, 0),
    new THREE.PlaneGeometry(HALL_D, SPRING).rotateY(-Math.PI / 2).translate(HALL_W / 2, SPRING / 2, 0),
    new THREE.PlaneGeometry(HALL_W, SPRING).rotateY(Math.PI).translate(0, SPRING / 2, HALL_D / 2),
  ])!;
  shaped.push(wallGeo);
  const wallMat = new THREE.MeshStandardNodeMaterial({ color: stoneTex ? L.stone.wall : 0xb08660, map: stoneTex, roughness: 0.88 });
  wallMat.emissiveNode = v3(L.uplight.wallColor).mul(smoothstep(L.uplight.height, 0, positionWorld.y)).mul(fill.mul(L.uplight.wall)) as never;
  const walls = new THREE.Mesh(wallGeo, wallMat);
  walls.receiveShadow = true;
  group.add(walls);

  const vaultGeo = new THREE.CylinderGeometry(HALL_W / 2, HALL_W / 2, HALL_D, 48, 1, true, Math.PI / 2, Math.PI);
  vaultGeo.rotateX(Math.PI / 2);
  vaultGeo.scale(1, (HALL_SIZE.height - SPRING) / (HALL_W / 2), 1);
  vaultGeo.translate(0, SPRING, 0);
  shaped.push(vaultGeo);
  const vaultMat = new THREE.MeshStandardNodeMaterial({ color: vaultTex ? L.stone.vault : 0x9a6e4c, map: vaultTex, roughness: 0.9, side: THREE.BackSide });
  vaultMat.emissiveNode = v3(L.uplight.color).mul(smoothstep(HALL_SIZE.height + 0.5, SPRING - 1, positionWorld.y)).mul(fill.mul(L.uplight.vault)) as never;
  group.add(new THREE.Mesh(vaultGeo, vaultMat));

  // End wall: self-lit by the three spots only, a rectangle with the vault's arch above it.
  const lunette = new THREE.Shape();
  lunette.moveTo(-HALL_W / 2, 0);
  lunette.lineTo(HALL_W / 2, 0);
  lunette.lineTo(HALL_W / 2, SPRING);
  lunette.absellipse(0, SPRING, HALL_W / 2, HALL_SIZE.height - SPRING, 0, Math.PI, false, 0);
  lunette.closePath();
  const wallBase = new THREE.Color(0xb07a50);
  const endMat = new THREE.MeshBasicNodeMaterial();
  let wallGlow: ReturnType<typeof float> = float(0) as never;
  const slots = frameSlots();
  for (const slot of slots) {
    const d = length(vec2(positionLocal.x.sub(slot.x), positionLocal.y.sub(slot.y).mul(0.62)));
    wallGlow = wallGlow.add(float(1).sub(smoothstep(L.wallGlow.inner, L.wallGlow.outer, d)).mul(spots.get(slot.spot)!)) as never;
  }
  // A faint warm stone texture keeps the wall from reading flat.
  const endStone = canvasTexture(stoneCanvas, [1, 1]);
  const stoneRgb = endStone ? texture(endStone, positionLocal.xy.div(4.5)).rgb : vec3(1, 1, 1);
  endMat.colorNode = vec3(wallBase.r, wallBase.g, wallBase.b).mul(stoneRgb.mul(0.9)).mul(wallGlow.clamp(0, 1)) as never;
  const endGeo = new THREE.ShapeGeometry(lunette, 24);
  shaped.push(endGeo);
  const endWall = new THREE.Mesh(endGeo, endMat);
  endWall.position.z = -HALL_D / 2 + 0.02;
  group.add(endWall);

  yield;
  // ---- Columns ------------------------------------------------------------------------------------------------
  const colSlots = HALL_COLUMN_Z.flatMap((z) => [-HALL_COLUMN_X, HALL_COLUMN_X].map((x) => ({ x, z })));
  const n = colSlots.length;
  const shaftGeo = new THREE.CylinderGeometry(0.46, 0.52, COL_TOP - COL_BASE, 72, 1, true);
  {
    // Fluting: twenty shallow channels.
    const p = shaftGeo.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 - 0.075 * Math.abs(Math.cos(a * 10));
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    shaftGeo.computeVertexNormals();
    shaftGeo.translate(0, (COL_BASE + COL_TOP) / 2, 0);
  }
  shaped.push(shaftGeo);
  const shaftMat = new THREE.MeshPhysicalNodeMaterial({ color: L.column.red, roughness: L.column.roughness, metalness: 0.0, specularIntensity: L.column.specular });
  {
    // Hot orange-red in the lowest third, never white: a saturated colour at a modest level.
    const reach = rise.mul(L.column.front);
    const climb = float(1).sub(smoothstep(reach.sub(L.column.soft), reach, positionWorld.y)).mul(smoothstep(0, 0.6, rise));
    const lower = smoothstep(L.column.hot[1], L.column.hot[0], positionWorld.y);
    shaftMat.emissiveNode = mix(v3(L.column.glow), v3(L.column.gold), lower.pow(3).mul(0.5)).mul(climb).mul(lower).mul(L.column.strength) as never;
  }
  const shafts = new THREE.InstancedMesh(shaftGeo, shaftMat, n);
  const plinthGeo = new THREE.BoxGeometry(1.5, 0.9, 1.5).translate(0, 0.45, 0);
  shaped.push(plinthGeo);
  const plinths = new THREE.InstancedMesh(plinthGeo, new THREE.MeshStandardNodeMaterial({ color: 0x1f4a6e, roughness: 0.5, metalness: 0.1 }), n);
  const goldParts = mergeGeometries([
    new THREE.TorusGeometry(0.62, 0.12, 12, 40).rotateX(Math.PI / 2).translate(0, 1.02, 0),
    new THREE.CylinderGeometry(0.88, 0.56, 0.6, 40).translate(0, 9.7, 0),
    new THREE.BoxGeometry(1.7, 0.3, 1.7).translate(0, 10.15, 0),
    new THREE.TorusGeometry(0.5, 0.07, 10, 36).rotateX(Math.PI / 2).translate(0, 9.35, 0),
  ])!;
  shaped.push(goldParts);
  const golds = new THREE.InstancedMesh(goldParts, goldMat, n);
  const m4 = new THREE.Matrix4();
  colSlots.forEach((c, i) => {
    m4.makeTranslation(c.x, 0, c.z);
    shafts.setMatrixAt(i, m4);
    plinths.setMatrixAt(i, m4);
    golds.setMatrixAt(i, m4);
  });
  for (const im of [shafts, plinths, golds]) {
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
  }
  group.add(shafts, plinths, golds);

  // Floor pools at the column feet (room:rise).
  const poolGeo = new THREE.PlaneGeometry(L.pool.size, L.pool.size).rotateX(-Math.PI / 2).translate(0, 0.035, 0);
  shaped.push(poolGeo);
  const footPools = new THREE.InstancedMesh(
    poolGeo,
    additive(v3(L.pool.color), float(1).sub(smoothstep(0.05, 0.5, length(uv().sub(0.5)))).pow(1.4).mul(rise).mul(L.pool.strength)),
    n,
  );
  colSlots.forEach((c, i) => footPools.setMatrixAt(i, m4.makeTranslation(c.x - Math.sign(c.x) * 0.5, 0, c.z)));
  footPools.frustumCulled = false;
  // The polished floor mirrors each lit column: a streak running toward the visitor.
  const streakGeo = new THREE.PlaneGeometry(1.1, 5).rotateX(-Math.PI / 2).translate(0, 0.037, 2.5);
  shaped.push(streakGeo);
  const streaks = new THREE.InstancedMesh(
    streakGeo,
    additive(v3(L.column.glow), uv().y.pow(1.6).mul(float(1).sub(abs(uv().x.mul(2).sub(1)).pow(1.4))).mul(rise).mul(L.pool.streak)),
    n,
  );
  colSlots.forEach((c, i) => streaks.setMatrixAt(i, m4.makeTranslation(c.x, 0, c.z)));
  streaks.frustumCulled = false;
  group.add(footPools, streaks);

  yield;
  // ---- Display cases: decoration only (not in `pickables`) ------------------------------------------------------
  // Blender's trophies were asked for at the start; wait briefly for them, and build the coded ones if they are late.
  if (trophyAsk) yield trophyAsk;
  group.add(buildCases({ tier, fill, trophies }));

  yield;
  // ---- Arches under the vault: one gold rib across the hall above each column pair -----------------------------
  const rib = new THREE.CatmullRomCurve3(
    Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * Math.PI;
      return new THREE.Vector3(Math.cos(a) * HALL_COLUMN_X, Math.sin(a) * 1.4, 0);
    }),
  );
  const archGeo = new THREE.TubeGeometry(rib, 64, 0.2, 10, false);
  shaped.push(archGeo);
  const arches = new THREE.InstancedMesh(archGeo, goldMat, HALL_COLUMN_Z.length);
  HALL_COLUMN_Z.forEach((z, i) => arches.setMatrixAt(i, m4.makeTranslation(0, ARCH_Y, z)));
  arches.castShadow = true;
  arches.frustumCulled = false;
  // Stone beams carry the arches along each side, between the column tops.
  const beamGeo = mergeGeometries([-1, 1].map((s) => new THREE.BoxGeometry(1, 0.5, HALL_COLUMN_Z[0]! - HALL_COLUMN_Z.at(-1)! + 1.7).translate(s * HALL_COLUMN_X, ARCH_Y - 0.1, 0)))!;
  shaped.push(beamGeo);
  const beams = new THREE.Mesh(beamGeo, wallMat);
  group.add(arches, beams);

  // ---- Flags --------------------------------------------------------------------------------------------------
  const titles = exhibits.filter((e) => e.room === 'projects').slice(0, FLAG_COUNT).map((e) => e.title);
  const flagSlots = HALL_BANNER.z.flatMap((z) => [-HALL_BANNER.x, HALL_BANNER.x].map((x) => ({ x, z }))).slice(0, FLAG_COUNT);
  const flagGeo = new THREE.PlaneGeometry(HALL_BANNER.width, FLAG_H, 14, 28).translate(0, -FLAG_H / 2, 0);
  shaped.push(flagGeo);
  const flagTextures: Array<THREE.CanvasTexture | null> = [];
  const flagNodes: Array<ReturnType<typeof texture> | null> = [];
  const flagMats: THREE.MeshStandardNodeMaterial[] = [];
  let flagWidth: number = L.texture[tier].flag;
  let flagsWithFont = false;
  const paintFlagAt = (i: number): void => {
    flagTextures[i]?.dispose();
    const t = canvasTexture(paintFlag(titles[i] ?? '', { width: flagWidth, family: FONT_FAMILY }));
    flagTextures[i] = t;
    const node = flagNodes[i];
    if (node && t) node.value = t;
  };
  const paintFlags = (): void => {
    flagsWithFont = fontIn;
    flagSlots.forEach((_, i) => paintFlagAt(i));
  };
  // First paint, staged: wait briefly for the font, paint the shared cloth in steps, then one flag per step.
  if (!fontIn) yield ready;
  flagsWithFont = fontIn;
  yield* paintFlagBase(flagWidth);
  for (let i = 0; i < flagSlots.length; i++) {
    paintFlagAt(i);
    yield;
  }
  flagSlots.forEach((slot, i) => {
    const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.5 });
    const t = flagTextures[i];
    const node = t ? texture(t) : null;
    flagNodes[i] = node;
    mat.colorNode = (node ?? vec3(0.08, 0.34, 0.56)) as never;
    mat.emissiveNode = (node ? node.rgb : vec3(0.08, 0.34, 0.56)).mul(drape.mul(L.flag.glow)) as never;
    const p = positionLocal;
    const y = max(p.y, drape.mul(-FLAG_H)); // unfurl: the cloth below the front collapses onto it
    const sway = sin(p.x.mul(5).add(time.mul(1.1)).add(i)).mul(L.flag.sway).mul(y.div(-FLAG_H));
    mat.positionNode = vec3(p.x, y, p.z.add(sway)) as never;
    flagMats.push(mat);
    const flag = markReadable(new THREE.Mesh(flagGeo, mat));
    flag.position.set(slot.x, HALL_BANNER.top, slot.z);
    flag.frustumCulled = false;
    group.add(flag);
  });
  const rodGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.05, 0.05, HALL_BANNER.width + 0.4, 12).rotateZ(Math.PI / 2),
    new THREE.SphereGeometry(0.11, 12, 8).translate(-(HALL_BANNER.width + 0.4) / 2, 0, 0),
    new THREE.SphereGeometry(0.11, 12, 8).translate((HALL_BANNER.width + 0.4) / 2, 0, 0),
  ])!;
  shaped.push(rodGeo);
  const rods = new THREE.InstancedMesh(rodGeo, goldMat, flagSlots.length);
  flagSlots.forEach((s, i) => rods.setMatrixAt(i, m4.makeTranslation(s.x, HALL_BANNER.top + 0.04, s.z)));
  rods.frustumCulled = false;
  group.add(rods);

  yield;
  // ---- Frames -------------------------------------------------------------------------------------------------
  const faceTextures: Array<THREE.CanvasTexture | null> = [];
  const faceNodes: Array<ReturnType<typeof texture> | null> = [];
  let faceWidth: number = L.texture[tier].face;
  // One painted plaque per frame (icon and name differ). A name is painted only once the font is in, so no
  // fallback font ever shows; a font that comes late repaints the faces once.
  let facesWithName = false;
  const paintFaceAt = (slot: (typeof slots)[number], i: number): void => {
      faceTextures[i]?.dispose();
      const inner = { w: slot.width - FACE_FRAME * 2, h: slot.height - FACE_FRAME * 2 };
      // Same pixels per metre on every frame, so the centre one is larger and as sharp.
      const t = canvasTexture(paintFace(slot.category, { width: faceWidth * (inner.w / FACE_SIDE_INNER), aspect: inner.h / inner.w, family: FONT_FAMILY, withName: fontIn }));
      faceTextures[i] = t;
      const node = faceNodes[i];
      if (node && t) node.value = t;
  };
  const paintFaces = (): void => {
    facesWithName = fontIn;
    slots.forEach(paintFaceAt);
  };
  // First paint, one frame per step: three plaques in one step was a 111 ms task on a throttled phone.
  facesWithName = fontIn;
  for (let i = 0; i < slots.length; i++) {
    paintFaceAt(slots[i] as (typeof slots)[number], i);
    yield;
  }
  const t = FACE_FRAME;
  const frameMesh = (w: number, h: number): THREE.BufferGeometry => {
    const g = mergeGeometries([
      new THREE.BoxGeometry(w, t, 0.16).translate(0, h / 2 - t / 2, 0),
      new THREE.BoxGeometry(w, t, 0.16).translate(0, -h / 2 + t / 2, 0),
      new THREE.BoxGeometry(t, h - t * 2, 0.16).translate(-w / 2 + t / 2, 0, 0),
      new THREE.BoxGeometry(t, h - t * 2, 0.16).translate(w / 2 - t / 2, 0, 0),
      new THREE.BoxGeometry(w - t * 2, 0.07, 0.22).translate(0, h / 2 - t - 0.035, 0.02),
      new THREE.BoxGeometry(w - t * 2, 0.07, 0.22).translate(0, -h / 2 + t + 0.035, 0.02),
      new THREE.BoxGeometry(0.07, h - t * 2 - 0.14, 0.22).translate(-w / 2 + t + 0.035, 0, 0.02),
      new THREE.BoxGeometry(0.07, h - t * 2 - 0.14, 0.22).translate(w / 2 - t - 0.035, 0, 0.02),
    ])!;
    shaped.push(g);
    return g;
  };
  const haloGeo = (w: number, h: number): THREE.BufferGeometry => own(new THREE.PlaneGeometry(w + 2, h + 2));
  const coneGeo = own(new THREE.CylinderGeometry(0.14, 1.5, 7, 32, 1, true));
  const sharedPool = own(new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2));
  const gold = rgb(L.gold.color);
  const warm = v3(L.pool.frame);

  slots.forEach((slot, i) => {
    const target = { kind: 'category', category: slot.category } as const;
    const spot = spots.get(slot.spot)!;
    const hv = hover.get(slot.spot)!;
    const centre = slot.spot === 3;
    const gain = centre ? L.frame.centre : L.frame.side;
    // The faint edge shows while the walk is on (rise or fill) and never as a hole in the wall.
    const edgeShow = max(spot, edge);

    const frameMat = new THREE.MeshBasicNodeMaterial();
    frameMat.colorNode = gold.mul(normalWorld.y.abs().mul(0.25).add(0.75)).mul(edgeShow.mul(gain).add(hv.mul(L.frame.hoverLift))) as never;
    frameMat.userData.level = spot;
    const frame = new THREE.Mesh(frameMesh(slot.width, slot.height), frameMat);
    frame.position.set(slot.x, slot.y, slot.z);

    const faceMat = new THREE.MeshBasicNodeMaterial();
    const ft = faceTextures[i];
    const fn = ft ? texture(ft) : null;
    faceNodes[i] = fn;
    faceMat.colorNode = (fn ? fn.rgb : rgb(0xe4ded0)).mul(min(spot.add(edge.mul(L.frame.face)), 1).mul(gain).add(hv.mul(L.frame.hoverLift))) as never;
    faceMat.userData.level = spot;
    const face = markReadable(new THREE.Mesh(own(new THREE.PlaneGeometry(slot.width - t * 2, slot.height - t * 2)), faceMat));
    face.position.set(slot.x, slot.y, slot.z + 0.04);
    for (const m of [frame, face]) {
      setPick(m, target);
      group.add(m);
      pickables.push(m);
    }

    // The resting glow that says "this opens", brighter under the pointer; one uniform, no recompile.
    const halo = new THREE.Mesh(
      haloGeo(slot.width, slot.height),
      additive(
        gold.mul(1.2),
        float(1)
          .sub(smoothstep(0.18, 0.5, length(uv().sub(0.5))))
          .mul(spot.mul(sin(time.mul(1.3).add(i * 2)).mul(0.1).add(L.frame.halo)).add(hv.mul(L.frame.hover))),
      ),
    );
    halo.position.set(slot.x, slot.y, slot.z - 0.1);
    // A light cone from above and a pool on the floor, both shader effects.
    const cone = new THREE.Mesh(coneGeo, additive(warm, uv().y.pow(centre ? 1.4 : 2.6).mul(spot).mul(centre ? L.cone.strength : L.cone.side.strength)));
    cone.material.side = THREE.DoubleSide;
    cone.position.set(slot.x, slot.y + 3.7, slot.z + 1.2);
    cone.rotation.x = 0.12;
    if (!centre) {
      // The flags hang in front of the side frames' beams and hid all but their faint ends: these start just under the flag.
      const k = L.cone.side;
      cone.scale.set(k.wide, k.long, k.wide);
      cone.position.set(slot.x, slot.y + k.top - 3.5 * k.long, slot.z + 0.9);
    }
    const pool = new THREE.Mesh(sharedPool, additive(warm, float(1).sub(smoothstep(0.1, 0.5, length(uv().sub(0.5)))).pow(1.4).mul(spot).mul(0.4)));
    pool.position.set(slot.x, 0.04, FRAME_Z + 2.4);
    group.add(halo, cone, pool);
  });

  // ---- Lights: always in the scene, only intensity moves -----------------------------------------------------
  const key = new THREE.SpotLight(L.key.color, 0, 0, L.key.angle, L.key.penumbra, 2);
  key.position.set(...L.key.at);
  key.target.position.set(...L.key.to);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 45;
  const fillLight = new THREE.HemisphereLight(L.fill.sky, L.fill.ground, 0);
  const rim = new THREE.PointLight(L.rim.color, 0, 0, 2);
  rim.position.set(...L.rim.at);
  group.add(key, key.target, fillLight, rim);

  const setWalkLevel = (light: WalkLight, raw: number): void => {
    const level = clampLevel(raw);
    switch (light) {
      case 'room:key':
        key.intensity = L.key.intensity * level;
        rim.intensity = L.rim.intensity * level;
        break;
      case 'room:fill':
        fillLight.intensity = L.fill.intensity * level;
        fill.value = level;
        state.fill = level;
        edge.value = L.frame.edge * Math.max(state.rise, state.fill);
        break;
      case 'room:rise':
        rise.value = level;
        state.rise = level;
        edge.value = L.frame.edge * Math.max(state.rise, state.fill);
        break;
      case 'room:drape':
        drape.value = level;
        break;
      case 'room:spot:1':
      case 'room:spot:2':
      case 'room:spot:3': {
        const u = spots.get(Number(light.slice(-1)) as FrameSpot);
        if (u) u.value = level;
        break;
      }
      default:
        break; // 'tunnel' and the reveal lights belong to the court
    }
  };

  // ---- Hover, quality, font ----------------------------------------------------------------------------------
  const spotOf = new Map(slots.map((s) => [pickKey({ kind: 'category', category: s.category }), s.spot]));
  const setHover = (target: PickTarget | null): void => {
    const hit = target ? spotOf.get(pickKey(target)) : undefined;
    for (const s of hoverGoal.keys()) hoverGoal.set(s, s === hit ? 1 : 0);
  };
  let last = 0;
  const update = (now: number): void => {
    const dt = last === 0 ? 0.016 : Math.min(0.1, (now - last) / 1000);
    last = now;
    const k = 1 - Math.exp(-dt * 10);
    for (const [s, u] of hover) u.value += (hoverGoal.get(s)! - u.value) * k;
  };
  // The room was painted for the tier it was built at: only a different tier repaints.
  let tierSeen: QualityTier | null = tier;
  const onTier = (tier: QualityTier): void => {
    if (tierSeen === tier) return;
    tierSeen = tier;
    flagWidth = L.texture[tier].flag;
    faceWidth = L.texture[tier].face;
    paintFlags();
    paintFaces();
    dropFlagBase();
  };

  // A font that arrives after the flags were painted repaints them once; the shared cloth is then released.
  const settled = ready.then(() => {
    if (!flagsWithFont && fontIn) paintFlags();
    if (!facesWithName && fontIn) paintFaces();
    dropFlagBase();
  });

  const dispose = (): void => {
    for (const t of [floorTex, carpetTex, stoneTex, vaultTex, endStone, ...flagTextures, ...faceTextures]) t?.dispose();
  };
  return { group, pickables, shadowLights: [key], setWalkLevel, setHover, update, onTier, ready: settled, dispose };
}
