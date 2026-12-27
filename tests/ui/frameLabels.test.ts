// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import type { ScreenRect } from '../../src/types';
import { FACE_INSET, createFrameLabels, faceBoxes } from '../../src/ui/frameLabels';
import { createSkip } from '../../src/ui/skip';
import { createFixtureContent } from './fixtures';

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

describe('faceBoxes', () => {
  it('insets each outer rect by the gold border and keeps the face inside it', () => {
    const outer = rect(400, 300, 120, 170);
    const [box] = faceBoxes([outer], { width: 1280, height: 800 });
    expect(box!.left).toBeCloseTo(400 + 120 * FACE_INSET.x);
    expect(box!.top).toBeCloseTo(300 + 170 * FACE_INSET.y);
    expect(box!.left + box!.width).toBeCloseTo(520 - 120 * FACE_INSET.x);
    expect(box!.top + box!.height).toBeCloseTo(470 - 170 * FACE_INSET.y);
    expect(box!.width).toBeLessThan(outer.width);
  });
  it('keeps every face on screen, even for frames that touch the edge', () => {
    const view = { width: 390, height: 844 };
    for (const b of faceBoxes([rect(-20, 300, 98, 135), rect(160, 300, 98, 135), rect(330, 780, 98, 135)], view)) {
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.top).toBeGreaterThanOrEqual(0);
      expect(b.left + b.width).toBeLessThanOrEqual(view.width);
      expect(b.top + b.height).toBeLessThanOrEqual(view.height);
    }
  });
  it('gives the real side frames a face wide enough for "Consumers" at 14 px', () => {
    // Real sizes from the scene: about 90x125 at 1280x800 and 98x135 at 390x844.
    const [desktop] = faceBoxes([rect(466, 330, 90, 125)], { width: 1280, height: 800 });
    const [phone] = faceBoxes([rect(14, 340, 98, 135)], { width: 390, height: 844 });
    expect(desktop!.width).toBeGreaterThan(70);
    expect(phone!.width).toBeGreaterThan(78);
  });
});

describe('createFrameLabels', () => {
  let stage: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="hall-stage"></div>';
    stage = document.querySelector('#hall-stage') as HTMLElement;
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1280, configurable: true });
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 800, configurable: true });
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('shows a heading and three links named from the page list, left to right', async () => {
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP);
    await flush();
    const links = [...stage.querySelectorAll<HTMLAnchorElement>('.frame-label a')];
    expect(links.map((a) => a.textContent)).toEqual(['Data', 'Real Consumers', 'Software']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/projects/data',
      '/projects/real-consumers',
      '/projects/software',
    ]);
    expect(stage.querySelector('.frame-heading')?.textContent).toBe('Walk of Fame');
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
  it('lays each link over its frame face and writes the name in a span', async () => {
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP);
    await flush();
    const items = [...stage.querySelectorAll<HTMLElement>('.frame-label')];
    expect(items).toHaveLength(3);
    for (const li of items) {
      expect(li.querySelector('a > span.frame-name')).not.toBeNull();
      expect(parseInt(li.style.width)).toBeGreaterThan(0);
    }
    // Data (the left frame, outer x 400) is first.
    expect(items[0]!.querySelector('.frame-name')?.textContent).toBe('Data');
    expect(parseInt(items[0]!.style.left)).toBe(Math.round(400 + 130 * FACE_INSET.x));
  });
  it('hands the mouse on to the canvas, so the 3D frame keeps its hover glow', async () => {
    const canvas = document.createElement('canvas');
    stage.append(canvas);
    const seen: Array<[string, number | undefined]> = [];
    canvas.addEventListener('pointermove', (e) => seen.push(['move', e.clientX]));
    canvas.addEventListener('pointerleave', () => seen.push(['leave', undefined]));
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP);
    await flush();
    const link = stage.querySelector('.frame-label a') as HTMLElement;
    link.dispatchEvent(new MouseEvent('pointermove', { clientX: 430, clientY: 400 }));
    link.dispatchEvent(new MouseEvent('pointerleave'));
    expect(seen).toEqual([
      ['move', 430],
      ['leave', undefined],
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
  it('reads "Skip to the Walk of Fame" and returns to the court wording afterwards', () => {
    document.body.innerHTML = '';
    const content = createFixtureContent();
    const machine = createMachine({ content, mode: 'motion', path: '/court', bus: createBus() });
    const skip = createSkip(machine);
    skip.sync({ name: 'walkIn', room: 'projects' }, 'motion');
    expect(skip.el.hidden).toBe(false);
    expect(skip.el.textContent).toBe('Skip to the Walk of Fame');
    expect(skip.el.getAttribute('href')).toBe('/projects');
    skip.sync({ name: 'reveal' }, 'motion');
    expect(skip.el.textContent).toBe('Skip to the court');
    skip.sync({ name: 'court' }, 'motion');
    expect(skip.el.hidden).toBe(true);
    skip.sync({ name: 'walkIn', room: 'projects' }, 'simple');
    expect(skip.el.hidden).toBe(true);
    skip.destroy();
  });
});
