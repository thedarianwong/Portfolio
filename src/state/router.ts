// Maps every non-transient state to a URL and back (FR-6, FR-7, FR-8). Static pages are the truth:
// a route is known only if the content lists it. No reloads, no SPA fallback.
import type { Category, HallContent, HallMachine, HallState, Mode, RoomId } from '../types';

export type RouteSource = Pick<HallContent, 'exhibits' | 'palettes' | 'routes'>;

const CATEGORIES: readonly Category[] = ['real-consumers', 'data', 'software'];

const COURT: HallState = { name: 'court' };
const FRONT_DOOR: HallState = { name: 'frontDoor' };

/** Drops query, hash and a trailing slash. '/' stays '/'. */
export function normalizePath(path: string): string {
  const bare = path.split('#')[0]?.split('?')[0] ?? '';
  const trimmed = bare.length > 1 ? bare.replace(/\/+$/, '') : bare;
  return trimmed === '' ? '/' : trimmed;
}

export function pathFor(state: HallState): string {
  switch (state.name) {
    case 'frontDoor':
    case 'reveal':
      return '/';
    case 'court':
      return '/court';
    case 'walkIn':
      return `/${state.room}`;
    case 'room':
      return state.category === undefined ? `/${state.room}` : `/${state.room}/${state.category}`;
    case 'exhibit':
      return `/${state.room}/${state.id}`;
  }
}

function roomIn(name: string | undefined, content: RouteSource): RoomId | null {
  if (name === undefined || name === 'court') return null;
  return Object.prototype.hasOwnProperty.call(content.palettes, name) ? (name as RoomId) : null;
}

/** The state a URL lands on, never a walk-in (FR-7). Null for an unknown or wrong-room path. */
export function stateFor(path: string, mode: Mode, content: RouteSource): HallState | null {
  const p = normalizePath(path);
  if (!content.routes().includes(p)) return null;
  if (p === '/') return mode === 'simple' ? COURT : FRONT_DOOR;
  if (p === '/court') return COURT;

  const parts = p.slice(1).split('/');
  if (parts.length > 2) return null;
  const room = roomIn(parts[0], content);
  if (room === null) return null;
  const leaf = parts[1];
  if (leaf === undefined) return { name: 'room', room };

  const exhibit = content.exhibits.find((e) => e.id === leaf);
  if (exhibit !== undefined) return exhibit.room === room ? { name: 'exhibit', room, id: leaf } : null;
  if (room === 'projects' && (CATEGORIES as readonly string[]).includes(leaf)) {
    return { name: 'room', room, category: leaf as Category };
  }
  return null;
}

export interface RouterDeps {
  machine: HallMachine;
  content: HallContent;
}

/** Wires clicks, popstate, history and document.title to the machine. Returns a stop function. */
export function startRouter({ machine, content }: RouterDeps): () => void {
  let popping = false;

  const currentPath = () => normalizePath(window.location.pathname);

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest('a[href]');
    if (!(link instanceof HTMLAnchorElement)) return;
    if ((link.target !== '' && link.target !== '_self') || link.hasAttribute('download')) return;

    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    // In-page anchors, such as the skip link, stay native.
    if (url.hash !== '' && normalizePath(url.pathname) === currentPath()) return;
    const path = normalizePath(url.pathname);
    if (!content.routes().includes(path)) return;

    event.preventDefault();
    const destination = stateFor(path, 'motion', content);
    if (machine.state().name === 'court' && destination?.name === 'room' && destination.category === undefined) {
      machine.send({ type: 'PICK', target: { kind: 'room', room: destination.room } });
    } else {
      machine.send({ type: 'NAVIGATE', path });
    }
  };

  const onPop = () => {
    popping = true;
    try {
      machine.send({ type: 'NAVIGATE', path: currentPath() });
    } finally {
      popping = false;
    }
  };

  const unsubscribe = machine.subscribe((next) => {
    const path = pathFor(next);
    // On popstate the address bar is already right; never write to it.
    if (!popping && currentPath() !== path) {
      // "In this room" pushed an entry of its own (so Back can close it). Leaving it for a page replaces that entry, so
      // the history holds the room once, not twice.
      const fromList = (window.history.state as { hallPop?: string } | null)?.hallPop === 'list';
      if (fromList) window.history.replaceState({}, '', path);
      else window.history.pushState({}, '', path);
    }
    void content.page(path).then((page) => {
      if (page !== null && pathFor(machine.state()) === path) document.title = page.title;
    });
  });

  document.addEventListener('click', onClick);
  window.addEventListener('popstate', onPop);
  return () => {
    unsubscribe();
    document.removeEventListener('click', onClick);
    window.removeEventListener('popstate', onPop);
  };
}
