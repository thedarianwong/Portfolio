// The Locker room's logo files: small, square-ish pictures that stay inside the per-room budget.
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(__dirname, '../../public/assets/work');
const FILES = ['bci.png', 'translink.png', 'worksafebc.png', 'vancity.png', 'mssc.png', 'surge.svg'];

describe('logo files', () => {
  it('each is 20 KB or less, and the six together fit the 120 KB logo budget', () => {
    let total = 0;
    for (const f of FILES) {
      const size = statSync(join(DIR, f)).size;
      expect(size, f).toBeLessThanOrEqual(20 * 1024);
      total += size;
    }
    expect(total).toBeLessThanOrEqual(120 * 1024);
  });
  it('pngs are 512 px or less on both sides', () => {
    for (const f of FILES.filter((x) => x.endsWith('.png'))) {
      const b = readFileSync(join(DIR, f));
      expect(b.subarray(1, 4).toString(), f).toBe('PNG');
      expect(b.readUInt32BE(16), f).toBeLessThanOrEqual(512);
      expect(b.readUInt32BE(20), f).toBeLessThanOrEqual(512);
    }
  });
  it('the Surge logo is a white disc with the bolt in #3B4DB0 in a 440 square', () => {
    const svg = readFileSync(join(DIR, 'surge.svg'), 'utf8');
    expect(svg).toContain('viewBox="0 0 440 440"');
    expect(svg).toContain('<circle cx="220" cy="219" r="152" fill="#fff"/>');
    expect(svg).toContain('points="229,97 268,163 219,197 268,264 190,326 210,242 178,232"');
    expect(svg).toContain('#3B4DB0');
  });
});
