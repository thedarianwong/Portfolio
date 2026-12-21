// Capability probe (FR-19). No three import: runs before the renderer is constructed so three's own
// internal init promises never see a missing backend.
export interface SupportEnv {
  gpu?: { requestAdapter(): Promise<unknown> };
  createCanvas(): { getContext(id: string): unknown };
}

/** True when WebGPU yields an adapter or a throwaway canvas yields a WebGL 2 context. Never throws. */
export async function probeSupport(env: SupportEnv): Promise<boolean> {
  try {
    if (env.gpu && (await env.gpu.requestAdapter())) return true;
  } catch {
    // fall through to WebGL 2
  }
  try {
    return Boolean(env.createCanvas().getContext('webgl2'));
  } catch {
    return false;
  }
}

export function browserEnv(): SupportEnv {
  return {
    gpu: (navigator as Navigator & { gpu?: SupportEnv['gpu'] }).gpu,
    createCanvas: () => document.createElement('canvas'),
  };
}
