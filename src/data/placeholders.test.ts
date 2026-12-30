// Lists everything still marked as a placeholder, so nothing unfinished is missed before launch (M5-B2).
// It reports and never fails: placeholders are expected until Darian supplies the content.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CONTACT } from './contact';
import { EXHIBITS } from './exhibits';
import { PLACEHOLDER } from './schema';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function placeholderFields(value: unknown, path: string, out: string[]): void {
  if (value === PLACEHOLDER) out.push(path);
  else if (Array.isArray(value)) value.forEach((v, i) => placeholderFields(v, `${path}[${i}]`, out));
  else if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) placeholderFields(v, `${path}.${k}`, out);
  }
}

function listPlaceholders(): string[] {
  const out: string[] = [];
  for (const e of EXHIBITS) placeholderFields(e, `exhibit "${e.id}"`, out);
  for (const a of CONTACT.answers) {
    if (a.href === null) out.push(`contact answer "${a.id}": href is null (Darian supplies the link)`);
  }
  for (const file of readdirSync(join(root, 'content')).filter((f) => f.endsWith('.md')).sort()) {
    const text = readFileSync(join(root, 'content', file), 'utf8');
    const count = text.split(PLACEHOLDER).length - 1;
    if (count > 0) out.push(`content/${file}: ${count} placeholder${count === 1 ? '' : 's'}`);
  }
  return out;
}

describe('placeholders before launch', () => {
  it('lists every remaining placeholder (report only, never fails the build)', () => {
    const list = listPlaceholders();
    console.warn(`Placeholders still open (${list.length}):\n${list.map((p) => `  - ${p}`).join('\n')}`);
    expect(Array.isArray(list)).toBe(true);
  });

  it('finds the seven interests as placeholders', () => {
    const list = listPlaceholders();
    for (const id of ['basketball', 'badminton', 'volleyball', 'photography-videography', 'building-projects', 'stock-market', 'shows-and-anime']) {
      expect(list.some((p) => p.includes(`"${id}"`)), id).toBe(true);
    }
  });
});
