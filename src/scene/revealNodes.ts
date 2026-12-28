// Shader side of the reveal lighting: one float uniform per RevealLight and an output mask on each
// court material. A level change writes a uniform only; no material is rebuilt or recompiled.
import type * as THREE from 'three/webgpu';
import { float, output, positionWorld, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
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
function houseMask(u: RevealUniforms): FloatNode {
  const sx = smoothstep(-HOUSE_BLEND, HOUSE_BLEND, positionWorld.x);
  const sz = smoothstep(-HOUSE_BLEND, HOUSE_BLEND, positionWorld.z);
  const [l1, l2, l3, l4] = HOUSE_LIGHTS.map((l) => u[l]) as [LevelUniform, LevelUniform, LevelUniform, LevelUniform];
  const one = float(1);
  return one.sub(sx).mul(one.sub(sz)).mul(l1)
    .add(sx.mul(one.sub(sz)).mul(l2))
    .add(sx.mul(sz).mul(l3))
    .add(one.sub(sx).mul(sz).mul(l4)) as FloatNode;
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
