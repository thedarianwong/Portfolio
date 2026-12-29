// @vitest-environment happy-dom
// Keyboard focus must never fall to the body (review of M4-3): four places where it did.
import { afterEach, beforeEach, describe, expect, it, vi, beforeAll } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import type { HallMachine, Mode, ScreenRect } from '../../src/types';
import { mountUi } from '../../src/ui/index';
import { createFixtureContent, prerenderShell } from './fixtures';
import { preloadLazyChunks } from './lazyChunks';

const content = createFixtureContent();
const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
};
const RECTS: ScreenRect[] = [
  { x: 560, y: 300, width: 100, height: 140 },
  { x: 430, y: 310, width: 100, height: 130 },
  { x: 690, y: 310, width: 100, height: 130 },
];

interface Rig {
  machine: HallMachine;
  ui: ReturnType<typeof mountUi>;
  stop(): void;
}
let rig: Rig | null = null;

async function setup(route: string, mode: Mode = 'motion'): Promise<Rig> {
  window.history.replaceState({}, '', route);
  document.documentElement.removeAttribute('data-mode');
  prerenderShell(route);
  Object.defineProperty(document.documentElement, 'clientWidth', { value: 1280, configurable: true });
  Object.defineProperty(document.documentElement, 'clientHeight', { value: 800, configurable: true });
  const bus = createBus();
  const machine = createMachine({ content, mode, path: route, bus });
  const ui = mountUi({ bus, machine, content, mode });
  const stop = startRouter({ machine, content });
  await flush();
  rig = { machine, ui, stop: () => (stop(), ui.destroy()) };
  return rig;
}
const labels = () => document.querySelector<HTMLElement>('.frame-labels');
const frameLinks = () => [...document.querySelectorAll<HTMLAnchorElement>('.frame-label a')];

beforeEach(() => {
  sessionStorage.clear();
});
afterEach(() => {
  rig?.stop();
  rig = null;
  document.body.innerHTML = '';
});

beforeAll(async () => {
  await preloadLazyChunks();
});

describe('focus is never lost', () => {
  it('1. a room with no walk-in keeps the Hall menu button, and Skip is for the Walk of Fame only', async () => {
    const { machine } = await setup('/court');
    machine.send({ type: 'PICK', target: { kind: 'room', room: 'work' } });
    await flush();
    expect(document.activeElement?.classList.contains('jumbo-btn')).toBe(true);
    expect(document.documentElement.dataset['walk']).toBeUndefined();
    rig?.stop();
    const second = await setup('/court');
    second.machine.send({ type: 'PICK', target: { kind: 'room', room: 'projects' } });
    await flush();
    expect(document.activeElement?.classList.contains('skip-court')).toBe(true);
    expect(document.documentElement.dataset['walk']).toBe('on');
  });

  it('2. closing the vault shows the frame names before focus goes back to one of them', async () => {
    const { machine, ui } = await setup('/projects');
    ui.placeFrameLabels(RECTS);
    await flush();
    const link = frameLinks()[0]!;
    link.focus();
    machine.send({ type: 'PICK', target: { kind: 'category', category: 'data' } });
    await flush();
    expect(labels()?.hidden).toBe(true);
    const seen: boolean[] = [];
    const real = link.focus.bind(link);
    link.focus = (o?: FocusOptions) => {
      seen.push(Boolean(labels()?.hidden ?? true));
      real(o);
    };
    document.querySelector<HTMLButtonElement>('.panel-close')?.click();
    await flush();
    expect(seen).toEqual([false]);
    expect(labels()?.hidden).toBe(false);
    expect(document.activeElement).toBe(link);
  });

  it('3. a deep link to /projects leaves focus alone; after a walk-in the first name takes it', async () => {
    const { ui } = await setup('/projects');
    ui.placeFrameLabels(RECTS);
    await flush();
    expect(frameLinks()).toHaveLength(3);
    expect(frameLinks().includes(document.activeElement as HTMLAnchorElement)).toBe(false);
    rig?.stop();
    const walked = await setup('/court');
    walked.machine.send({ type: 'PICK', target: { kind: 'room', room: 'projects' } });
    await flush();
    walked.machine.send({ type: 'SKIP' });
    await flush();
    walked.ui.placeFrameLabels(RECTS);
    await flush();
    expect(document.activeElement).toBe(frameLinks()[0]);
  });

  it('4. opening "In this room" hides the frame names, so Tab cannot reach them behind the panel', async () => {
    const { ui } = await setup('/projects');
    ui.placeFrameLabels(RECTS);
    await flush();
    expect(labels()?.hidden).toBe(false);
    document.querySelector<HTMLButtonElement>('.room-list-btn')?.click();
    await flush();
    expect(document.querySelector('main#simple')?.hasAttribute('hidden')).toBe(false);
    expect(labels()?.hidden).toBe(true);
    document.querySelector<HTMLButtonElement>('.panel-close')?.click();
    await flush();
    expect(labels()?.hidden).toBe(false);
  });
});

describe('the walk-in sound stops when the visitor leaves the room', () => {
  it('tells the sound to stop when going from the Walk of Fame back to the court', async () => {
    const bus = createBus();
    const beats: string[] = [];
    bus.on('walkin:beat', (b) => beats.push(b.beat));
    window.history.replaceState({}, '', '/projects');
    prerenderShell('/projects');
    const machine = createMachine({ content, mode: 'motion', path: '/projects', bus });
    const ui = mountUi({ bus, machine, content, mode: 'motion' });
    await flush();
    machine.send({ type: 'BACK' });
    await flush();
    expect(beats).toContain('interrupted');
    ui.destroy();
  });
});

void vi;
