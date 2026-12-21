// The only place state transitions happen (PRD "State machine"). `transition` is pure; `createMachine`
// adds the visited-rooms memory, the mode, subscribers and the bus events.
import type { EventBus, HallContent, HallEvent, HallMachine, HallState, Mode, RoomId } from '../types';
import { type RouteSource, stateFor } from './router';

export interface TransitionCtx {
  mode: Mode;
  /** Rooms whose walk-in has already played in this page load (FR-12). */
  visited: ReadonlySet<RoomId>;
  content: RouteSource;
}

const COURT: HallState = { name: 'court' };

/** What SET_MODE('simple') and a finished or skipped timeline turn the intro states into. */
function leaveIntro(state: HallState): HallState {
  switch (state.name) {
    case 'frontDoor':
    case 'reveal':
      return COURT;
    case 'walkIn':
      return { name: 'room', room: state.room };
    default:
      return state;
  }
}

function exhibitState(id: string, ctx: TransitionCtx): HallState | null {
  const exhibit = ctx.content.exhibits.find((e) => e.id === id);
  return exhibit === undefined ? null : { name: 'exhibit', room: exhibit.room, id };
}

export function transition(state: HallState, event: HallEvent, ctx: TransitionCtx): HallState {
  switch (event.type) {
    case 'SET_MODE':
      return event.mode === 'simple' ? leaveIntro(state) : state;

    case 'SKIP':
    case 'TIMELINE_END':
      return leaveIntro(state);

    case 'SHOT_MADE':
      return state.name === 'frontDoor' ? { name: 'reveal' } : state;

    case 'NAVIGATE':
      return stateFor(event.path, ctx.mode, ctx.content) ?? state;

    case 'BACK':
      return state.name === 'room' || state.name === 'exhibit' || state.name === 'walkIn' ? COURT : state;

    case 'OPEN':
      return state.name === 'room' || state.name === 'exhibit' ? (exhibitState(event.id, ctx) ?? state) : state;

    case 'CLOSE': {
      if (state.name === 'exhibit') {
        const category = ctx.content.exhibits.find((e) => e.id === state.id)?.category;
        return state.room === 'projects' && category !== undefined
          ? { name: 'room', room: state.room, category }
          : { name: 'room', room: state.room };
      }
      if (state.name === 'room') {
        return state.category === undefined ? COURT : { name: 'room', room: state.room };
      }
      return state;
    }

    case 'PICK': {
      const target = event.target;
      if (state.name === 'court') {
        if (target.kind === 'room') {
          return ctx.mode === 'simple' || ctx.visited.has(target.room)
            ? { name: 'room', room: target.room }
            : { name: 'walkIn', room: target.room };
        }
        if (target.kind === 'jersey') return exhibitState(target.id, ctx) ?? state;
        if (target.kind === 'spot') return { name: 'room', room: 'personal' };
        return state;
      }
      if (state.name === 'room' || state.name === 'exhibit') {
        if (target.kind === 'exhibit') return exhibitState(target.id, ctx) ?? state;
        if (target.kind === 'category' && state.name === 'room' && state.room === 'projects') {
          return { name: 'room', room: 'projects', category: target.category };
        }
      }
      return state;
    }
  }
}

function sameState(a: HallState, b: HallState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export interface MachineDeps {
  content: Pick<HallContent, 'exhibits' | 'palettes' | 'routes'>;
  mode: Mode;
  /** The URL path the page loaded at. */
  path: string;
  bus: Pick<EventBus, 'emit'>;
}

export function createMachine({ content, mode, path, bus }: MachineDeps): HallMachine {
  let currentMode = mode;
  const visited = new Set<RoomId>();
  const listeners = new Set<(next: HallState, prev: HallState) => void>();

  // An unknown path lands on the front door (motion) or the court (simple), never on a walk-in.
  let current: HallState = stateFor(path, mode, content) ?? (mode === 'simple' ? COURT : { name: 'frontDoor' });

  function announce(next: HallState, prev: HallState | null): void {
    if (next.name === 'room') {
      const sameRoom = prev !== null && (prev.name === 'room' || prev.name === 'exhibit') && prev.room === next.room;
      if (!sameRoom) {
        bus.emit('room:entered', { room: next.room, viaWalkIn: prev?.name === 'walkIn' && prev.room === next.room });
      }
      return;
    }
    if (next.name === 'exhibit') {
      const prevRoom = prev !== null && (prev.name === 'room' || prev.name === 'exhibit') ? prev.room : null;
      if (prevRoom !== next.room) bus.emit('room:entered', { room: next.room, viaWalkIn: false });
      if (prev === null || prev.name !== 'exhibit' || prev.id !== next.id) {
        bus.emit('exhibit:opened', { id: next.id });
      }
    }
  }

  announce(current, null);

  return {
    state: () => current,
    send(event) {
      const prev = current;
      const next = transition(prev, event, { mode: currentMode, visited, content });
      if (event.type === 'SET_MODE') currentMode = event.mode;
      if (sameState(prev, next)) return;
      if (next.name === 'walkIn') visited.add(next.room);
      current = next;
      announce(next, prev);
      for (const fn of [...listeners]) {
        try {
          fn(next, prev);
        } catch (error) {
          console.error('[hall] state subscriber threw', error);
        }
      }
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}
