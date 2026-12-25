// The front-door chunk must stay tiny and Three-free (CLAUDE.md, m3-a-shot.md check 3 and 6).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(__dirname, '../../src/shot');
const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));

describe('src/shot boundaries', () => {
  it('imports only src/types and its own files', () => {
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const src = readFileSync(join(dir, f), 'utf8');
      for (const m of src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
        const spec = m[1] as string;
        expect(spec === '../types' || spec.startsWith('./'), `${f} imports ${spec}`).toBe(true);
      }
    }
  });
  it('has no gsap, no window.__hall, no canvas text and no plain-ramp easing', () => {
    for (const f of files) {
      const src = readFileSync(join(dir, f), 'utf8');
      expect(src, f).not.toMatch(/\bthree\b['/]|gsap|__hall|fillText|strokeText/);
      expect(src, f).not.toMatch(/'none'|linear/i);
    }
  });
});
