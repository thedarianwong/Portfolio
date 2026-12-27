// The Walk of Fame's titles over the 3D room (M4-3, M4-3c): a visible heading and each frame's name written
// inside the frame's face like the engraved title of a certificate. Each name is a link to its category page,
// and the whole face is the tap target. Text is HTML, never drawn in the canvas. The lead passes where the
// three frames are on screen (SceneApi.screenRect, border included) on entry to the room and on resize; this
// file insets each rect to the face and lays one link over it.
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

/** The gold border is about 0.2 m on a 2.4 x 3.4 m frame (src/scene/walkLook.ts), as shares of the outer rect. */
export const FACE_INSET = { x: 0.2 / 2.4, y: 0.2 / 3.4 } as const;

/** Pure: each outer frame rect (border included) inset to its face, kept on screen. */
export function faceBoxes(rects: readonly ScreenRect[], viewport: { width: number; height: number }): LabelBox[] {
  return rects.map((r) => {
    const dx = r.width * FACE_INSET.x;
    const dy = r.height * FACE_INSET.y;
    const left = Math.max(0, r.x + dx);
    const top = Math.max(0, r.y + dy);
    const right = Math.min(viewport.width, r.x + r.width - dx);
    const bottom = Math.min(viewport.height, r.y + r.height - dy);
    return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  });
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

  /**
   * The link sits over the canvas, so the canvas stops hearing the mouse there and the 3D frame would lose its
   * hover glow. The link hands the pointer on: a pointermove with the same position, and a pointerleave when
   * the mouse goes. The scene's own listeners do the rest.
   */
  function bindHover(link: HTMLElement): void {
    const canvas = () => stage.querySelector('canvas');
    link.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      canvas()?.dispatchEvent(
        new PointerEvent('pointermove', { clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType, pointerId: e.pointerId }),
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
      link.append(Object.assign(document.createElement('span'), { className: 'frame-name' }));
      li.append(link);
      bindHover(link);
      items.push(li);
    }
    for (const extra of items.splice(count)) extra.remove();
    const view = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const boxes = faceBoxes(rects.slice(0, count), view);
    boxes.forEach((box, i) => {
      const li = items[i]!;
      const a = li.firstElementChild as HTMLAnchorElement;
      const frame = frames![i]!;
      const name = a.firstElementChild as HTMLElement;
      if (name.textContent !== frame.name) name.textContent = frame.name;
      if (a.getAttribute('href') !== frame.href) a.setAttribute('href', frame.href);
      li.style.left = `${Math.round(box.left)}px`;
      li.style.top = `${Math.round(box.top)}px`;
      li.style.width = `${Math.round(box.width)}px`;
      li.style.height = `${Math.round(box.height)}px`;
      li.dataset['x'] = String(box.left);
    });
    // Tab runs left to right, whatever order the rects arrived in.
    const byX = [...items].sort((a, b) => Number(a.dataset['x']) - Number(b.dataset['x']));
    if (byX.some((li, i) => list.children[i] !== li)) list.replaceChildren(...byX);

    if (!wasShown && !covered) {
      wasShown = true;
      // After the walk-in the first name takes focus, unless the visitor already moved it somewhere else.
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
