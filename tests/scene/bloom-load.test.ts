// The bloom chunk: only a tier that draws bloom fetches it, and a failed or stalled download never holds the scene up.
import { describe, expect, it, vi } from 'vitest';
import { loadBloom } from '../../src/scene/bloomLoad';

describe('loadBloom', () => {
  it('a tier without bloom never starts the import and resolves at once', async () => {
    const importer = vi.fn(() => Promise.resolve('bloom'));
    const b = loadBloom(false, importer);
    expect(b.started).toBe(false);
    expect(await b.ready).toBeNull();
    expect(importer).not.toHaveBeenCalled();
  });
  it('a chunk that arrives is returned', async () => {
    expect(await loadBloom(true, () => Promise.resolve('bloom')).ready).toBe('bloom');
  });
  it('a failed download gives null, not a rejection', async () => {
    expect(await loadBloom(true, () => Promise.reject(new Error('offline'))).ready).toBeNull();
  });
  it('a stalled download is given up after the wait, and a late arrival is still kept', async () => {
    vi.useFakeTimers();
    let arrive: (v: string) => void = () => {};
    const b = loadBloom(true, () => new Promise<string>((r) => (arrive = r)), 1500);
    let got: string | null | undefined;
    void b.ready.then((v) => (got = v));
    await vi.advanceTimersByTimeAsync(1499);
    expect(got).toBeUndefined();
    await vi.advanceTimersByTimeAsync(2);
    expect(got).toBeNull();
    arrive('late');
    expect(await b.late).toBe('late');
    vi.useRealTimers();
  });
});
