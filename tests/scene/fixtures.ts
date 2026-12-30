import type { Category, Exhibit, RoomId, Wall } from '../../src/types';

function ex(id: string, room: RoomId, extra: Partial<Exhibit> = {}): Exhibit {
  return { id, room, year: '2026', title: id, oneLine: '', links: {}, seeAlso: [], highlights: [], ...extra };
}

const proj = (id: string, category: Category): Exhibit => ex(id, 'projects', { category });
const locker = (id: string, wall: Wall): Exhibit => ex(id, 'work', { wall });

/** Counts: education 3, work 3 + captain 2, research 4, projects 3. */
export const FIXTURE_EXHIBITS: Exhibit[] = [
  proj('p-data', 'data'),
  proj('p-soft-1', 'software'),
  proj('p-soft-2', 'software'),
  locker('w-1', 'work'),
  locker('w-2', 'work'),
  locker('w-3', 'work'),
  locker('c-1', 'captain'),
  locker('c-2', 'captain'),
  ex('r-1', 'research'),
  ex('r-2', 'research'),
  ex('r-3', 'research'),
  ex('r-4', 'research'),
  ex('e-1', 'education'),
  ex('e-2', 'education'),
  ex('e-3', 'education'),
];

/** The room names as the approved spec spells them (M5-D). The site's own name is MyCareer; "Hall of Fame" now names the projects room. */
export const ROOM_NAMES_FIXTURE: Record<RoomId, string> = {
  projects: 'Hall of Fame',
  work: 'Locker Room',
  research: 'Film Study',
  education: 'The Retirement',
  personal: 'Shoot Around',
  press: 'Press Conference',
};
