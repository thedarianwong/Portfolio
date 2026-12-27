// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import type { ScreenRect } from '../../src/types';
import { FACE_INSET, createFrameLabels, faceBoxes, iconFor, layoutLabels } from '../../src/ui/frameLabels';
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
  it('lays the plaques in one clean row under the lowest frame', () => {
    const rects = [rect(588, 330, 105, 140), rect(466, 320, 104, 150), rect(710, 330, 104, 140)];
    const boxes = layoutLabels(rects, { width: 1280, height: 800 });
    expect(new Set(boxes.map((b) => b.top)).size).toBe(1);
    expect(new Set(boxes.map((b) => b.height)).size).toBe(1);
    expect(new Set(boxes.map((b) => Math.round(b.width))).size).toBe(1);
    expect(boxes[0]!.top).toBeGreaterThan(470);
    expect(boxes[0]!.height).toBeGreaterThanOrEqual(44);
    const view = { width: 390, height: 844 };
    for (const b of layoutLabels([rect(14, 340, 98, 135), rect(140, 330, 111, 145), rect(272, 340, 104, 135)], view)) {
      expect(b.left).toBeGreaterThanOrEqual(8 - 0.01);
      expect(b.left + b.width).toBeLessThanOrEqual(view.width - 8 + 0.01);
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
    labels.place(DESKTOP, true);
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
  it('makes one link per category: icon face, gap and plaque, named by the plaque', async () => {
    const labels = createFrameLabels({ stage, loadFrames: async () => FRAMES });
    labels.place(DESKTOP);
    await flush();
    const links = [...stage.querySelectorAll<HTMLAnchorElement>('.frame-label a')];
    expect(links).toHaveLength(3); // one Tab stop per category, not two
    for (const a of links) {
      expect(a.querySelector('.frame-face svg.frame-icon[aria-hidden="true"]')).not.toBeNull();
      expect(a.querySelector('.frame-plaque')?.textContent).toBe(a.textContent);
    }
    const first = links[0]!.closest('li') as HTMLElement;
    const face = links[0]!.querySelector('.frame-face') as HTMLElement;
    const plaque = links[0]!.querySelector('.frame-plaque') as HTMLElement;
    // Data is the left frame. The link's box runs from the face top to the plaque bottom, so the gap is tappable.
    expect(parseInt(first.style.top)).toBe(Math.round(330 + 170 * FACE_INSET.y));
    expect(parseInt(first.style.height)).toBeGreaterThanOrEqual(parseInt(face.style.height) + parseInt(plaque.style.height));
    expect(parseInt(plaque.style.height)).toBeGreaterThanOrEqual(44);
  });
  it('gives each category its own icon in one style, hidden from screen readers', () => {
    const svgs = ['/projects/real-consumers', '/projects/data', '/projects/software'].map(iconFor);
    expect(new Set(svgs).size).toBe(3);
    for (const svg of svgs) {
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain('viewBox="0 0 64 64"');
    }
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
    const plaque = link.querySelector('.frame-plaque') as HTMLElement;
    plaque.dispatchEvent(new MouseEvent('pointermove', { clientX: 1, clientY: 2, bubbles: true }));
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
