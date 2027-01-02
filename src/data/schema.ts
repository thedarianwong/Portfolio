// Runtime schema and validation for exhibits (PRD "Content model", FR-15). Types come from src/types.
import type { Category, Exhibit, RoomId, Status, Wall } from '../types';

/** Marker for any value the PRD does not give yet. Shown in the report and on the page. */
export const PLACEHOLDER = '[PLACEHOLDER]';

/** The 11 PRD statuses, in PRD order. */
export const STATUSES = [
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
] as const satisfies readonly Status[];

/** Places reached from the court, in PRD order. */
export const ROOM_IDS = ['projects', 'work', 'research', 'press', 'education', 'personal'] as const satisfies readonly RoomId[];

/** Hall of Fame frames (projects). */
export const CATEGORIES = ['real-consumers', 'data', 'software'] as const satisfies readonly Category[];

/** Locker Room walls. */
export const WALLS = ['work', 'captain'] as const satisfies readonly Wall[];

/** The name on the front door and on the arena's jumbotron (Darian 2026-12-27). Shown as HTML too. */
export const HALL_OF = 'Darian Wong';

/** The site's name (M5-D, approved 2026-12-28): page titles, the front door title and the line under HALL_OF. */
export const SITE_NAME = 'MyCareer';

/** Human names for the rooms, used by the prerender script and the court. */
export const ROOM_NAMES: Record<RoomId, string> = {
  projects: 'Hall of Fame',
  work: 'Locker Room',
  research: 'Film Study',
  education: 'The Retirement',
  personal: 'Shoot Around',
  press: 'Press Conference',
};

/** Short meaning under each jumbotron sign (PRD storyboard headings). */
export const ROOM_MEANINGS: Record<RoomId, string> = {
  projects: 'Projects',
  work: 'Work and Leadership',
  research: 'Research',
  education: 'Education',
  personal: 'Personal Interests',
  press: 'Contact',
};

/** Human names for the Hall of Fame frames. */
export const CATEGORY_NAMES: Record<Category, string> = {
  'real-consumers': 'Real Consumers',
  data: 'Data',
  software: 'Software',
};

/** Which statuses each room may show (PRD "Used in" column). Personal and press show none. */
export const STATUS_BY_ROOM: Record<RoomId, readonly Status[]> = {
  projects: ['Concept', 'Brainstorm', 'Scoped', 'Planning', 'Shipped', 'Live'],
  research: ['Study', 'Live'],
  work: ['Current', 'Past'],
  education: ['Graduated', 'Transferred'],
  personal: [],
  press: [],
};

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A file name only (no folder): the file lives in public/assets/work/. */
const LOGO_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(png|webp|svg|jpe?g)$/;
const HEX_COLOUR = /^#[0-9A-Fa-f]{6}$/;
/** The Retirement: the short name across the chest (2 to 5 capitals), and the big number under it (1 or 2 digits). */
const LETTERING = /^[A-Z]{2,5}$/;
const NUMBER = /^[0-9]{1,2}$/;

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

/**
 * Checks a list of exhibits against the content rules. Returns one message per problem; [] means valid.
 * Rules: unique kebab-case ids; no id equal to a category slug; status only from the room's list;
 * category only on projects; wall and captain only on work; captain only when wall is captain;
 * jersey and trim only on work and education; lettering and number only on education;
 * every seeAlso target exists and links back.
 */
export function validateExhibits(list: readonly Exhibit[]): string[] {
  const errors: string[] = [];
  const byId = new Map<string, Exhibit>();

  for (const e of list) {
    const where = `exhibit "${e.id}"`;
    if (!KEBAB.test(e.id)) {
      errors.push(`${where}: id must be kebab-case`);
    }
    if (byId.has(e.id)) {
      errors.push(`${where}: duplicate id`);
    } else {
      byId.set(e.id, e);
    }
    if ((CATEGORIES as readonly string[]).includes(e.id)) {
      errors.push(`${where}: id equals a category slug`);
    }
    if (!isOneOf(ROOM_IDS, e.room)) {
      errors.push(`${where}: unknown room "${String(e.room)}"`);
      continue;
    }
    if (e.year === '' && e.room !== 'personal') {
      errors.push(`${where}: year is required outside personal`);
    }
    if (e.status !== undefined) {
      if (!isOneOf(STATUSES, e.status)) {
        errors.push(`${where}: status "${String(e.status)}" is not in the status list`);
      } else if (!STATUS_BY_ROOM[e.room].includes(e.status)) {
        errors.push(`${where}: status "${e.status}" is not used in room "${e.room}"`);
      }
    }
    if (e.category !== undefined) {
      if (e.room !== 'projects') {
        errors.push(`${where}: category is only allowed on projects`);
      } else if (!isOneOf(CATEGORIES, e.category)) {
        errors.push(`${where}: unknown category "${String(e.category)}"`);
      }
    }
    if (e.wall !== undefined) {
      if (e.room !== 'work') {
        errors.push(`${where}: wall is only allowed on work`);
      } else if (!isOneOf(WALLS, e.wall)) {
        errors.push(`${where}: unknown wall "${String(e.wall)}"`);
      }
    }
    if (e.captain !== undefined) {
      if (e.room !== 'work') {
        errors.push(`${where}: captain is only allowed on work`);
      } else if (e.wall !== 'captain') {
        errors.push(`${where}: captain is only allowed when wall is "captain"`);
      }
    }
    if (e.logo !== undefined) {
      if (e.room !== 'work') {
        errors.push(`${where}: logo is only allowed on work`);
      } else if (!LOGO_FILE.test(e.logo)) {
        errors.push(`${where}: logo must be a plain file name, e.g. "bci.png"`);
      }
    }
    if (e.jersey !== undefined) {
      if (e.room !== 'work' && e.room !== 'education') {
        errors.push(`${where}: jersey is only allowed on work and education`);
      } else if (!HEX_COLOUR.test(e.jersey)) {
        errors.push(`${where}: jersey must be #RRGGBB`);
      }
    }
    if (e.trim !== undefined) {
      if (e.room !== 'work' && e.room !== 'education') {
        errors.push(`${where}: trim is only allowed on work and education`);
      } else if (!HEX_COLOUR.test(e.trim)) {
        errors.push(`${where}: trim must be #RRGGBB`);
      }
    }
    if (e.shortName !== undefined) {
      if (e.room !== 'work') errors.push(`${where}: shortName is only allowed on work`);
      else if (e.shortName.trim() === '') errors.push(`${where}: shortName must not be empty`);
    }
    if (e.lettering !== undefined) {
      if (e.room !== 'education') {
        errors.push(`${where}: lettering is only allowed on education`);
      } else if (!LETTERING.test(e.lettering)) {
        errors.push(`${where}: lettering must be 2 to 5 capitals, e.g. "SFU"`);
      }
    }
    for (const key of ['builtWith', 'result'] as const) {
      const value = e[key];
      if (value !== undefined && (typeof value !== 'string' || value.trim() === '')) {
        errors.push(`${where}: ${key} must be a non-empty string when present`);
      }
    }
    if (e.number !== undefined) {
      if (e.room !== 'education') {
        errors.push(`${where}: number is only allowed on education`);
      } else if (!NUMBER.test(e.number)) {
        errors.push(`${where}: number must be 1 or 2 digits, e.g. "26"`);
      }
    }
  }

  for (const e of list) {
    for (const target of e.seeAlso) {
      const other = byId.get(target);
      if (!other) {
        errors.push(`exhibit "${e.id}": seeAlso target "${target}" does not exist`);
      } else if (!other.seeAlso.includes(e.id)) {
        errors.push(`exhibit "${e.id}": seeAlso target "${target}" does not link back`);
      }
    }
  }

  return errors;
}

// Compile-time check: STATUSES is exactly the Status union from src/types (no missing, no extra).
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type AssertTrue<T extends true> = T;
export type StatusListMatchesContract = AssertTrue<Exact<(typeof STATUSES)[number], Status>>;
