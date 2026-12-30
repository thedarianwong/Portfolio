// The only place state transitions happen (PRD "State machine"). `transition` is pure; `createMachine`
// adds the mode, subscribers and the bus events.
import type { EventBus, HallContent, HallEvent, HallMachine, HallState, Mode } from '../types';
import { type RouteSource, stateFor } from './router';

export interface TransitionCtx {
  mode: Mode;
  content: RouteSource;
  /** A make or skip has happened in this page load: `/` no longer leads back to the front door. */
  introDone?: boolean;
}

const COURT: HallState = { name: 'court' };

/** The `spot` pick id of the ball on the standing court (Shoot Around). Every other spot is a sign: an interest's id. */
export const BALL_SPOT = 'ball';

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

    case 'NAVIGATE': {
      const target = stateFor(event.path, ctx.mode, ctx.content);
      // One make is enough per visit: back to `/` after the shot or the skip stays on the court.
      if (target?.name === 'frontDoor' && ctx.introDone === true) return COURT;
      return target ?? state;
    }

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
          // FR-12: in motion mode every pick plays the walk-in; simple mode has none.
          return ctx.mode === 'simple' ? { name: 'room', room: target.room } : { name: 'walkIn', room: target.room };
        }
        // The Retirement: a tap on a jersey plays the moment (simple mode has none: the page opens at once).
        if (target.kind === 'jersey') {
          return ctx.mode === 'simple' ? (exhibitState(target.id, ctx) ?? state) : { name: 'walkIn', room: 'education' };
        }
        if (target.kind === 'spot') {
          // Shoot Around (M5-B2): the ball on the court plays the moment; a sign opens its interest's page.
          if (target.id === BALL_SPOT) {
            return ctx.mode === 'simple' ? { name: 'room', room: 'personal' } : { name: 'walkIn', room: 'personal' };
          }
          return exhibitState(target.id, ctx) ?? state;
        }
        return state;
      }
      if (state.name === 'room' || state.name === 'exhibit') {
        // In the room a jersey is a link: it opens that jersey's page.
        if (target.kind === 'exhibit' || target.kind === 'jersey' || target.kind === 'spot') return exhibitState(target.id, ctx) ?? state;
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
  let introDone = false;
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
      const next = transition(prev, event, { mode: currentMode, content, introDone });
      if ((event.type === 'SHOT_MADE' || event.type === 'SKIP') && (prev.name === 'frontDoor' || prev.name === 'reveal')) {
        introDone = true;
      }
      if (event.type === 'SET_MODE') currentMode = event.mode;
      if (sameState(prev, next)) return;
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
