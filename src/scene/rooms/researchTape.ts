// The Film room's tape (M5, "The Layup"): unlit, real geometry around a fixed eye. During `freeze` one shared vertex step
// flattens it along the eye's own lines of sight onto the screen (src/scene/tape.ts), so from that eye nothing changes.
// Every colour here is computed from the ray through the fragment, from vertex colours or from the part's own local
// coordinates, never from the interpolated world position of a flattened triangle, so the frames before and after match.
//   key = the floodlights: the tape's brightness. drape = the colour draining. move:1 = the court slides and the ball is
//   dribbled. move:2 = the layup: hand, release, glass, rim, net. move:3 = flat. The ball, hand and net are moved by
//   uniforms the room sets each frame from the pure layupPose() in tape.ts.
import * as THREE from 'three/webgpu';
import { abs, cos, dot, exp, float, fract, length, max, min, mix, normalize, positionGeometry, select, sin, smoothstep, step, uniform, uv, varying, vec2, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURT, FLAT_Z, FLOOR_Y, HOOP, RIM_CENTRE, TAPE, type LayupPose } from '../tape';
import { FILM_LOOK as L } from './researchLook';

type F = THREE.Node<'float'>;
type V = THREE.Node<'vec3'>;
type Level = ReturnType<typeof uniform<'float'>>;
type VecU = ReturnType<typeof uniform<'vec3'>>;

export interface TapeLevels {
  key: Level;
  drape: Level;
  m1: Level;
  m2: Level;
  m3: Level;
}

export function createTapeLevels(): TapeLevels {
  return { key: uniform(0), drape: uniform(0), m1: uniform(1), m2: uniform(1), m3: uniform(1) };
}

const EYE = vec3(TAPE.eye.x, TAPE.eye.y, TAPE.eye.z) as unknown as V;
const lin = (hex: number): V => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b) as unknown as V;
};

/** The court's baseline sits 1.2 m behind the glass; room:move:1 slides the court 11 m under the eye. */
const BASELINE_Z = HOOP.glassZ - COURT.boardIn;

export interface TapeParts {
  group: THREE.Group;
  levels: TapeLevels;
  /** Puts the ball, hand and net where `layupPose` says. */
  setPose(pose: LayupPose): void;
  dispose(): void;
}

function paint(geo: THREE.BufferGeometry, hex: number, shade?: (n: THREE.Vector3) => number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3);
  const nn = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const k = shade ? shade(nn.fromBufferAttribute(g.attributes.normal as THREE.BufferAttribute, i)) : 1;
    col[i * 3] = c.r * k;
    col[i * 3 + 1] = c.g * k;
    col[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
/** A soft top light baked into the vertex colours: the tape has no lights. */
const topLit = (n: THREE.Vector3): number => 0.62 + 0.38 * Math.max(0, n.y * 0.8 + n.z * 0.4 + 0.2);
const flatTop = (n: THREE.Vector3): number => 0.78 + 0.22 * n.y;

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

/** Central projection from the eye onto the flat plane, chosen by room:move:3. Mirrors flattenPoint() in tape.ts. */
function flatten(p: V, m3: Level): V {
  const rel = p.sub(EYE);
  const k = float(FLAT_Z - TAPE.eye.z).div(rel.z);
  const f = vec3(rel.x.mul(k).add(EYE.x), rel.y.mul(k).add(EYE.y), FLAT_Z);
  return select(m3.greaterThan(0.5), f, p) as V;
}

/** Brightness (key), drain (drape) and a cool tint of a colour. */
function grade(c: V, lv: TapeLevels): V {
  const g = dot(c, vec3(0.3, 0.59, 0.11));
  const cool = vec3(g.mul(0.9), g, g.mul(1.14));
  return mix(c, cool, lv.drape.mul(L.tape.drain)).mul(lv.key) as V;
}

function baseMaterial(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.fog = false;
  return m;
}

export function buildTape(): TapeParts {
  const lv = createTapeLevels();
  const ballAt: VecU = uniform(new THREE.Vector3(0, 2, -4.5));
  const handAt: VecU = uniform(new THREE.Vector3(0, 2, -4.5));
  const spin: Level = uniform(0);
  const netBall: Level = uniform(9);
  const netSway: Level = uniform(0);
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  let order = -20;
  const add = (geo: THREE.BufferGeometry, mat: THREE.MeshBasicNodeMaterial): THREE.Mesh => {
    geos.push(geo);
    mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = order++;
    mesh.frustumCulled = false; // the shader moves the vertices
    group.add(mesh);
    return mesh;
  };
  const place = (move: (p: V) => V, mat: THREE.MeshBasicNodeMaterial): void => {
    mat.positionNode = flatten(move(positionGeometry as unknown as V), lv.m3) as never;
  };
  const slideZ = lv.m1.oneMinus().mul(-TAPE.slide);
  const court = (p: V): V => p.add(vec3(0, 0, slideZ)) as V;
  const vcol = (): V => grade(vertexColor().rgb as unknown as V, lv);

  // ---- Floor: one quad, painted by the ray through each fragment onto the floor plane --------------------------
  {
    // From 0.2 m in front of the eye out to 100 m; x is wide enough that the sides never show before the fade.
    const geo = new THREE.PlaneGeometry(300, 100).rotateX(-Math.PI / 2).translate(0, FLOOR_Y, TAPE.eye.z - TAPE.minAhead - 50);
    const mat = baseMaterial();
    const final = flatten(positionGeometry as unknown as V, lv.m3);
    mat.positionNode = final as never;
    const seen = varying(final) as unknown as V;
    const dir = seen.sub(EYE);
    const hit = EYE.add(dir.mul(float(FLOOR_Y - TAPE.eye.y).div(dir.y))) as V;
    const x = hit.x;
    const u = hit.z.add(-BASELINE_Z).add(lv.m1.oneMinus().mul(TAPE.slide));
    const d = length(hit.sub(EYE));
    const w = d.mul(0.004).add(0.045);
    const soft = d.mul(0.006).add(0.02);
    const line = (dist: F): F => float(1).sub(smoothstep(w, w.add(soft), abs(dist))) as F;
    const ax = abs(x);
    const inCourt = float(1).sub(smoothstep(COURT.halfWidth, COURT.halfWidth + 0.04, ax)).mul(smoothstep(-0.04, 0.0, u));
    const lane = float(1).sub(step(COURT.freeThrow, u)).mul(float(1).sub(step(COURT.laneHalf, ax))).mul(step(0, u));
    const arcC = u.sub(COURT.arcCentre);
    const arc = line(length(vec2(x, arcC)).sub(COURT.arcRadius)).mul(step(0, arcC));
    const arcSide = line(ax.sub(COURT.arcStraightHalf)).mul(float(1).sub(step(0, arcC))).mul(step(0, u));
    const ring = (cz: number): F => line(length(vec2(x, u.sub(cz))).sub(COURT.circle)) as F;
    const marks = max(
      max(line(u).mul(inCourt), line(ax.sub(COURT.halfWidth)).mul(step(0, u))),
      max(
        max(line(ax.sub(COURT.laneHalf)).mul(float(1).sub(step(COURT.freeThrow, u))).mul(step(0, u)), line(u.sub(COURT.freeThrow)).mul(float(1).sub(step(COURT.laneHalf, ax)))),
        max(max(arc, arcSide), max(ring(COURT.freeThrow), max(line(u.sub(COURT.halfCourt)).mul(inCourt), ring(COURT.halfCourt)))),
      ),
    );
    const wood = mix(lin(L.tape.woodOut), lin(L.tape.wood), inCourt);
    const painted = mix(wood, lin(L.tape.paint), lane.mul(0.85));
    const colour = mix(painted, lin(L.tape.line), min(marks, 1));
    const fade = float(1).sub(smoothstep(L.tape.fade[0], L.tape.fade[1], d));
    mat.colorNode = grade(colour as V, lv).mul(fade) as never;
    add(geo, mat);
  }

  // ---- The stanchion behind the glass: pole, padded base and the arm that holds the board -------------------------------
  {
    const mat = baseMaterial();
    place(court, mat);
    mat.colorNode = vcol() as never;
    const poleZ = BASELINE_Z - 0.6;
    const topY = HOOP.boardBottom + 0.35;
    add(
      merged([
        paint(new THREE.CylinderGeometry(0.1, 0.12, topY - FLOOR_Y, 14).translate(0, (topY + FLOOR_Y) / 2, poleZ), L.tape.pole, flatTop),
        paint(new THREE.BoxGeometry(0.5, 0.35, 0.5).translate(0, FLOOR_Y + 0.175, poleZ), 0x20232b, flatTop),
        paint(new THREE.BoxGeometry(0.12, 0.12, HOOP.glassZ - poleZ - 0.02).translate(0, topY - 0.06, (poleZ + HOOP.glassZ - 0.02) / 2), L.tape.pole, flatTop),
      ]),
      mat,
    );
  }
  // ---- The glass: the backboard's pane ------------------------------------------------------------------------------------
  const boardY = HOOP.boardBottom + HOOP.boardHeight / 2;
  {
    const mat = baseMaterial();
    place(court, mat);
    mat.colorNode = grade(lin(L.tape.glass), lv) as never;
    mat.opacityNode = float(L.tape.glassAlpha) as never;
    add(new THREE.PlaneGeometry(HOOP.boardWidth, HOOP.boardHeight).translate(0, boardY, HOOP.glassZ), mat);
  }
  // ---- Board frame, the square, the rim and its bracket ------------------------------------------------------------------
  {
    const mat = baseMaterial();
    place(court, mat);
    mat.colorNode = vcol() as never;
    const t = 0.04;
    const w = HOOP.boardWidth;
    const h = HOOP.boardHeight;
    const z = HOOP.glassZ + 0.012;
    const bar = (bw: number, bh: number, x: number, y: number, hex: number): THREE.BufferGeometry => paint(new THREE.BoxGeometry(bw, bh, 0.024).translate(x, boardY + y, z), hex);
    // The inner square: 0.59 x 0.45, its bottom edge at rim height.
    const sqW = 0.59;
    const sqH = 0.45;
    const sqY = HOOP.rimY - boardY + sqH / 2;
    const rim = new THREE.TorusGeometry(HOOP.rimRadius, 0.0125, 8, 40).rotateX(Math.PI / 2).translate(RIM_CENTRE.x, RIM_CENTRE.y, RIM_CENTRE.z);
    const sq = L.tape.square;
    add(
      merged([
        bar(w, t, 0, h / 2 - t / 2, L.tape.frame),
        bar(w, t, 0, -h / 2 + t / 2, L.tape.frame),
        bar(t, h, -w / 2 + t / 2, 0, L.tape.frame),
        bar(t, h, w / 2 - t / 2, 0, L.tape.frame),
        bar(sqW, t * 0.7, 0, sqY - sqH / 2, sq),
        bar(sqW, t * 0.7, 0, sqY + sqH / 2, sq),
        bar(t * 0.7, sqH, -sqW / 2, sqY, sq),
        bar(t * 0.7, sqH, sqW / 2, sqY, sq),
        paint(new THREE.BoxGeometry(0.2, 0.03, HOOP.rimOut).translate(0, RIM_CENTRE.y, HOOP.glassZ + HOOP.rimOut / 2), L.tape.rim),
        paint(rim, L.tape.rim),
      ]),
      mat,
    );
  }
  // ---- The net: a cone of diamonds hanging from the rim. Its back half is drawn before the ball, its front half after. ----
  const netGeo = new THREE.CylinderGeometry(HOOP.rimRadius - 0.01, 0.105, HOOP.netLength, 48, 24, true).translate(0, -HOOP.netLength / 2, 0);
  const netMaterial = (side: THREE.Side): THREE.MeshBasicNodeMaterial => {
    const mat = baseMaterial();
    mat.side = side;
    const net = (p: V): V => {
      const depth = p.y.negate(); // 0 at the rim, 0.4 at the bottom
      const r = length(vec2(p.x, p.z)).max(0.001);
      const hold = smoothstep(0, 0.1, depth); // the top ring stays on the rim
      const inside = smoothstep(-0.05, 0.12, netBall); // the ball is in the net
      const near = exp(depth.sub(netBall).div(0.13).pow(2).negate());
      const push = near.mul(inside).mul(hold).mul(0.055);
      const grow = r.add(push).div(r);
      const lower = depth.div(HOOP.netLength);
      const sway = netSway.mul(lower.mul(lower));
      return vec3(p.x.mul(grow).add(sway), p.y, p.z.mul(grow).add(sway.mul(0.4))).add(vec3(RIM_CENTRE.x, RIM_CENTRE.y, RIM_CENTRE.z)) as V;
    };
    mat.positionNode = flatten(court(net(positionGeometry as unknown as V)), lv.m3) as never;
    const a = uv().x.mul(16).add(uv().y.mul(3.2));
    const b = uv().x.mul(16).sub(uv().y.mul(3.2));
    const strand = (q: F): F => float(1).sub(smoothstep(0.035, 0.1, abs(fract(q.add(0.5)).sub(0.5)))) as F;
    mat.colorNode = grade(lin(L.tape.net), lv) as never;
    mat.opacityNode = max(strand(a as F), strand(b as F)).mul(0.92) as never;
    return mat;
  };
  add(netGeo, netMaterial(THREE.BackSide));

  // ---- The ball: panels and seams from its own coordinates, so the picture matches before and after flattening --------
  {
    const mat = baseMaterial();
    mat.side = THREE.FrontSide;
    mat.positionNode = flatten(positionGeometry.add(ballAt) as unknown as V, lv.m3) as never;
    const local = positionGeometry as unknown as V;
    const n = normalize(local);
    const c = cos(spin);
    const s = sin(spin);
    const q = vec3(local.x, local.y.mul(c).sub(local.z.mul(s)), local.y.mul(s).add(local.z.mul(c))).div(HOOP.ballRadius);
    const d = min(min(abs(q.y), abs(q.x)), abs(q.z.add(q.x).mul(0.7071)));
    const line = float(1).sub(smoothstep(0.05, 0.1, d));
    const shade = float(0.5).add(float(0.5).mul(max(dot(n, normalize(vec3(-0.3, 0.8, 0.5))), 0)));
    const skin = mix(lin(L.tape.ball), lin(L.tape.seam), line);
    mat.colorNode = grade(skin.mul(shade) as V, lv) as never;
    add(new THREE.SphereGeometry(HOOP.ballRadius, 40, 28), mat);
  }
  // ---- The right hand and forearm: a smooth shape under the ball, here only for the layup -----------------------------------
  {
    const mat = baseMaterial();
    mat.positionNode = flatten(positionGeometry.add(handAt) as unknown as V, lv.m3) as never;
    mat.colorNode = vcol() as never;
    add(handGeometry(), mat);
  }
  add(netGeo, netMaterial(THREE.FrontSide));

  return {
    group,
    levels: lv,
    setPose(pose) {
      ballAt.value.set(pose.ball.x, pose.ball.y, pose.ball.z);
      handAt.value.set(pose.hand.x, pose.hand.y, pose.hand.z);
      spin.value = pose.spin;
      netBall.value = pose.netBall;
      netSway.value = pose.netSway;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/** A right hand holding a ball from underneath and behind, and its forearm going back and down. The origin is the ball's middle. */
function handGeometry(): THREE.BufferGeometry {
  const skin = L.tape.hand;
  const parts: THREE.BufferGeometry[] = [];
  const dir = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).normalize();
  const capsule = (radius: number, len: number, base: THREE.Vector3, d: THREE.Vector3): THREE.BufferGeometry => {
    const g = new THREE.CapsuleGeometry(radius, len, 4, 10);
    const half = (len + radius * 2) / 2;
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
    g.translate(base.x + d.x * half, base.y + d.y * half, base.z + d.z * half);
    return paint(g, skin, topLit);
  };
  parts.push(paint(new THREE.SphereGeometry(1, 14, 10).scale(0.047, 0.016, 0.052).translate(0.005, -0.128, 0.045), skin, topLit));
  const fingers: [number, number, number][] = [
    [-0.032, 0.06, -0.15],
    [-0.011, 0.075, -0.05],
    [0.011, 0.07, 0.05],
    [0.032, 0.055, 0.15],
  ];
  for (const [x, len, splay] of fingers) parts.push(capsule(0.0105, len, new THREE.Vector3(x, -0.125, 0), dir(splay, 0.55, -1)));
  parts.push(capsule(0.012, 0.05, new THREE.Vector3(-0.05, -0.115, 0.05), dir(-0.7, 0.55, -0.9)));
  const profile = [new THREE.Vector2(0.026, 0), new THREE.Vector2(0.028, 0.05), new THREE.Vector2(0.036, 0.3), new THREE.Vector2(0.046, 0.7), new THREE.Vector2(0.05, 1.0), new THREE.Vector2(0, 1.0)];
  const fore = new THREE.LatheGeometry(profile, 14);
  fore.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir(0.43, -0.86, 0.27)));
  fore.translate(0, -0.135, 0.09);
  parts.push(paint(fore, skin, topLit));
  return merged(parts);
}
