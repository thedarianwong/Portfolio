// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, beforeAll } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import type { ScreenRect } from '../../src/types';
import { createFrameLabels, frameBoxes } from '../../src/ui/frameLabels';
import { createSkip } from '../../src/ui/skip';
import { createFixtureContent } from './fixtures';
import { preloadLazyChunks } from './lazyChunks';

const FRAMES = [
  { name: 'Real Consumers', href: '/projects/real-consumers' },
  { name: 'Data', href: '/projects/data' },
  { name: 'Software', href: '/projects/software' },
];
const flush = async () => {
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0));
};
const rect = (x: number, y: number, width: number, height: number): ScreenRect => ({ x, y, width, height });
// The order the lead passes: Real Consumers, Data, Software. On screen Data is left, Real Consumers centre.
const DESKTOP = [rect(560, 300, 160, 200), rect(400, 330, 130, 170), rect(750, 330, 130, 170)];

beforeAll(async () => {
  await preloadLazyChunks();
});

describe('frameBoxes', () => {
  it('puts each link exactly over its frame when the frame is big enough', () => {
    const [box] = frameBoxes([rect(400, 300, 120, 170)], { width: 1280, height: 800 });
    expect(box).toEqual({ left: 400, top: 300, width: 120, height: 170 });
  });
  it('grows a small frame to 44 px and keeps every box on screen', () => {
    const view = { width: 390, height: 844 };
    const [small] = frameBoxes([rect(100, 300, 30, 20)], view);
    expect(small!.width).toBe(44);
    expect(small!.height).toBe(44);
    for (const b of frameBoxes([rect(-20, 300, 98, 135), rect(160, 300, 98, 135), rect(330, 780, 98, 135)], view)) {
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.top).toBeGreaterThanOrEqual(0);
      expect(b.left + b.width).toBeLessThanOrEqual(view.width);
      expect(b.top + b.height).toBeLessThanOrEqual(view.height);
    }
  });
});

describe('createFrameLabels', () => {
  let stage: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<nav class="jumbotron"><a data-room="projects"><span class="sign">Hall of Fame</span></a></nav><div id="hall-stage"></div>';
    stage = document.querySelector('#hall-stage') as HTMLElement;
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1280, configurable: true });
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 800, configurable: true });
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('shows three links named from the page list, left to right, and no visible title over the room', async () => {
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP, true);
    await flush();
    const links = [...stage.querySelectorAll<HTMLAnchorElement>('.frame-label a')];
    expect(links.map((a) => a.textContent)).toEqual(['Data', 'Real Consumers', 'Software']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/projects/data',
      '/projects/real-consumers',
      '/projects/software',
    ]);
    // M5-D: the room menu names the room; nothing is drawn over the scene (the page's h1 stays for screen readers).
    expect(stage.querySelector('.frame-heading')).toBeNull();
    expect(stage.querySelector('p, h1, h2')).toBeNull();
    expect(document.activeElement).toBe(links[0]);
  });
  it('does not take focus from a control the visitor already chose', async () => {
    const other = document.createElement('button');
    document.body.append(other);
    other.focus();
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP);
    await flush();
    expect(document.activeElement).toBe(other);
  });
  it('makes one invisible link per category over its frame: no plaque, no icon, the name for screen readers', async () => {
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP);
    await flush();
    const links = [...stage.querySelectorAll<HTMLAnchorElement>('.frame-label a')];
    expect(links).toHaveLength(3); // one Tab stop per category
    expect(stage.querySelector('.frame-plaque, .frame-face, .frame-icon')).toBeNull();
    expect(links.map((a) => a.querySelector('.sr-only')?.textContent)).toEqual(['Data', 'Real Consumers', 'Software']);
    const first = links[0]!.closest('li') as HTMLElement;
    // Data is the left frame, and its link covers the whole frame.
    expect([first.style.left, first.style.top, first.style.width, first.style.height]).toEqual(['400px', '330px', '130px', '170px']);
  });
  it('hands the mouse on to the canvas at the frame, from any part of the link, so the 3D glow stays lit', async () => {
    const canvas = document.createElement('canvas');
    stage.append(canvas);
    const seen: Array<[string, number | undefined, number | undefined]> = [];
    canvas.addEventListener('pointermove', (e) => seen.push(['move', e.clientX, e.clientY]));
    canvas.addEventListener('pointerleave', () => seen.push(['leave', undefined, undefined]));
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP);
    await flush();
    const link = stage.querySelector('.frame-label a') as HTMLElement;
    const li = link.closest('li') as HTMLElement;
    link.querySelector('.sr-only')!.dispatchEvent(new MouseEvent('pointermove', { clientX: 1, clientY: 2, bubbles: true }));
    link.dispatchEvent(new MouseEvent('pointerleave'));
    expect(seen).toEqual([
      ['move', Number(li.dataset['fx']), Number(li.dataset['fy'])],
      ['leave', undefined, undefined],
    ]);
  });
  it('removes everything on null and hides while a panel covers the room', async () => {
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP);
    await flush();
    labels.setCovered(true);
    expect((stage.querySelector('.frame-labels') as HTMLElement).hidden).toBe(true);
    labels.setCovered(false);
    expect((stage.querySelector('.frame-labels') as HTMLElement).hidden).toBe(false);
    labels.place(null);
    expect(stage.querySelector('.frame-labels')).toBeNull();
  });
});

describe('skip link during a walk-in', () => {
  it('names the room as the page spells it, and returns to the court wording afterwards', () => {
    document.body.innerHTML = '<nav class="jumbotron"><a data-room="projects"><span class="sign">Hall of Fame</span></a><a data-room="education"><span class="sign">The Retirement</span></a></nav>';
    const content = createFixtureContent();
    const machine = createMachine({ content, mode: 'motion', path: '/court', bus: createBus() });
    const skip = createSkip(machine);
    skip.sync({ name: 'walkIn', room: 'projects' }, 'motion');
    expect(skip.el.hidden).toBe(false);
    expect(skip.el.textContent).toBe('Skip to Hall of Fame');
    expect(skip.el.getAttribute('href')).toBe('/projects');
    skip.sync({ name: 'walkIn', room: 'education' }, 'motion');
    expect(skip.el.textContent).toBe('Skip to The Retirement');
    expect(skip.el.getAttribute('href')).toBe('/education');
    skip.sync({ name: 'reveal' }, 'motion');
    expect(skip.el.textContent).toBe('Skip to the court');
    skip.sync({ name: 'court' }, 'motion');
    expect(skip.el.hidden).toBe(true);
    skip.sync({ name: 'walkIn', room: 'projects' }, 'simple');
    expect(skip.el.hidden).toBe(true);
    skip.destroy();
  });
});
