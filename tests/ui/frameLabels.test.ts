// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBus } from '../../src/state/events';
import { createMachine } from '../../src/state/machine';
import type { ScreenRect } from '../../src/types';
import { createFrameLabels, layoutLabels } from '../../src/ui/frameLabels';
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
const PHONE = [rect(150, 360, 95, 125), rect(40, 380, 80, 105), rect(270, 380, 80, 105)];
const apart = (a: { left: number; width: number }, b: { left: number; width: number }) =>
  a.left + a.width <= b.left || b.left + b.width <= a.left;

describe('layoutLabels', () => {
  for (const [name, rects, view] of [
    ['1280x800', DESKTOP, { width: 1280, height: 800 }],
    ['390x844', PHONE, { width: 390, height: 844 }],
    ['frames at the very edges', [rect(-20, 300, 80, 100), rect(160, 300, 80, 100), rect(330, 300, 80, 100)], { width: 390, height: 844 }],
    ['frames stacked in one spot', [rect(180, 300, 30, 60), rect(180, 300, 30, 60), rect(180, 300, 30, 60)], { width: 390, height: 844 }],
  ] as const) {
    it(`keeps three plaques on screen and apart at ${name}`, () => {
      const boxes = layoutLabels(rects, view);
      expect(boxes).toHaveLength(3);
      for (const b of boxes) {
        expect(b.left).toBeGreaterThanOrEqual(8 - 0.01);
        expect(b.left + b.width).toBeLessThanOrEqual(view.width - 8 + 0.01);
        expect(b.top + 52).toBeLessThanOrEqual(view.height);
      }
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) expect(apart(boxes[i]!, boxes[j]!)).toBe(true);
    });
  }
  it('makes one clean row at the real positions: same top, same height, same width', () => {
    // Real screenRects (Real Consumers, Data, Software). The centre frame is taller.
    const cases = [
      { view: { width: 1280, height: 800 }, rects: [rect(588, 484, 105, 48), rect(466, 473, 104, 62), rect(710, 473, 104, 48)] },
      { view: { width: 390, height: 844 }, rects: [rect(140, 510, 111, 48), rect(14, 498, 104, 57), rect(272, 498, 104, 48)] },
    ];
    for (const { view, rects } of cases) {
      const boxes = layoutLabels(rects, view);
      expect(new Set(boxes.map((b) => b.top)).size).toBe(1);
      expect(new Set(boxes.map((b) => b.height)).size).toBe(1);
      expect(new Set(boxes.map((b) => Math.round(b.width))).size).toBe(1);
      const lowest = Math.max(...rects.map((r) => r.y + r.height));
      expect(boxes[0]!.top).toBeGreaterThan(lowest);
      expect(boxes[0]!.height).toBeGreaterThanOrEqual(44);
      // Each plaque is centred under its own frame while the screen allows.
      expect(boxes[0]!.left + boxes[0]!.width / 2).toBeCloseTo(rects[0]!.x + rects[0]!.width / 2, 0);
    }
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
