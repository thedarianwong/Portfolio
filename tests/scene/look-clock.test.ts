// The court's idle motion follows the look clock (setLookTime), which holds under reduced motion, pause and seek. TSL `time` runs on
// its own and would not hold, so the court's files must not read it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f: string): string => readFileSync(new URL(`../../src/scene/${f}`, import.meta.url), 'utf8');

describe('court idle motion uses the look clock', () => {
  for (const f of ['courtAudienceMesh.ts', 'courtBowl.ts', 'lighting.ts', 'arena.ts']) {
    it(`${f} does not import TSL time`, () => {
      const imports = [...read(f).matchAll(/import\s*\{([^}]*)\}\s*from\s*'three\/tsl'/g)].flatMap((m) => (m[1] ?? '').split(',').map((x) => x.trim()));
      expect(imports).not.toContain('time');
    });
  }
  it('the audience sways from the shared sway phase', () => {
    expect(read('courtAudienceMesh.ts')).toMatch(/swayPhase/);
  });
});
