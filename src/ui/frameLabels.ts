// The Walk of Fame's titles over the 3D room (M4-3, M5): a visible heading and, for each frame, one invisible link
// exactly over the frame, named by the frame's own name. The icon and the name are painted inside the 3D frame, so
// nothing else is drawn here. The link is the frame's tap target and one Tab stop, with a visible focus ring. The
// lead passes where the three frames are on screen (SceneApi.screenRect, border included) on entry to the room and
// on resize. Text is HTML in the page (here, for screen readers), never drawn in the canvas.
import type { ScreenRect } from '../types';

export interface FrameLink {
  name: string;
  href: string;
}

export interface LabelBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Pure: each frame's rect kept on screen, grown to 44 px each way where smaller. */
export function frameBoxes(rects: readonly ScreenRect[], viewport: { width: number; height: number }): LabelBox[] {
  return rects.map((r) => {
    const width = Math.max(44, r.width);
    const height = Math.max(44, r.height);
    const left = Math.min(Math.max(0, r.x + r.width / 2 - width / 2), Math.max(0, viewport.width - width));
    const top = Math.min(Math.max(0, r.y + r.height / 2 - height / 2), Math.max(0, viewport.height - height));
    return { left, top, width: Math.min(width, viewport.width), height: Math.min(height, viewport.height) };
  });
}

export interface FrameLabels {
  /** The frames' screen rects in the order Real Consumers, Data, Software, or null to remove the labels. */
  place(rects: readonly ScreenRect[] | null, focusFirst?: boolean): void;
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

export function createFrameLabels({ stage, loadFrames, heading }: FrameLabelsDeps): FrameLabels {
  let root: HTMLElement | null = null;
  let items: HTMLElement[] = [];
  let frames: FrameLink[] | null = null;
  let loading = false;
  let rects: readonly ScreenRect[] | null = null;
  let covered = false;
  let wasShown = false;
  let focusFirst = false;

  function ensureRoot(): HTMLElement {
    if (root !== null) return root;
    root = document.createElement('div');
    root.className = 'frame-labels';
    const title = document.createElement('p');
    title.className = 'frame-heading';
    // The page already has its h1 (a clipped copy while the panel is shut); this one is the visible face.
    title.setAttribute('aria-hidden', 'true');
    title.textContent =
      heading ?? document.querySelector('nav.jumbotron > a[data-room="projects"] .sign')?.textContent?.trim() ?? '';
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

  /**
   * The link sits over the canvas, so the canvas stops hearing the mouse there and the 3D frame would lose its
   * hover glow. The link hands the pointer on, at the frame's middle whichever part of the link the mouse is on,
   * and sends a pointerleave when the mouse goes. The scene's own listeners do the rest.
   */
  function bindHover(link: HTMLElement, li: HTMLElement): void {
    const canvas = () => stage.querySelector('canvas');
    link.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      // The pointer is reported at the middle of the frame, whichever part of the link the mouse is on.
      canvas()?.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: Number(li.dataset['fx'] ?? e.clientX),
          clientY: Number(li.dataset['fy'] ?? e.clientY),
          pointerType: e.pointerType,
          pointerId: e.pointerId,
        }),
      );
    });
    link.addEventListener('pointerleave', () => {
      canvas()?.dispatchEvent(new PointerEvent('pointerleave'));
    });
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
      const link = document.createElement('a');
      const name = Object.assign(document.createElement('span'), { className: 'sr-only' });
      link.append(name);
      li.append(link);
      bindHover(link, li);
      items.push(li);
    }
    for (const extra of items.splice(count)) extra.remove();
    const view = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const outer = rects.slice(0, count);
    const boxes = frameBoxes(outer, view);
    boxes.forEach((b, i) => {
      const li = items[i]!;
      const a = li.firstElementChild as HTMLAnchorElement;
      const frame = frames![i]!;
      const nameEl = a.firstElementChild as HTMLElement;
      if (nameEl.textContent !== frame.name) nameEl.textContent = frame.name;
      if (a.getAttribute('href') !== frame.href) a.setAttribute('href', frame.href);
      li.style.left = `${Math.round(b.left)}px`;
      li.style.top = `${Math.round(b.top)}px`;
      li.style.width = `${Math.round(b.width)}px`;
      li.style.height = `${Math.round(b.height)}px`;
      li.dataset['x'] = String(b.left);
      // Where the 3D frame is, so a hover on the link can light it.
      li.dataset['fx'] = String(b.left + b.width / 2);
      li.dataset['fy'] = String(b.top + b.height / 2);
    });
    // Tab runs left to right, whatever order the rects arrived in.
    const byX = [...items].sort((a, b) => Number(a.dataset['x']) - Number(b.dataset['x']));
    if (byX.some((li, i) => list.children[i] !== li)) list.replaceChildren(...byX);

    if (!wasShown && !covered) {
      wasShown = true;
      // Only after a walk-in does the first name take focus (a deep link leaves focus alone), and not if the
      // visitor already moved it somewhere else.
      const active = document.activeElement;
      if (focusFirst && (active === null || active === document.body || active.classList.contains('skip-court'))) {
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
    place(next, focus = false) {
      rects = next;
      if (focus) focusFirst = true;
      if (next === null) {
        root?.remove();
        root = null;
        items = [];
        wasShown = false;
        focusFirst = false;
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
