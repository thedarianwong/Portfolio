// @vitest-environment happy-dom
// Shoot Around links (M5-B2): one invisible link per interest over its sign, named for it, in the arc's order from the
// visitor to the hoop, with the two-tone focus ring; a sign opens /personal/<id>.
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import { startRouter } from '../../src/state/router';
import { mountUi } from '../../src/ui/index';
import { arcOrder, linkBoxes } from '../../src/ui/roomLabels';
import { FIXTURE_EXHIBITS, createFixtureContent, prerenderShell } from './fixtures';
import { preloadLazyChunks } from './lazyChunks';

const content = createFixtureContent();
const css = readFileSync('src/ui/hall.css', 'utf8');
const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
};
const INTERESTS = FIXTURE_EXHIBITS.filter((e) => e.room === 'personal');
/** Seven signs alternating left and right of the arc, each higher and smaller than the one before: the arc seen from the visitor. */
const rects = INTERESTS.map((e, i) => ({ id: e.id, rect: { x: i % 2 === 0 ? 40 + i * 6 : 250 - i * 6, y: 640 - i * 78, width: 100 - i * 6, height: 70 - i * 4 } }));

let teardown: (() => void) | null = null;
beforeAll(async () => {
  await preloadLazyChunks();
});
afterEach(() => teardown?.());

async function setup() {
  Object.defineProperty(document.documentElement, 'clientWidth', { value: 390, configurable: true });
  Object.defineProperty(document.documentElement, 'clientHeight', { value: 844, configurable: true });
  window.history.replaceState({}, '', '/personal');
  document.documentElement.removeAttribute('data-mode');
  prerenderShell('/personal');
  const bus = createBus();
  const machine = createMachine({ content, mode: 'motion', path: '/personal', bus });
  const ui = mountUi({ bus, machine, content, mode: 'motion', walkRooms: ['personal'], onTurn: () => undefined });
  const router = startRouter({ machine, content });
  teardown = () => {
    router();
    ui.destroy();
  };
  await flush();
  return { ui, machine };
}

describe('Shoot Around links', () => {
  it('seven interests, in Darian\'s order', () => {
    expect(INTERESTS.map((e) => e.title)).toEqual([
      'Basketball',
      'Badminton',
      'Volleyball',
      'Photography & Videography',
      'Building Projects & Coding',
      'Stock Market',
      'Shows & Anime',
    ]);
    expect(arcOrder(FIXTURE_EXHIBITS)).toEqual(INTERESTS.map((e) => e.id));
  });

  it('one link per interest with its name, in the arc order whatever order the signs arrive in', async () => {
    const { ui } = await setup();
    ui.placeRoomLabels([...rects].reverse());
    await flush();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.room-labels a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(INTERESTS.map((e) => `/personal/${e.id}`));
    expect(links.map((a) => a.textContent)).toEqual(INTERESTS.map((e) => e.title));
    expect(document.querySelector('.room-labels nav')?.getAttribute('aria-label')).toBe('Exhibits');
  });

  it('every link is 44 px each way where the neighbours leave room, and none overlaps another', async () => {
    const boxes = linkBoxes(rects.map((r) => r.rect), { width: 390, height: 844 });
    expect(boxes).toHaveLength(7);
    for (const [i, a] of boxes.entries()) {
      expect(a.height, `link ${i} height`).toBeGreaterThanOrEqual(44);
      expect(a.width, `link ${i} width`).toBeGreaterThanOrEqual(44);
      for (const b of boxes.slice(i + 1)) {
        const apart = a.left + a.width <= b.left || b.left + b.width <= a.left || a.top + a.height <= b.top || b.top + b.height <= a.top;
        expect(apart).toBe(true);
      }
    }
  });

  it('a link has the two-tone focus ring over any background', () => {
    expect(css).toMatch(/\.room-label a:focus-visible \{[^}]*outline: 3px solid #ffffff[^}]*box-shadow: 0 0 0 6px #000000/);
  });

  it('a click on a sign opens its interest through the router', async () => {
    const { ui, machine } = await setup();
    ui.placeRoomLabels(rects);
    await flush();
    const link = document.querySelectorAll<HTMLAnchorElement>('.room-labels a')[3]!;
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    await flush();
    expect(machine.state()).toEqual({ name: 'exhibit', room: 'personal', id: 'photography-videography' });
  });

  it('after a walk-in the first link, the interest nearest the visitor, takes focus', async () => {
    const { ui, machine } = await setup();
    machine.send({ type: 'NAVIGATE', path: '/court' });
    machine.send({ type: 'PICK', target: { kind: 'spot', id: 'ball' } });
    machine.send({ type: 'TIMELINE_END' });
    await flush();
    ui.placeRoomLabels(rects);
    await flush();
    expect(document.activeElement).toBe(document.querySelector('.room-labels a'));
    expect(document.activeElement?.getAttribute('href')).toBe('/personal/basketball');
  });
});
