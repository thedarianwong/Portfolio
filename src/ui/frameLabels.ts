// The Walk of Fame's titles over the 3D room (M4-3): a visible heading and one plaque under each frame,
// each a link to its category page. Text is HTML, never drawn in the canvas. The lead passes where the
// three frames are on screen (SceneApi.screenRect) on entry to the room and on resize; this file only
// places plaques and keeps them on screen, apart from each other and tall enough to tap.
import type { ScreenRect } from '../types';

export interface FrameLink {
  name: string;
  href: string;
}

export interface LabelBox {
  left: number;
  top: number;
  width: number;
}

export interface LayoutOptions {
  minWidth?: number;
  maxWidth?: number;
  gap?: number;
  margin?: number;
  /** Tall enough for two lines at 44 px targets. */
  height?: number;
  /** Space kept free at the bottom (the "In this room" button lives there). */
  bottomReserve?: number;
}

/** Pure: one box per rect, in the rects' order. Under its frame, inside the screen, never touching a neighbour. */
export function layoutLabels(
  rects: readonly ScreenRect[],
  viewport: { width: number; height: number },
  { minWidth = 104, maxWidth = 220, gap = 8, margin = 8, height = 52, bottomReserve = 72 }: LayoutOptions = {},
): LabelBox[] {
  const n = rects.length;
  if (n === 0) return [];
  const room = viewport.width - 2 * margin - gap * (n - 1);
  let widths = rects.map((r) => Math.min(maxWidth, Math.max(minWidth, r.width)));
  const total = widths.reduce((a, b) => a + b, 0);
  if (total > room) widths = widths.map((w) => (w * room) / total);

  const order = rects.map((_, i) => i).sort((a, b) => rects[a]!.x + rects[a]!.width / 2 - (rects[b]!.x + rects[b]!.width / 2));
  const left: number[] = rects.map((r, i) => r.x + r.width / 2 - widths[i]! / 2);
  // Left to right: nobody closer than `gap` to the one before.
  for (let k = 1; k < n; k++) {
    const a = order[k - 1]!;
    const b = order[k]!;
    left[b] = Math.max(left[b]!, left[a]! + widths[a]! + gap);
  }
  // Right edge, then back from the right so the push never leaves the screen.
  const last = order[n - 1]!;
  left[last] = Math.min(left[last]!, viewport.width - margin - widths[last]!);
  for (let k = n - 2; k >= 0; k--) {
    const a = order[k]!;
    const b = order[k + 1]!;
    left[a] = Math.min(left[a]!, left[b]! - gap - widths[a]!);
  }
  // Left edge, then forward again (the total fits, so this ends inside).
  const first = order[0]!;
  left[first] = Math.max(left[first]!, margin);
  for (let k = 1; k < n; k++) {
    const a = order[k - 1]!;
    const b = order[k]!;
    left[b] = Math.max(left[b]!, left[a]! + widths[a]! + gap);
  }

  const maxTop = viewport.height - height - bottomReserve;
  return rects.map((r, i) => ({
    left: left[i]!,
    width: widths[i]!,
    top: Math.max(margin, Math.min(r.y + r.height + 10, maxTop)),
  }));
}

export interface FrameLabels {
  /** The frames' screen rects in the order Real Consumers, Data, Software, or null to remove the labels. */
  place(rects: readonly ScreenRect[] | null): void;
  /** Hide while a panel covers the room, so the labels are neither seen nor tabbed to. */
  setCovered(covered: boolean): void;
  destroy(): void;
}

export interface FrameLabelsDeps {
  stage: HTMLElement;
  /** The page's own "Frames" list, in order. Cached after the first answer. */
  loadFrames: () => Promise<FrameLink[]>;
  heading?: string;
}

export function createFrameLabels({ stage, loadFrames, heading = 'Walk of Fame' }: FrameLabelsDeps): FrameLabels {
  let root: HTMLElement | null = null;
  let items: HTMLElement[] = [];
  let frames: FrameLink[] | null = null;
  let loading = false;
  let rects: readonly ScreenRect[] | null = null;
  let covered = false;
  let wasShown = false;

  function ensureRoot(): HTMLElement {
    if (root !== null) return root;
    root = document.createElement('div');
    root.className = 'frame-labels';
    const title = document.createElement('p');
    title.className = 'frame-heading';
    // The page already has its h1 (a clipped copy while the panel is shut); this one is the visible face.
    title.setAttribute('aria-hidden', 'true');
    title.textContent = heading;
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Frames');
    const list = document.createElement('ul');
    list.style.cssText = 'margin:0;padding:0;list-style:none';
    nav.append(list);
    root.append(title, nav);
    stage.append(root);
    return root;
  }

  function listEl(): HTMLUListElement {
    return ensureRoot().querySelector('ul') as HTMLUListElement;
  }

  function layout(): void {
    if (rects === null || frames === null) return;
    const wrap = ensureRoot();
    wrap.hidden = covered;
    const count = Math.min(rects.length, frames.length);
    const list = listEl();
    while (items.length < count) {
      const li = document.createElement('li');
      li.className = 'frame-label';
      li.append(document.createElement('a'));
      items.push(li);
    }
    for (const extra of items.splice(count)) extra.remove();
    const view = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const boxes = layoutLabels(rects.slice(0, count), view);
    boxes.forEach((box, i) => {
      const li = items[i]!;
      const a = li.firstElementChild as HTMLAnchorElement;
      const frame = frames![i]!;
      if (a.textContent !== frame.name) a.textContent = frame.name;
      if (a.getAttribute('href') !== frame.href) a.setAttribute('href', frame.href);
      li.style.left = `${Math.round(box.left)}px`;
      li.style.top = `${Math.round(box.top)}px`;
      li.style.width = `${Math.round(box.width)}px`;
      li.dataset['x'] = String(box.left);
    });
    // Tab runs left to right, whatever order the rects arrived in.
    const byX = [...items].sort((a, b) => Number(a.dataset['x']) - Number(b.dataset['x']));
    if (byX.some((li, i) => list.children[i] !== li)) list.replaceChildren(...byX);

    if (!wasShown && !covered) {
      wasShown = true;
      // After the walk-in the first plaque takes focus, unless the visitor already moved it somewhere else.
      const active = document.activeElement;
      if (active === null || active === document.body || active.classList.contains('skip-court')) {
        (byX[0]?.firstElementChild as HTMLElement | undefined)?.focus({ preventScroll: true });
      }
    }
  }

  function load(): void {
    if (frames !== null || loading) return;
    loading = true;
    loadFrames()
      .then((list) => {
        frames = list;
        layout();
      })
      .catch(() => {
        loading = false;
      });
  }

  return {
    place(next) {
      rects = next;
      if (next === null) {
        root?.remove();
        root = null;
        items = [];
        wasShown = false;
        return;
      }
      if (frames === null) load();
      else layout();
    },
    setCovered(next) {
      if (covered === next) return;
      covered = next;
      if (root !== null) root.hidden = next;
      if (!next) layout();
    },
    destroy() {
      root?.remove();
      root = null;
    },
  };
}
