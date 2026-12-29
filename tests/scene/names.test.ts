// M5-D names: the site is "MyCareer", and "Hall of Fame" now names the projects room. Code must keep the two apart: no surface
// says "Walk of Fame", no word list is matched by the string 'Hall of Fame', and the press wall paints the site's name in capitals.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SITE_NAME } from '../../src/scene/names';
import { paintWall } from '../../src/scene/rooms/pressPaint';
import { ROOM_NAMES_FIXTURE } from './fixtures';

const here = new URL('../../src/scene/', import.meta.url).pathname;
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? (f === 'blender' ? [] : sources(p)) : p.endsWith('.ts') ? [p] : [];
  });
}
const code = (p: string): string => readFileSync(p, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

describe('the names on 3D surfaces', () => {
  it('the site is exactly MyCareer, the projects room is Hall of Fame, and they are two things', () => {
    expect(SITE_NAME).toBe('MyCareer');
    expect(ROOM_NAMES_FIXTURE.projects).toBe('Hall of Fame');
    expect(SITE_NAME).not.toBe(ROOM_NAMES_FIXTURE.projects);
  });

  it('no scene code says Walk of Fame, and none matches or defaults to the string Hall of Fame (the site name is SITE_NAME)', () => {
    for (const f of sources(here)) {
      const c = code(f);
      expect(c, f).not.toMatch(/Walk of Fame|WALK OF FAME/);
      expect(c, f).not.toMatch(/['"`]Hall of Fame['"`]|['"`]HALL OF FAME['"`]/);
    }
  });

  describe('the press wall', () => {
    afterEach(() => vi.unstubAllGlobals());
    it('paints DARIAN WONG and MYCAREER, nothing else', () => {
      const texts = new Set<string>();
      vi.stubGlobal('document', {
        createElement: () => {
          const ctx = new Proxy({ createLinearGradient: () => ({ addColorStop() {} }), fillText: (t: string) => texts.add(t) } as Record<string, unknown>, {
            get: (o, k: string) => (k in o ? o[k] : () => undefined),
            set: (o, k: string, v) => ((o[k] = v), true),
          });
          return { width: 0, height: 0, getContext: () => ctx };
        },
      });
      expect(paintWall('low', { width: 12, height: 4 })).not.toBeNull();
      expect([...texts].sort()).toEqual(['DARIAN WONG', 'MYCAREER']);
    });
  });
});
