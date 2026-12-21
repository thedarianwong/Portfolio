import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const dir = join(process.cwd(), process.env.HALL_OUT_DIR ?? 'dist-e2e');

test('code split: entry + modulepreload gz <= 200 KB, no WebGPURenderer, no marked', () => {
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  const files = new Set<string>();
  for (const m of html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)) files.add(m[1]!);
  for (const m of html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)) files.add(m[1]!);
  expect(files.size).toBeGreaterThan(0);
  let gz = 0;
  for (const f of files) {
    const p = join(dir, f);
    expect(existsSync(p)).toBe(true);
    const buf = readFileSync(p);
    gz += gzipSync(buf).length;
    const text = buf.toString('utf8');
    expect(text, f).not.toContain('WebGPURenderer');
    expect(text, f).not.toMatch(/marked\.parse|\bmarked\b\s*\(|class\s+\w*Lexer|Marked\b/);
  }
  console.log(`eager gz bytes: ${gz}`);
  expect(gz).toBeLessThanOrEqual(200 * 1024);
});
