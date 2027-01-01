// Film room (M5-A rough): a dark screening room whose end wall holds the screen. The screen is the tape (researchTape.ts):
// real geometry that flattens onto it at room:move:3. Tapes on a shelf pick their study. Plain shapes at real scale.
//   key   = the floodlights on the tape (its brightness); the room itself is lit by fill, rise and spot 2
//   fill  = the room's glow (a faint cool hemisphere)       rise  = the projector's beam, and a spot from it onto the shelf
//   drape = the tape's colour draining                       spot1, spot3 = not used here
//   spot2 = the tapes light up
//   move1 = the court slides and the ball is dribbled  move2 = the layup  move3 = the tape flattens onto the screen
// With every walk light at 0 the room renders fully black (the tape is unlit, scaled by key).
import { inverseAgxNode } from './workTone';
import * as THREE from 'three/webgpu';
import { smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PickTarget, RoomMove, WalkLight } from '../../types';
import { tapeSlots, TAPE_SHELF } from '../layout';
import { clampLevel } from '../reveal';
import { layupPose, TAPE } from '../tape';
import { setPick, type BuildContext, type BuiltSet } from './common';
import { FILM_LOOK as L } from './researchLook';
import { paintSpines } from './researchPaint';
import { buildTape } from './researchTape';

type Level = ReturnType<typeof uniform<'float'>>;
const R = L.room;

function cbox(w: number, h: number, d: number, x: number, y: number, z: number, colour: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  return tint(g, colour);
}
function tint(g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const c = new THREE.Color(colour);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const p of parts) {
    if (p.index) throw new Error('merge needs non-indexed parts');
    p.deleteAttribute('uv');
    if (!p.attributes.normal) p.computeVertexNormals();
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}
const plain = (g: THREE.BufferGeometry): THREE.BufferGeometry => (g.index ? g.toNonIndexed() : g);

export function buildResearch({ exhibits }: BuildContext): BuiltSet {
  const group = new THREE.Group();
  const pickables: THREE.Mesh[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const own = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);
  const mat = <T extends THREE.Material>(m: T): T => (mats.push(m), m);

  const spot2: Level = uniform(0);
  const rise: Level = uniform(0);

  // Everything but the tape and the lights. Before the tape flattens it is carried out of view (never hidden: a hidden mesh
  // is skipped by the pre-warm), and it comes back at the same moment as the flat picture.
  const room = new THREE.Group();
  group.add(room);
  const add = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => {
    const o = new THREE.Mesh(own(g), m);
    room.add(o);
    return o;
  };
  const vcolStd = (roughness = 0.85): THREE.MeshStandardNodeMaterial => mat(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness }));

  // ---- Shell: floor, ceiling, side and back walls in one draw; the screen wall with its opening in another ----------------
  const depth = R.back - R.front;
  const cz = (R.back + R.front) / 2;
  const C = L.colours;
  const shell = merge([
    tint(plain(new THREE.PlaneGeometry(R.halfWidth * 2, depth).rotateX(-Math.PI / 2).translate(0, 0, cz)), C.floor),
    tint(plain(new THREE.PlaneGeometry(R.halfWidth * 2, depth).rotateX(Math.PI / 2).translate(0, R.height, cz)), C.ceiling),
    tint(plain(new THREE.PlaneGeometry(depth, R.height).rotateY(Math.PI / 2).translate(-R.halfWidth, R.height / 2, cz)), C.wall),
    tint(plain(new THREE.PlaneGeometry(depth, R.height).rotateY(-Math.PI / 2).translate(R.halfWidth, R.height / 2, cz)), C.wall),
    tint(plain(new THREE.PlaneGeometry(R.halfWidth * 2, R.height).rotateY(Math.PI).translate(0, R.height / 2, R.back)), C.wall),
  ]);
  add(shell, vcolStd()).receiveShadow = true;

  const sw = TAPE.screen.width / 2;
  const sh = TAPE.screen.height / 2;
  const wall = new THREE.Shape();
  wall.moveTo(-R.halfWidth, 0);
  wall.lineTo(R.halfWidth, 0);
  wall.lineTo(R.halfWidth, R.height);
  wall.lineTo(-R.halfWidth, R.height);
  wall.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-sw, TAPE.eye.y - sh);
  hole.lineTo(-sw, TAPE.eye.y + sh);
  hole.lineTo(sw, TAPE.eye.y + sh);
  hole.lineTo(sw, TAPE.eye.y - sh);
  hole.closePath();
  wall.holes.push(hole);
  const endWall = add(new THREE.ShapeGeometry(wall).translate(0, 0, R.front), mat(new THREE.MeshStandardNodeMaterial({ color: C.wall, roughness: 0.9 })));
  endWall.receiveShadow = true;
  // A dark bezel round the opening.
  const b = 0.12;
  add(
    merge([
      cbox(sw * 2 + b * 2, b, 0.08, 0, TAPE.eye.y + sh + b / 2, R.front + 0.04, C.bezel),
      cbox(sw * 2 + b * 2, b, 0.08, 0, TAPE.eye.y - sh - b / 2, R.front + 0.04, C.bezel),
      cbox(b, sh * 2, 0.08, -sw - b / 2, TAPE.eye.y, R.front + 0.04, C.bezel),
      cbox(b, sh * 2, 0.08, sw + b / 2, TAPE.eye.y, R.front + 0.04, C.bezel),
    ]),
    vcolStd(0.5),
  );

  // ---- The shelf and one tape per study -------------------------------------------------------------------------------------------
  const slots = tapeSlots(exhibits);
  const sp = TAPE_SHELF.spine;
  const D = L.shelf.spine.depth;
  const columns = new Set(slots.map((s) => s.x)).size;
  const shelfW = Math.max(1, columns) * (sp.width + TAPE_SHELF.gap) + 0.3;
  const zs = TAPE_SHELF.z;
  const boards = [0.235, 0.765, 1.3];
  add(
    merge([
      cbox(shelfW, 1.32, 0.04, 0, 0.66, zs - D / 2 - 0.1, 0x6a4a34),
      ...boards.map((y) => cbox(shelfW, 0.04, D + 0.2, 0, y, zs - 0.0, 0xb07e50)),
      cbox(0.05, 1.32, D + 0.2, -shelfW / 2, 0.66, zs, 0xb07e50),
      cbox(0.05, 1.32, D + 0.2, shelfW / 2, 0.66, zs, 0xb07e50),
    ]),
    vcolStd(0.7),
  );
  const bodyGeo = own(merge([cbox(sp.width, sp.height, D, 0, 0, 0, 0x2a5f84)]));
  const bodyMat = vcolStd(0.55);
  const labels: { x: number; y: number; z: number; title: string }[] = [];
  for (const s of slots) {
    const tape = new THREE.Mesh(bodyGeo, bodyMat);
    tape.position.set(s.x, s.y, s.z);
    tape.castShadow = true;
    // The rect labels follow is the spine, not the box behind it.
    tape.userData.screenBox = [-sp.width / 2, -sp.height / 2, D / 2, sp.width / 2, sp.height / 2, D / 2];
    const target: PickTarget = { kind: 'exhibit', id: s.id };
    setPick(tape, target);
    room.add(tape);
    pickables.push(tape);
    labels.push({ x: s.x, y: s.y, z: s.z, title: exhibits.find((e) => e.id === s.id)?.title ?? '' });
  }
  if (labels.length) {
    // The title of every study, painted on its spine (one atlas, one draw call).
    const lw = sp.width - 0.02;
    const lh = sp.height - 0.02;
    const atlas = paintSpines(labels.map((l) => l.title), lw / lh);
    const quads = labels.map((l, i) => {
      const g = plain(new THREE.PlaneGeometry(lw, lh)).translate(l.x, l.y, l.z + D / 2 + 0.004);
      const r = atlas?.rects[i];
      if (r) {
        const uvs = g.attributes.uv as THREE.BufferAttribute;
        for (let k = 0; k < uvs.count; k++) uvs.setXY(k, r[0] + uvs.getX(k) * (r[2] - r[0]), r[1] + uvs.getY(k) * (r[3] - r[1]));
      } else {
        g.deleteAttribute('uv');
      }
      return g;
    });
    const labelMat = mat(new THREE.MeshStandardNodeMaterial({ roughness: 0.8, color: atlas ? 0xffffff : 0xd9d3c4 }));
    if (atlas) {
      atlas.texture.name = 'spine-titles';
      textures.push(atlas.texture);
      const ink = texture(atlas.texture, uv());
      labelMat.colorNode = ink.rgb as never;
      labelMat.emissiveNode = vec3(L.spot2.glow[0], L.spot2.glow[1], L.spot2.glow[2]).mul(ink.rgb).mul(spot2.mul(L.spot2.strength)) as never;
    } else {
      labelMat.emissiveNode = vec3(L.spot2.glow[0], L.spot2.glow[1], L.spot2.glow[2]).mul(spot2.mul(L.spot2.strength)) as never;
    }
    const labelGeo = mergeGeometries(quads)!;
    quads.forEach((q) => q.dispose());
    add(labelGeo, labelMat);
  }

  // ---- The screening room: the play on the board, wood slats, two wall lamps ----
  {
    const z0 = R.front, parts: THREE.BufferGeometry[] = [];
    const bx = (w: number, h: number, d: number, x0: number, y0: number, z1: number, col: number): void => { parts.push(cbox(w, h, d, x0, y0, z1, col)); };
    for (let k = 0; k < 20; k++) bx(0.485, 0.008, 9.9, -4.75 + k * 0.5, 0.004, -1, k % 3 ? 0x8a5a3e : 0x7e5038);
    for (let k = 0; k < 20; k++) bx(0.48, 1.05, 0.03, -4.75 + k * 0.5, 0.525, z0 + 0.015, k % 2 ? 0x94603f : 0x9c6744);
    bx(10, 0.07, 0.06, 0, 1.08, z0 + 0.03, 0x6a4030);
    for (let k = 0; k < 13; k++) bx(0.09, 3.2, 0.07, 2.72 + k * 0.175, 2.72, z0 + 0.04, 0xa06a46);
    const wb = { x: -3.48, y: 2.5, w: 1.98, h: 1.75 };
    bx(wb.w + 0.12, wb.h + 0.12, 0.04, wb.x, wb.y, z0 + 0.03, 0xb9784a); bx(wb.w * 0.9, 0.04, 0.1, wb.x, wb.y - wb.h / 2 - 0.05, z0 + 0.08, 0xb9784a);
    for (const lx of [3.77]) { bx(0.16, 0.34, 0.14, lx, 2.9, z0 + 0.14, 0xe9c070); }
    add(merge(parts), vcolStd(0.8)).receiveShadow = true;
    const glowM = mat(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glowM.fog = false;
    glowM.colorNode = vec3(1, 0.46, 0.15).mul(0.42) as never;
    glowM.opacityNode = smoothstep(0.5, 0, uv().sub(0.5).length()).pow(1.7) as never;
    add(new THREE.PlaneGeometry(2.6, 3.2).translate(3.77, 2.9, z0 + 0.22), glowM);
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas'); cv.width = 1188; cv.height = 1050; const k = cv.getContext('2d')!;
      k.fillStyle = '#2c5c52'; k.fillRect(0, 0, 1188, 1050);
      const g = k.createRadialGradient(560, 420, 80, 594, 525, 820); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,20,30,0.25)'); k.fillStyle = g; k.fillRect(0, 0, 1188, 1050);
      k.lineCap = 'round'; k.lineJoin = 'round';
      // half court: 50 ft wide, baseline at the top; 20 px a foot, hoop 5.25 ft in
      const F = 20, cx = 594, by = 120; const X = (ft: number): number => cx + ft * F; const Y = (ft: number): number => by + ft * F;
      k.strokeStyle = 'rgba(253,243,220,0.62)'; k.lineWidth = 5;
      k.strokeRect(X(-25), Y(0), 1000, 42 * F);
      k.strokeRect(X(-8), Y(0), 16 * F, 19 * F);
      k.beginPath(); k.arc(X(0), Y(19), 6 * F, 0, Math.PI); k.stroke();
      k.beginPath(); k.moveTo(X(-3), Y(4)); k.lineTo(X(3), Y(4)); k.stroke();
      k.beginPath(); k.arc(X(0), Y(5.25), 0.9 * F, 0, 7); k.stroke();
      const th = Math.asin(8.95 / 23.75);
      k.beginPath(); k.moveTo(X(-22), Y(0)); k.lineTo(X(-22), Y(14.2)); k.arc(X(0), Y(5.25), 23.75 * F, Math.PI - th, th, true); k.lineTo(X(22), Y(0)); k.stroke();
      const arrow = (pts: [number, number][], col: string, kind: 'cut' | 'pass' | 'dribble' | 'screen'): void => {
        k.strokeStyle = col; k.lineWidth = 8; k.setLineDash(kind === 'pass' ? [20, 18] : []); k.beginPath();
        const P = pts.map(([a, b]) => [X(a), Y(b)] as const); let last = P[0]!, prev = P[0]!;
        const at = (t: number): [number, number] => { const [a, b, d] = [P[0]!, P[1]!, P[2] ?? P[1]!]; return P.length === 2 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * d[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * d[1]]; };
        k.moveTo(...at(0));
        for (let q = 1; q <= 60; q++) { const u = at(q / 60), w = at((q - 1) / 60); const l = Math.hypot(u[0] - w[0], u[1] - w[1]) || 1; const wob = kind === 'dribble' && q < 54 ? Math.sin(q * 0.95) * 11 : 0; prev = last; last = u; k.lineTo(u[0] - ((u[1] - w[1]) / l) * wob, u[1] + ((u[0] - w[0]) / l) * wob); }
        k.stroke(); k.setLineDash([]);
        const e1 = at(1), e0 = at(0.94), an = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]); void prev;
        k.beginPath();
        if (kind === 'screen') { k.moveTo(e1[0] - Math.sin(an) * 26, e1[1] + Math.cos(an) * 26); k.lineTo(e1[0] + Math.sin(an) * 26, e1[1] - Math.cos(an) * 26); }
        else { k.moveTo(e1[0] - Math.cos(an - 0.5) * 28, e1[1] - Math.sin(an - 0.5) * 28); k.lineTo(...e1); k.lineTo(e1[0] - Math.cos(an + 0.5) * 28, e1[1] - Math.sin(an + 0.5) * 28); }
        k.stroke();
      };
      const cream = '#fff4dc', gold = '#ffc46a', coral = '#ff9478';
      // high pick and roll: 5 screens for 1, 1 drives off it, 5 rolls to the rim, kick-out to 3 in the corner
      arrow([[1.5, 30.5], [9, 27], [8.5, 14.5]], gold, 'dribble');
      arrow([[4.2, 24.2], [0.5, 18], [1, 8.4]], cream, 'cut');
      arrow([[9.6, 12.6], [18.6, 5.8]], gold, 'pass');
      const man = (ft: number, d: number, n: string): void => { k.strokeStyle = cream; k.lineWidth = 7; k.beginPath(); k.arc(X(ft), Y(d), 31, 0, 7); k.stroke(); k.fillStyle = cream; k.font = "700 40px 'Chalkboard SE', 'Comic Sans MS', sans-serif"; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(n, X(ft), Y(d) + 2); };
      const def = (ft: number, d: number): void => { k.strokeStyle = coral; k.lineWidth = 9; k.beginPath(); k.moveTo(X(ft) - 20, Y(d) - 20); k.lineTo(X(ft) + 20, Y(d) + 20); k.moveTo(X(ft) + 20, Y(d) - 20); k.lineTo(X(ft) - 20, Y(d) + 20); k.stroke(); };
      man(0, 32, '1'); man(5, 26, '5'); man(-18.5, 20, '2'); man(21, 4, '3'); man(-20.5, 4, '4');
      def(-0.6, 27.6); def(6.4, 21.4); def(-13.5, 17); def(16, 7.6); def(-14, 5.5);
      k.fillStyle = cream; k.font = "700 52px 'Chalkboard SE', 'Comic Sans MS', sans-serif"; k.fillText('High pick and roll', cx, 64);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; textures.push(tx);
      const bm = mat(new THREE.MeshBasicNodeMaterial()); bm.fog = false; bm.colorNode = inverseAgxNode(texture(tx, uv()).rgb as never, 0.85, 8, 0.62) as never;
      add(new THREE.PlaneGeometry(wb.w, wb.h).translate(wb.x, wb.y, z0 + 0.056), bm);
    }
  }

  // ---- Projector and its beam ------------------------------------------------------------------------------------------------------
  const P = new THREE.Vector3(...L.projector.at);
  const T = new THREE.Vector3(...L.projector.target);
  add(merge([cbox(0.5, 0.2, 0.4, P.x, P.y + 0.15, P.z, 0x2a5674), cbox(0.14, 0.14, 0.14, P.x, P.y + 0.02, P.z - 0.24, 0x123048)]), vcolStd(0.5));
  const dir = T.clone().sub(P);
  const len = dir.length();
  const beamGeo = new THREE.CylinderGeometry(0.06, sw * 0.62, len, 28, 1, true);
  const beamMat = mat(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beamMat.fog = false;
  beamMat.colorNode = vec3(L.beam.color[0], L.beam.color[1], L.beam.color[2]).mul(rise) as never;
  // Brightest at the lens and gone at the screen, so the frozen play is not covered.
  beamMat.opacityNode = uv().y.pow(2).mul(L.beam.strength).mul(smoothstep(0, 0.15, uv().y.oneMinus())) as never;
  const beam = add(beamGeo, beamMat);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
  beam.position.copy(P.clone().add(T).multiplyScalar(0.5));
  beam.frustumCulled = false;

  // ---- The tape and the lights -------------------------------------------------------------------------------------------------------
  const tape = buildTape();
  group.add(tape.group);
  const lv = tape.levels;

  const fill = new THREE.HemisphereLight(L.fill.sky, L.fill.ground, 0);
  const projector = new THREE.SpotLight(L.rise.color, 0, 0, L.rise.angle, L.rise.penumbra, 2);
  projector.position.set(...L.rise.at);
  projector.target.position.set(...L.rise.to);
  projector.shadow.bias = -0.0005;
  projector.shadow.normalBias = 0.02;
  projector.shadow.camera.near = 1;
  projector.shadow.camera.far = 14;
  group.add(fill, projector, projector.target);

  const setWalkLevel = (light: WalkLight, raw: number): void => {
    const level = clampLevel(raw);
    switch (light) {
      case 'room:key':
        lv.key.value = level;
        break;
      case 'room:drape':
        lv.drape.value = level;
        break;
      case 'room:fill':
        fill.intensity = L.fill.intensity * level;
        break;
      case 'room:rise':
        rise.value = level;
        projector.intensity = L.rise.intensity * level;
        break;
      case 'room:spot:2':
        spot2.value = level;
        break;
      default:
        break; // spot 3 is not used here; 'tunnel' and the reveal lights belong to the court
    }
  };
  // The hand and the dribbled ball stay with the eyes: points in camera space go through the camera, then into the room.
  const cam = new THREE.Matrix4().makeTranslation(TAPE.eye.x, TAPE.eye.y, TAPE.eye.z);
  const tmp = new THREE.Vector3();
  const toWorld = (v: { x: number; y: number; z: number }): { x: number; y: number; z: number } => {
    tmp.set(v.x, v.y, v.z).applyMatrix4(cam);
    group.worldToLocal(tmp);
    return { x: tmp.x, y: tmp.y, z: tmp.z };
  };
  const pose = (): void => tape.setPose(layupPose(lv.m1.value, lv.m2.value, toWorld));
  const setMoveLevel = (move: RoomMove, raw: number): void => {
    const level = clampLevel(raw);
    if (move === 'room:move:1') lv.m1.value = level;
    else if (move === 'room:move:2') lv.m2.value = level;
    else {
      lv.m3.value = level;
      room.position.y = level < 0.5 ? -400 : 0;
    }
    pose();
  };
  const update = (_nowMs: number, camera: THREE.Camera): void => {
    // Once the tape is flat the hand and ball stay where the eye left them, so the pull-back cannot drag them across the picture.
    if (lv.m3.value < 0.5) {
      camera.updateMatrixWorld();
      cam.copy(camera.matrixWorld);
    }
    group.updateWorldMatrix(true, false);
    pose();
  };
  pose();

  group.userData.levels = { ...lv, spot2, rise };
  return {
    group,
    pickables,
    shadowLights: [projector],
    setWalkLevel,
    setMoveLevel,
    update,
    dispose() {
      tape.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
