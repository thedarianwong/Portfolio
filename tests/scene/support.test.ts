import { describe, expect, it } from 'vitest';
import { probeSupport } from '../../src/scene/support';

const canvas = (ctx: unknown) => ({ getContext: () => ctx });

describe('probeSupport', () => {
  it('is true with a WebGPU adapter', async () =>
    expect(await probeSupport({ gpu: { requestAdapter: async () => ({}) }, createCanvas: () => canvas(null) })).toBe(true));
  it('falls back to WebGL 2 when there is no adapter', async () =>
    expect(await probeSupport({ gpu: { requestAdapter: async () => null }, createCanvas: () => canvas({}) })).toBe(true));
  it('is false with neither', async () =>
    expect(await probeSupport({ createCanvas: () => canvas(null) })).toBe(false));
  it('never throws', async () =>
    expect(
      await probeSupport({
        gpu: { requestAdapter: async () => { throw new Error('x'); } },
        createCanvas: () => { throw new Error('y'); },
      }),
    ).toBe(false));
});

describe('probeSupport options', () => {
  it('webglOnly ignores WebGPU', async () =>
    expect(await probeSupport({ gpu: { requestAdapter: async () => ({}) }, createCanvas: () => canvas(null) }, true)).toBe(false));
  it('releases the probe context', async () => {
    let lost = 0;
    const gl = { getExtension: () => ({ loseContext: () => void lost++ }) };
    expect(await probeSupport({ createCanvas: () => canvas(gl) })).toBe(true);
    expect(lost).toBe(1);
  });
});
