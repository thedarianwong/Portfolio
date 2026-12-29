// Shader side of the reveal lighting: one float uniform per RevealLight and an output mask on each
// court material. A level change writes a uniform only; no material is rebuilt or recompiled.
import type * as THREE from 'three/webgpu';
import { float, max, output, positionWorld, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import type { RevealLight } from '../types';
import { HOUSE_BLEND, HOUSE_LIGHTS, REVEAL_LIGHTS, type RevealPart } from './reveal';

type FloatNode = ReturnType<typeof float>;
type Vec3Node = ReturnType<typeof vec3>;
export type LevelUniform = ReturnType<typeof uniform<'float'>>;
export type RevealUniforms = Record<RevealLight, LevelUniform>;

export function createRevealUniforms(): RevealUniforms {
  return Object.fromEntries(REVEAL_LIGHTS.map((l) => [l, uniform(1)])) as RevealUniforms;
}

/** Mirrors houseWeights() in reveal.ts. The court group sits at the world origin (layout.ts). */
const shootKeys = new WeakMap<RevealUniforms, LevelUniform>();
/** Shoot Around's one light, 0 at rest: a warm oval from the visitor's line to behind the front hoop shows the court in the dark. */
export function shootKeyOf(u: RevealUniforms): LevelUniform {
  let k = shootKeys.get(u);
  if (!k) shootKeys.set(u, (k = uniform(0) as LevelUniform));
  return k;
}
/** The oval is 7.2 m wide and runs from z = -2.0 to -14.4, soft at the edge, plus a faint glimmer everywhere so the arena has an outline. */
function shootPool(u: RevealUniforms): FloatNode {
  const x = positionWorld.x.div(3.6);
  const z = positionWorld.z.add(8.2).div(6.2);
  const d = x.mul(x).add(z.mul(z)).sqrt();
  const pool = float(1).sub(smoothstep(0.4, 1.0, d)).mul(0.92);
  return max(pool, float(0.05)).mul(shootKeyOf(u)) as FloatNode;
}

function houseMask(u: RevealUniforms): FloatNode {
  const sx = smoothstep(-HOUSE_BLEND, HOUSE_BLEND, positionWorld.x);
  const sz = smoothstep(-HOUSE_BLEND, HOUSE_BLEND, positionWorld.z);
  const [l1, l2, l3, l4] = HOUSE_LIGHTS.map((l) => u[l]) as [LevelUniform, LevelUniform, LevelUniform, LevelUniform];
  const one = float(1);
  const house = one.sub(sx).mul(one.sub(sz)).mul(l1)
    .add(sx.mul(one.sub(sz)).mul(l2))
    .add(sx.mul(sz).mul(l3))
    .add(one.sub(sx).mul(sz).mul(l4)) as FloatNode;
  return max(house, shootPool(u)) as FloatNode;
}

function maskNode(part: RevealPart, u: RevealUniforms): FloatNode | LevelUniform {
  if (part.kind === 'own') return float(1) as unknown as FloatNode;
  return part.kind === 'house' ? houseMask(u) : u[part.light];
}

type Masked = THREE.Material & { outputNode: unknown; userData: { revealPart?: RevealPart } };

/** Applies the part's mask (times `extra`, if given) to every node material under root that has none yet. */
export function tagReveal(root: THREE.Object3D, part: RevealPart, u: RevealUniforms, extra?: FloatNode, own?: Vec3Node): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Masked[];
    for (const m of mats) {
      if (!('outputNode' in m) || m.userData.revealPart) continue;
      m.userData.revealPart = part;
      const base = maskNode(part, u);
      // An extra mask (the tunnel strips) multiplies after the part's level; exactly 1 leaves the output as it was.
      const k = extra ? base.mul(extra) : base;
      // Lit colour, emissive and fog together: at 0 the part is black, at 1 it is untouched.
      // `own`: light the part makes itself, added after the mask (it follows its own level, not the part's).
      m.outputNode = vec4(own ? output.rgb.mul(k).add(own) : output.rgb.mul(k), output.a);
    }
  });
}
