// Route list and route-to-room lookups. Pure data, no marked and no node: imports, so it can sit in the
// eager entry graph (content.ts routes()) while the page renderers load lazily (pages.ts).
import type { Category, Exhibit, RoomId } from '../types';
import { CATEGORIES, ROOM_IDS } from './schema';

export function roomPath(room: RoomId): string {
  return `/${room}`;
}

export function categoryPath(category: Category): string {
  return `/projects/${category}`;
}

export function exhibitPath(e: Exhibit): string {
  return `/${e.room}/${e.id}`;
}

/** Strips any query or hash, collapses an empty path to '/', and drops trailing slashes (except '/'). */
export function normaliseRoute(route: string): string {
  const path = route.split(/[?#]/)[0] ?? '';
  if (path === '' || path === '/') return '/';
  return path.replace(/\/+$/, '');
}

/** Every prerendered route, in build order: front door, court, rooms, frames, then exhibits. */
export function routes(exhibits: readonly Exhibit[]): string[] {
  return [
    '/',
    '/court',
    roomPath('projects'),
    ...CATEGORIES.map(categoryPath),
    ...ROOM_IDS.filter((room) => room !== 'projects').map(roomPath),
    ...exhibits.map(exhibitPath),
  ];
}
