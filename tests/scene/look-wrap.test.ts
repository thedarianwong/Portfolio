// A look-clock phase wraps at 2 pi, so every shader use must be the phase times a whole number (plus fixed offsets): then the value
// just after a wrap equals the value just before it. A fractional multiple jumps at the wrap (the crowd skipped every 5.7 s).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { phaseOf } from '../../src/scene/look';

const FILES = ['courtBowl.ts', 'courtAudienceMesh.ts', 'lighting.ts'];
const src = (f: string): string => readFileSync(new URL(`../../src/scene/${f}`, import.meta.url), 'utf8');

describe('wrapped phases are used in whole multiples', () => {
  const uses: Array<{ file: string; name: string; k: number; text: string }> = [];
  for (const f of FILES) {
    for (const m of src(f).matchAll(/\b(swayPhase|twinklePhase|hazePhase)(?:\.mul\(([\d.]+)\))?/g)) {
      const next = src(f).slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 8);
      // Declarations and assignments (`const swayPhase = uniform`, `swayPhase.value =`, imports) are not uses.
      if (/^\s*(=|\.value|,|\s*\})/.test(next) && !m[2]) continue;
      if (next.startsWith('.value')) continue;
      uses.push({ file: f, name: m[1]!, k: m[2] ? Number(m[2]) : 1, text: m[0] });
    }
  }

  it('finds the court\'s uses', () => {
    expect(uses.filter((u) => u.name === 'swayPhase').length).toBeGreaterThanOrEqual(5);
    expect(uses.some((u) => u.name === 'twinklePhase')).toBe(true);
    expect(uses.some((u) => u.name === 'hazePhase')).toBe(true);
  });

  it.each(uses.map((u) => [`${u.file} ${u.text}`, u] as const))('%s: the value before a wrap equals the value after', (_n, u) => {
    expect(Number.isInteger(u.k), `${u.text} is not a whole multiple`).toBe(true);
    const speed = { swayPhase: 1.1, twinklePhase: 0.9, hazePhase: 0.35 }[u.name as 'swayPhase']!;
    // The clock instants either side of a wrap of the phase.
    const wrapAt = (2 * Math.PI) / speed;
    const before = phaseOf(wrapAt - 1e-6, speed);
    const after = phaseOf(wrapAt + 1e-6, speed);
    expect(before).toBeGreaterThan(6);
    expect(after).toBeLessThan(0.01);
    for (const off of [0, 0.7, 13.3, 41.9]) expect(Math.abs(Math.sin(before * u.k + off) - Math.sin(after * u.k + off))).toBeLessThan(1e-4);
  });
});
