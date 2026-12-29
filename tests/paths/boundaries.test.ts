// src/paths imports only src/types and gsap (the harness is dev-only), never eases without a curve,
// and only director.ts touches the scene camera.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(__dirname, '../../src/paths');
const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
const read = (f: string): string => readFileSync(join(dir, f), 'utf8');

describe('src/paths boundaries', () => {
  it('production modules import only ../types, gsap and their own files', () => {
    expect(files).toEqual(expect.arrayContaining(['damp.ts', 'director.ts', 'frontdoor.ts', 'reveal.ts', 'index.ts', 'harness.ts']));
    for (const f of files.filter((x) => x !== 'harness.ts')) {
      for (const m of read(f).matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
        const spec = m[1] as string;
        expect(spec === '../types' || spec === 'gsap' || spec.startsWith('./'), `${f} imports ${spec}`).toBe(true);
      }
    }
    expect(read('index.ts')).not.toMatch(/harness/);
  });

  it("no 'none' or linear easing anywhere in src/paths", () => {
    for (const f of files) {
      expect(read(f), f).not.toMatch(/ease:\s*['"]none['"]/);
      expect(read(f), f).not.toMatch(/linear/i);
    }
  });

  it('an even pace is only ever a clock for the scene: the flashes and the ball', () => {
    for (const f of files) expect(read(f).match(/power0/g) ?? [], f).toHaveLength(f === 'tuning.ts' ? 1 : 0);
    expect(read('tuning.ts').match(/.*\bCLOCK\b.*/g)).toEqual(["const CLOCK = 'power0';", '      flashes: { ease: CLOCK },', '    ball: { ease: CLOCK },']);
  });

  it('setCameraPose is called only in director.ts; no window listeners', () => {
    for (const f of files) {
      if (f !== 'director.ts') expect(read(f), f).not.toMatch(/\.setCameraPose\(/);
      expect(read(f), f).not.toMatch(/window\.addEventListener/);
    }
  });
});
