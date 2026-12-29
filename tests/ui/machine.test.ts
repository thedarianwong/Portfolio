import { describe, expect, it, vi } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import type { HallEvent, HallState, Mode, RoomId } from '../../src/types';
import { createFixtureContent } from './fixtures';

const content = createFixtureContent();

function make(path: string, mode: Mode = 'motion') {
  const bus = createBus();
  const rooms = vi.fn();
  const opened = vi.fn();
  bus.on('room:entered', rooms);
  bus.on('exhibit:opened', opened);
  const machine = createMachine({ content, mode, path, bus });
  const send = (...events: HallEvent[]) => events.forEach((e) => machine.send(e));
  return { machine, send, rooms, opened };
}

const pickRoom = (room: RoomId): HallEvent => ({ type: 'PICK', target: { kind: 'room', room } });

describe('initial state (FR-7)', () => {
  it('/ is the front door in motion mode and the court in simple mode', () => {
    expect(make('/').machine.state()).toEqual({ name: 'frontDoor' });
    expect(make('/', 'simple').machine.state()).toEqual({ name: 'court' });
  });

  it('no other route starts at the front door or a walk-in, in either mode', () => {
    for (const route of content.routes().filter((r) => r !== '/')) {
      for (const mode of ['motion', 'simple'] as const) {
        const name = make(route, mode).machine.state().name;
        expect(['frontDoor', 'reveal', 'walkIn'], `${route} ${mode}`).not.toContain(name);
      }
    }
  });

  it('an unknown path falls back to the front door or the court', () => {
    expect(make('/nope').machine.state().name).toBe('frontDoor');
    expect(make('/nope', 'simple').machine.state().name).toBe('court');
  });
});

describe('intro states', () => {
  it('SHOT_MADE then TIMELINE_END reaches the court', () => {
    const { machine, send } = make('/');
    send({ type: 'SHOT_MADE' });
    expect(machine.state().name).toBe('reveal');
    send({ type: 'TIMELINE_END' });
    expect(machine.state().name).toBe('court');
  });

  it('SKIP leaves the front door, the reveal and the walk-in', () => {
    const a = make('/');
    a.send({ type: 'SKIP' });
    expect(a.machine.state().name).toBe('court');
    const b = make('/');
    b.send({ type: 'SHOT_MADE' }, { type: 'SKIP' });
    expect(b.machine.state().name).toBe('court');
    const c = make('/court');
    c.send(pickRoom('research'), { type: 'SKIP' });
    expect(c.machine.state()).toEqual({ name: 'room', room: 'research' });
  });

  it('SET_MODE simple turns the three intro states into court, court and room', () => {
    const a = make('/');
    a.send({ type: 'SET_MODE', mode: 'simple' });
    expect(a.machine.state().name).toBe('court');
    const b = make('/');
    b.send({ type: 'SHOT_MADE' }, { type: 'SET_MODE', mode: 'simple' });
    expect(b.machine.state().name).toBe('court');
    const c = make('/court');
    c.send(pickRoom('work'), { type: 'SET_MODE', mode: 'simple' });
    expect(c.machine.state()).toEqual({ name: 'room', room: 'work' });
  });

  it('simple mode never enters a walk-in', () => {
    const { machine, send } = make('/court', 'simple');
    send(pickRoom('projects'));
    expect(machine.state()).toEqual({ name: 'room', room: 'projects' });
  });
});

describe('walk-ins (FR-12)', () => {
  it('plays on every pick of a room from the court', () => {
    const { machine, send, rooms } = make('/court');
    send(pickRoom('work'));
    expect(machine.state()).toEqual({ name: 'walkIn', room: 'work' });
    send({ type: 'TIMELINE_END' });
    expect(rooms).toHaveBeenLastCalledWith({ room: 'work', viaWalkIn: true });
    send({ type: 'BACK' }, pickRoom('work'));
    expect(machine.state()).toEqual({ name: 'walkIn', room: 'work' });
    send({ type: 'SKIP' }, { type: 'BACK' }, pickRoom('press'));
    expect(machine.state()).toEqual({ name: 'walkIn', room: 'press' });
  });

  it('a deep link or popstate never lands on a walk-in, even after one played', () => {
    const { machine, send } = make('/research');
    send({ type: 'BACK' }, pickRoom('research'));
    expect(machine.state().name).toBe('walkIn');
    send({ type: 'NAVIGATE', path: '/research' });
    expect(machine.state()).toEqual({ name: 'room', room: 'research' });
  });
});

describe('picking and closing', () => {
  it('a jersey from the court plays The Retirement; in the room it opens that jersey\'s page; the ball plays the Shoot Around and a sign opens its interest', () => {
    const a = make('/court');
    a.send({ type: 'PICK', target: { kind: 'jersey', id: 'sfu' } });
    expect(a.machine.state()).toEqual({ name: 'walkIn', room: 'education' });
    a.send({ type: 'TIMELINE_END' });
    expect(a.machine.state()).toEqual({ name: 'room', room: 'education' });
    a.send({ type: 'PICK', target: { kind: 'jersey', id: 'maktab-duli' } });
    expect(a.machine.state()).toEqual({ name: 'exhibit', room: 'education', id: 'maktab-duli' });
    // Simple mode is unchanged: no moment, the page opens at once.
    const simple = make('/court', 'simple');
    simple.send({ type: 'PICK', target: { kind: 'jersey', id: 'sfu' } });
    expect(simple.machine.state()).toEqual({ name: 'exhibit', room: 'education', id: 'sfu' });
    const b = make('/court');
    b.send({ type: 'PICK', target: { kind: 'spot', id: 'ball' } });
    expect(b.machine.state()).toEqual({ name: 'walkIn', room: 'personal' });
    b.send({ type: 'TIMELINE_END' });
    expect(b.machine.state()).toEqual({ name: 'room', room: 'personal' });
    // A sign is a spot named for its interest: it opens /personal/<id>, in the room or from the court.
    b.send({ type: 'PICK', target: { kind: 'spot', id: 'badminton' } });
    expect(b.machine.state()).toEqual({ name: 'exhibit', room: 'personal', id: 'badminton' });
    const c = make('/court');
    c.send({ type: 'PICK', target: { kind: 'spot', id: 'stock-market' } });
    expect(c.machine.state()).toEqual({ name: 'exhibit', room: 'personal', id: 'stock-market' });
    // Simple mode has no moment: the ball goes straight to the room. A spot that is no interest changes nothing.
    const simple2 = make('/court', 'simple');
    simple2.send({ type: 'PICK', target: { kind: 'spot', id: 'ball' } });
    expect(simple2.machine.state()).toEqual({ name: 'room', room: 'personal' });
    const d = make('/court');
    d.send({ type: 'PICK', target: { kind: 'spot', id: 'nothing' } });
    expect(d.machine.state()).toEqual({ name: 'court' });
  });

  it('category frames open a gallery and CLOSE returns to the Hall of Fame', () => {
    const { machine, send } = make('/projects');
    send({ type: 'PICK', target: { kind: 'category', category: 'data' } });
    expect(machine.state()).toEqual({ name: 'room', room: 'projects', category: 'data' });
    send({ type: 'CLOSE' });
    expect(machine.state()).toEqual({ name: 'room', room: 'projects' });
  });

  it('CLOSE from an exhibit returns to its room, with the category for projects', () => {
    const a = make('/projects/data');
    a.send({ type: 'OPEN', id: 'news-digest' }, { type: 'CLOSE' });
    expect(a.machine.state()).toEqual({ name: 'room', room: 'projects', category: 'data' });
    const b = make('/work');
    b.send({ type: 'PICK', target: { kind: 'exhibit', id: 'bci' } });
    expect(b.machine.state().name).toBe('exhibit');
    b.send({ type: 'CLOSE' });
    expect(b.machine.state()).toEqual({ name: 'room', room: 'work' });
  });

  it('an unknown exhibit id changes nothing; BACK goes to the court', () => {
    const { machine, send } = make('/work');
    const before = machine.state();
    send({ type: 'OPEN', id: 'ghost' });
    expect(machine.state()).toEqual(before);
    send({ type: 'BACK' });
    expect(machine.state().name).toBe('court');
  });

  it('NAVIGATE goes straight to the state and never plays a walk-in', () => {
    const { machine, send } = make('/court');
    send({ type: 'NAVIGATE', path: '/work/' });
    expect(machine.state()).toEqual({ name: 'room', room: 'work' });
    send({ type: 'NAVIGATE', path: '/work/factor-research' });
    expect(machine.state()).toEqual({ name: 'room', room: 'work' });
  });
});

describe('bus events (FR-25)', () => {
  it('emits room:entered and exhibit:opened once per entry', () => {
    const { send, rooms, opened } = make('/court');
    send(pickRoom('work'), { type: 'TIMELINE_END' });
    send({ type: 'OPEN', id: 'bci' }, { type: 'CLOSE' });
    expect(rooms).toHaveBeenCalledTimes(1);
    expect(opened).toHaveBeenCalledTimes(1);
    expect(opened).toHaveBeenCalledWith({ id: 'bci' });
  });

  it('a deep link to an exhibit announces its room and the exhibit', () => {
    const { rooms, opened } = make('/research/factor-research');
    expect(rooms).toHaveBeenCalledWith({ room: 'research', viaWalkIn: false });
    expect(opened).toHaveBeenCalledWith({ id: 'factor-research' });
  });

  it('notifies subscribers with next and previous, and unsubscribe works', () => {
    const { machine, send } = make('/court');
    const fn = vi.fn();
    const off = machine.subscribe(fn);
    send({ type: 'BACK' });
    expect(fn).not.toHaveBeenCalled();
    send(pickRoom('press'));
    expect(fn).toHaveBeenCalledWith({ name: 'walkIn', room: 'press' } satisfies HallState, { name: 'court' });
    off();
    send({ type: 'SKIP' });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('one make is enough per visit (Decision a)', () => {
  it('before any make or skip, NAVIGATE to / is the front door', () => {
    const { machine, send } = make('/court');
    send({ type: 'NAVIGATE', path: '/' });
    expect(machine.state()).toEqual({ name: 'frontDoor' });
  });

  it('after a make, / resolves to the court, in the reveal and after it', () => {
    const { machine, send } = make('/');
    send({ type: 'SHOT_MADE' });
    expect(machine.state().name).toBe('reveal');
    send({ type: 'NAVIGATE', path: '/' });
    expect(machine.state()).toEqual({ name: 'court' });
    send({ type: 'PICK', target: { kind: 'room', room: 'work' } }, { type: 'TIMELINE_END' }, { type: 'NAVIGATE', path: '/' });
    expect(machine.state()).toEqual({ name: 'court' });
  });

  it('after a skip, / resolves to the court; other routes are unaffected', () => {
    const { machine, send } = make('/');
    send({ type: 'SKIP' });
    send({ type: 'NAVIGATE', path: '/work' });
    expect(machine.state()).toEqual({ name: 'room', room: 'work' });
    send({ type: 'NAVIGATE', path: '/' });
    expect(machine.state()).toEqual({ name: 'court' });
  });

  it('a SKIP sent from the court does not count as having seen the front door', () => {
    const { machine, send } = make('/court');
    send({ type: 'SKIP' }, { type: 'NAVIGATE', path: '/' });
    expect(machine.state()).toEqual({ name: 'frontDoor' });
  });

  it('simple mode is unchanged: / is the court', () => {
    const { machine, send } = make('/court', 'simple');
    send({ type: 'NAVIGATE', path: '/' });
    expect(machine.state()).toEqual({ name: 'court' });
  });
});
