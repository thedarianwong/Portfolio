import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Exhibit, Palettes, RoomId, Status } from '../types';
import { EXHIBITS } from './exhibits';
import { PALETTES } from './palettes';
import { CATEGORIES, ROOM_IDS, STATUS_BY_ROOM, STATUSES, validateExhibits } from './schema';

function exhibit(over: Partial<Exhibit> = {}): Exhibit {
  return {
    id: 'fixture',
    room: 'projects',
    year: '2026',
    title: 'Fixture',
    oneLine: 'A fixture.',
    links: {},
    seeAlso: [],
    highlights: [],
    ...over,
  };
}

describe('status list', () => {
  it('has the 11 PRD statuses in PRD order', () => {
    expect(STATUSES).toEqual([
      'Concept',
      'Brainstorm',
      'Scoped',
      'Planning',
      'Study',
      'Shipped',
      'Live',
      'Current',
      'Past',
      'Graduated',
      'Transferred',
    ]);
  });

  it('gives each room the statuses from the PRD "Used in" column', () => {
    expect(STATUS_BY_ROOM.projects).toEqual(['Concept', 'Brainstorm', 'Scoped', 'Planning', 'Shipped', 'Live']);
    expect(STATUS_BY_ROOM.research).toEqual(['Study', 'Live']);
    expect(STATUS_BY_ROOM.work).toEqual(['Current', 'Past']);
    expect(STATUS_BY_ROOM.education).toEqual(['Graduated', 'Transferred']);
    expect(STATUS_BY_ROOM.personal).toEqual([]);
    expect(STATUS_BY_ROOM.press).toEqual([]);
  });
});

describe('validateExhibits', () => {
  it('accepts the real exhibits', () => {
    expect(EXHIBITS).toHaveLength(26);
    expect(validateExhibits(EXHIBITS)).toEqual([]);
  });

  it('accepts built-with and result when they are non-empty text, and leaves them out when absent', () => {
    expect(validateExhibits([exhibit({ builtWith: 'TypeScript', result: 'Live' })])).toEqual([]);
    expect(validateExhibits([exhibit()])).toEqual([]);
  });

  it('rejects built-with or result that is empty or not text', () => {
    expect(validateExhibits([exhibit({ builtWith: '  ' })])).toEqual([
      'exhibit "fixture": builtWith must be a non-empty string when present',
    ]);
    expect(validateExhibits([exhibit({ result: '' })])).toEqual([
      'exhibit "fixture": result must be a non-empty string when present',
    ]);
    expect(validateExhibits([exhibit({ result: 42 as unknown as string })])).toEqual([
      'exhibit "fixture": result must be a non-empty string when present',
    ]);
  });

  it('accepts an education exhibit with no status', () => {
    expect(validateExhibits([exhibit({ id: 'plain', room: 'education' })])).toEqual([]);
  });

  it('rejects an id that is not kebab-case', () => {
    const errors = validateExhibits([exhibit({ id: 'Bad_Id' })]);
    expect(errors).toEqual(['exhibit "Bad_Id": id must be kebab-case']);
  });

  it('rejects a duplicate id', () => {
    const errors = validateExhibits([exhibit({ id: 'same' }), exhibit({ id: 'same' })]);
    expect(errors).toContain('exhibit "same": duplicate id');
  });

  it('rejects an id equal to a category slug', () => {
    const errors = validateExhibits([exhibit({ id: 'data' })]);
    expect(errors).toContain('exhibit "data": id equals a category slug');
  });

  it('rejects a status outside the status list', () => {
    const errors = validateExhibits([exhibit({ status: 'Legend' as Status })]);
    expect(errors.some((m) => m.includes('"Legend" is not in the status list'))).toBe(true);
  });

  it('rejects a status that the room does not use', () => {
    const errors = validateExhibits([exhibit({ room: 'work', wall: 'work', status: 'Live' })]);
    expect(errors).toContain('exhibit "fixture": status "Live" is not used in room "work"');
  });

  it('rejects a category outside projects', () => {
    const errors = validateExhibits([exhibit({ room: 'research', category: 'data' })]);
    expect(errors).toContain('exhibit "fixture": category is only allowed on projects');
  });

  it('rejects an unknown category on projects', () => {
    const errors = validateExhibits([exhibit({ category: 'games' as (typeof CATEGORIES)[number] })]);
    expect(errors).toContain('exhibit "fixture": unknown category "games"');
  });

  it('rejects a wall outside work', () => {
    const errors = validateExhibits([exhibit({ wall: 'work' })]);
    expect(errors).toContain('exhibit "fixture": wall is only allowed on work');
  });

  it('rejects captain outside work', () => {
    const errors = validateExhibits([exhibit({ room: 'research', captain: true })]);
    expect(errors).toContain('exhibit "fixture": captain is only allowed on work');
  });

  it('rejects captain when the wall is not captain', () => {
    const errors = validateExhibits([exhibit({ room: 'work', wall: 'work', captain: true })]);
    expect(errors).toContain('exhibit "fixture": captain is only allowed when wall is "captain"');
  });

  it('rejects a seeAlso target that does not exist', () => {
    const errors = validateExhibits([exhibit({ seeAlso: ['ghost'] })]);
    expect(errors).toContain('exhibit "fixture": seeAlso target "ghost" does not exist');
  });

  it('rejects a seeAlso link that does not link back', () => {
    const a = exhibit({ id: 'a', seeAlso: ['b'] });
    const b = exhibit({ id: 'b' });
    expect(validateExhibits([a, b])).toContain('exhibit "a": seeAlso target "b" does not link back');
  });

  it('accepts seeAlso links that go both ways', () => {
    const a = exhibit({ id: 'a', seeAlso: ['b'] });
    const b = exhibit({ id: 'b', seeAlso: ['a'] });
    expect(validateExhibits([a, b])).toEqual([]);
  });
});

describe('palettes', () => {
  // ADR-005 "Room palettes", copied as the expected values (replaces ADR-002's table).
  const expected: Record<RoomId | 'court', Omit<Palettes['court'], 'fogDensity'>> = {
    court: { field: '#2F86BE', accent: '#8CCBEA', keyLight: '#FFEBCB', rimLight: '#4FA3D6' },
    personal: { field: '#2F86BE', accent: '#8CCBEA', keyLight: '#FFEBCB', rimLight: '#4FA3D6' },
    education: { field: '#F3E3BF', accent: '#F5CF85', keyLight: '#FFE6BC', rimLight: '#4FA3D6' },
    projects: { field: '#E9B85C', accent: '#F5CF85', keyLight: '#FFE6BC', rimLight: '#4FA3D6' },
    work: { field: '#3F97CC', accent: '#8CCBEA', keyLight: '#FFDDAA', rimLight: '#4FA3D6' },
    research: { field: '#62BBDD', accent: '#A5DDF0', keyLight: '#DDF1FA', rimLight: '#4FA3D6' },
    press: { field: '#CFE8F3', accent: '#BFE3F2', keyLight: '#FFF1DA', rimLight: '#4FA3D6' },
  };

  function hue(hex: string): number {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d === 0) return 0;
    let h: number;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  }

  it('has a key for every room plus the court', () => {
    expect(Object.keys(PALETTES).sort()).toEqual([...ROOM_IDS, 'court'].sort());
  });

  it('matches the ADR-005 table exactly', () => {
    for (const [key, values] of Object.entries(expected)) {
      const p = PALETTES[key as keyof typeof PALETTES];
      expect(p).toMatchObject(values);
      expect(typeof p.fogDensity).toBe('number');
    }
  });

  it('uses only hex colours', () => {
    for (const p of Object.values(PALETTES)) {
      for (const c of [p.field, p.accent, p.keyLight]) expect(c).toMatch(/^#[0-9A-F]{6}$/i);
      if (p.rimLight !== null) expect(p.rimLight).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('has no hue between 70 and 190 degrees', () => {
    for (const p of Object.values(PALETTES)) {
      for (const c of [p.field, p.accent, p.keyLight, p.rimLight]) {
        if (c === null) continue;
        const h = hue(c);
        expect(h < 70 || h > 190, `${c} hue ${h.toFixed(0)}`).toBe(true);
      }
    }
  });
});

describe('short name', () => {
  it('is for the Locker Room only, and not empty', () => {
    expect(validateExhibits([exhibit({ id: 'a', room: 'work', shortName: 'SFU MSSC' })])).toEqual([]);
    expect(validateExhibits([exhibit({ id: 'a', room: 'work', shortName: ' ' })])).toEqual(['exhibit "a": shortName must not be empty']);
    expect(validateExhibits([exhibit({ id: 'a', room: 'research', shortName: 'A' })])).toEqual(['exhibit "a": shortName is only allowed on work']);
  });
});

describe('logo and jersey', () => {
  it('accepts a work exhibit with a logo file name and a #RRGGBB jersey', () => {
    expect(validateExhibits([exhibit({ id: 'a', room: 'work', logo: 'a.png', jersey: '#1A2B3C' })])).toEqual([]);
  });

  it('rejects a logo with a folder in it', () => {
    const errors = validateExhibits([exhibit({ id: 'a', room: 'work', logo: 'assets/a.png' })]);
    expect(errors).toEqual(['exhibit "a": logo must be a plain file name, e.g. "bci.png"']);
  });

  it('rejects a jersey that is not #RRGGBB', () => {
    expect(validateExhibits([exhibit({ id: 'a', room: 'work', jersey: 'purple' })])).toEqual([
      'exhibit "a": jersey must be #RRGGBB',
    ]);
  });

  it('allows logo and jersey only on work', () => {
    const errors = validateExhibits([exhibit({ id: 'a', room: 'education', logo: 'a.png', jersey: '#000000' })]);
    expect(errors).toEqual(['exhibit "a": logo is only allowed on work']);
  });

  it('accepts a #RRGGBB trim on work and rejects a bad trim or a trim outside work', () => {
    expect(validateExhibits([exhibit({ id: 'a', room: 'work', jersey: '#00365B', trim: '#1BA1B4' })])).toEqual([]);
    expect(validateExhibits([exhibit({ id: 'a', room: 'work', trim: 'white' })])).toEqual([
      'exhibit "a": trim must be #RRGGBB',
    ]);
    expect(validateExhibits([exhibit({ id: 'a', room: 'education', trim: '#FFFFFF' })])).toEqual([]);
    expect(validateExhibits([exhibit({ id: 'a', room: 'research', trim: '#FFFFFF', status: 'Live' })])).toEqual([
      'exhibit "a": trim is only allowed on work and education',
    ]);
  });

  it('allows lettering and number only on education, with their formats', () => {
    expect(validateExhibits([exhibit({ id: 'a', room: 'education', lettering: 'SFU', number: '26' })])).toEqual([]);
    expect(validateExhibits([exhibit({ id: 'a', room: 'education', lettering: 'S' })])).toEqual([
      'exhibit "a": lettering must be 2 to 5 capitals, e.g. "SFU"',
    ]);
    expect(validateExhibits([exhibit({ id: 'a', room: 'education', number: '123' })])).toEqual([
      'exhibit "a": number must be 1 or 2 digits, e.g. "26"',
    ]);
    expect(validateExhibits([exhibit({ id: 'a', room: 'work', number: '26' })])).toEqual([
      'exhibit "a": number is only allowed on education',
    ]);
  });

  it('locker dates read as Darian gave them (Third note, 2026-12-27)', () => {
    const years = Object.fromEntries(EXHIBITS.filter((e) => e.room === 'work').map((e) => [e.id, e.year]));
    expect(years).toMatchObject({
      bci: 'Sep 2026 - Present',
      vancity: 'May 2026 - Aug 2026',
      worksafebc: 'Jan 2025 - Dec 2025',
      translink: 'Jan 2024 - Sep 2024',
      'malaysia-singaporean-club': 'May 2024 - Apr 2025',
      'sfu-surge': 'Sep 2023 - Oct 2025',
    });
  });

  it('every named logo file exists in public/assets/work/', () => {
    for (const e of EXHIBITS) {
      if (e.logo === undefined) continue;
      expect(existsSync(join(process.cwd(), 'public', 'assets', 'work', e.logo)), `${e.id}: ${e.logo}`).toBe(true);
    }
  });
});
