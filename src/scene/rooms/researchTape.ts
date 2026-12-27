// The Film room's tape (M5): unlit, real geometry around a fixed eye. During `freeze` one shared vertex step flattens it
// along the eye's own lines of sight onto the screen (src/scene/tape.ts), so from that eye nothing changes.
// Every colour here is computed from the ray through the fragment or from vertex colours, never from the interpolated
// world position of a flattened triangle, so the frames before and after the switch match.
//   key = the floodlights: the tape's brightness. drape = the colour draining. spot:1 = one white flash on the glass
//   (a level that runs 0 to 1 flashes once and ends with none). move:1 = the court slides under the runner and the runner
//   closes. move:2 = ball and hands to the glass. move:3 = flat.
import * as THREE from 'three/webgpu';
import { abs, dot, float, length, max, min, mix, positionGeometry, select, sin, smoothstep, step, uniform, varying, vec2, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURT, FLAT_Z, FLOOR_Y, TAPE } from '../tape';
import { FILM_LOOK as L } from './researchLook';

type F = THREE.Node<'float'>;
type V = THREE.Node<'vec3'>;
type Level = ReturnType<typeof uniform<'float'>>;

export interface TapeLevels {
  key: Level;
  drape: Level;
  flash: Level;
  m1: Level;
  m2: Level;
  m3: Level;
}

export function createTapeLevels(): TapeLevels {
  return { key: uniform(0), drape: uniform(0), flash: uniform(0), m1: uniform(1), m2: uniform(1), m3: uniform(1) };
}

const EYE = vec3(TAPE.eye.x, TAPE.eye.y, TAPE.eye.z) as unknown as V;
const lin = (hex: number): V => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b) as unknown as V;
};

/** Slides the court's baseline from 12.6 m ahead of the eye (move 0) to the glass 1.6 m ahead (move 1). */
const BASELINE_Z = -5.5 - COURT.boardIn;
export const BOARD = { z: -5.5, y: 2.6, width: 1.8, height: 1.05 } as const;
export const PIN = { x: 0, y: 2.65, z: -5.38 } as const;
const CARRIER_HAND = { x: -0.75, y: 2.3, z: -5.05 } as const;
const CARRIER_CLOSE = 4.4;
const JUMP = 0.8;

export interface TapeParts {
  group: THREE.Group;
  levels: TapeLevels;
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

  // ---- The hoop's pole, behind the glass ----------------------------------------------------------------------
  {
    const mat = baseMaterial();
    place(court, mat);
    mat.colorNode = vcol() as never;
    add(paint(new THREE.BoxGeometry(0.26, 3.0, 0.26).translate(0, FLOOR_Y + 1.5, BASELINE_Z - 0.5), L.tape.pole, flatTop), mat);
  }
  // ---- The glass: the backboard's pane. room:spot:1 flashes it white. ------------------------------------------
  {
    const mat = baseMaterial();
    place(court, mat);
    // The flash is off once the tape is flat, so going back to the court never flashes.
    const flash = lv.flash.mul(float(1).sub(step(0.5, lv.m3)));
    mat.colorNode = grade(mix(lin(L.tape.glass), vec3(1, 1, 1), flash) as V, lv) as never;
    mat.opacityNode = flash.mul(0.75).add(L.tape.glassAlpha) as never;
    add(new THREE.PlaneGeometry(BOARD.width, BOARD.height).translate(0, BOARD.y, BOARD.z), mat);
  }
  // ---- Board frame, square and rim, in front of the glass --------------------------------------------------------
  {
    const mat = baseMaterial();
    place(court, mat);
    mat.colorNode = vcol() as never;
    const t = 0.035;
    const w = BOARD.width;
    const h = BOARD.height;
    const z = BOARD.z + 0.01;
    const bar = (bw: number, bh: number, x: number, y: number, hex: number): THREE.BufferGeometry => paint(new THREE.BoxGeometry(bw, bh, 0.02).translate(x, BOARD.y + y, z), hex);
    const rim = new THREE.TorusGeometry(0.23, 0.014, 6, 24).rotateX(Math.PI / 2).translate(0, BOARD.y - 0.45, BOARD.z + 0.15 + 0.23);
    add(
      merged([
        bar(w, t, 0, h / 2 - t / 2, L.tape.frame),
        bar(w, t, 0, -h / 2 + t / 2, L.tape.frame),
        bar(t, h, -w / 2 + t / 2, 0, L.tape.frame),
        bar(t, h, w / 2 - t / 2, 0, L.tape.frame),
        bar(0.59, t * 0.8, 0, -0.35 + 0.18, L.tape.frame),
        bar(0.59, t * 0.8, 0, -0.35 + 0.18 + 0.45, L.tape.frame),
        bar(t * 0.8, 0.45, -0.295, -0.35 + 0.18 + 0.225, L.tape.frame),
        bar(t * 0.8, 0.45, 0.295, -0.35 + 0.18 + 0.225, L.tape.frame),
        paint(rim, L.tape.rim),
      ]),
      mat,
    );
  }
  // ---- The runner ahead: a plain dark silhouette, closing; jumps near the glass -------------------------------------
  {
    const mat = baseMaterial();
    const closing = lv.m1.oneMinus().mul(-CARRIER_CLOSE);
    const jump = smoothstep(0.55, 1.0, lv.m1).mul(JUMP);
    const bob = abs(sin(lv.m1.mul(90))).mul(0.05).mul(float(1).sub(smoothstep(0.7, 1, lv.m1)));
    place((p) => p.add(vec3(0, jump.add(bob), closing)) as V, mat);
    mat.colorNode = vcol() as never;
    const c = L.tape.carrier;
    const body = (g: THREE.BufferGeometry): THREE.BufferGeometry => paint(g, c);
    const x = -0.9;
    const z = -5.05;
    const y0 = FLOOR_Y;
    add(
      merged([
        body(new THREE.BoxGeometry(0.16, 0.95, 0.16).translate(x - 0.12, y0 + 0.475, z)), // legs
        body(new THREE.BoxGeometry(0.16, 0.95, 0.16).translate(x + 0.12, y0 + 0.475, z)),
        body(new THREE.BoxGeometry(0.46, 0.66, 0.26).translate(x, y0 + 1.28, z)), // torso
        body(new THREE.SphereGeometry(0.12, 12, 8).translate(x, y0 + 1.76, z)), // head
        body(new THREE.BoxGeometry(0.11, 0.78, 0.11).translate(x + 0.18, y0 + 2.0, z)), // the arm up with the ball
        body(new THREE.BoxGeometry(0.11, 0.62, 0.11).translate(x - 0.3, y0 + 1.25, z)),
      ]),
      mat,
    );
  }
  // ---- The ball: from the runner's hand to the glass (move 2) -----------------------------------------------------
  {
    const mat = baseMaterial();
    const hand = vec3(CARRIER_HAND.x, smoothstep(0.55, 1.0, lv.m1).mul(JUMP).add(CARRIER_HAND.y), lv.m1.oneMinus().mul(-CARRIER_CLOSE).add(CARRIER_HAND.z));
    const pin = vec3(PIN.x, PIN.y, PIN.z);
    place((p) => p.add(mix(hand, pin, lv.m2)) as V, mat);
    mat.colorNode = vcol() as never;
    add(paint(new THREE.SphereGeometry(0.12, 16, 12), L.tape.ball, (n) => 0.55 + 0.45 * Math.max(0, n.y * 0.7 + n.z * 0.5 + 0.2)), mat);
  }
  // ---- Hands: they belong to the tape, so they stay on the glass in the pull-back -------------------------------------
  {
    const mat = baseMaterial();
    const away = lv.m2.oneMinus();
    place((p) => p.add(vec3(0, away.mul(-2.2), away.mul(0.9))) as V, mat);
    mat.colorNode = vcol() as never;
    const hand = (side: number): THREE.BufferGeometry[] => [
      paint(new THREE.BoxGeometry(0.2, 0.1, 0.2).translate(side * 0.2, PIN.y - 0.03, PIN.z + 0.09), L.tape.hand, topLit), // palm
      paint(new THREE.BoxGeometry(0.1, 0.09, 0.34).translate(side * 0.26, PIN.y - 0.1, PIN.z + 0.32), L.tape.hand, topLit), // wrist and forearm
    ];
    add(merged([...hand(-1), ...hand(1)]), mat);
  }

  return {
    group,
    levels: lv,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
