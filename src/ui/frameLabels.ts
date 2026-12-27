// The Walk of Fame's titles over the 3D room (M4-3): a visible heading, and for each frame one link made of an
// engraved icon on the frame's face and a red and gold name plaque under it. Frame, gap and plaque are one tap
// target and one Tab stop, named by the plaque's text. Text is HTML, never drawn in the canvas. The lead passes
// where the three frames are on screen (SceneApi.screenRect, border included) on entry to the room and on
// resize; this file insets each rect to its face and lays the plaque row under the lowest frame.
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

/**
 * Pure: one clean row. Every plaque has the same width, the same height and the same top (just under the
 * lowest frame), centred under its own frame. The width is as wide as the gap between frame centres allows,
 * so names fit on one line where the screen is wide. Never off screen, never touching a neighbour.
 */
export function layoutLabels(
  rects: readonly ScreenRect[],
  viewport: { width: number; height: number },
  { minWidth = 104, maxWidth = 220, gap = 8, margin = 8, height = 58, bottomReserve = 72 }: LayoutOptions = {},
): LabelBox[] {
  const n = rects.length;
  if (n === 0) return [];
  const centres = rects.map((r) => r.x + r.width / 2);
  const sorted = [...centres].sort((a, b) => a - b);
  let pitch = Infinity;
  for (let i = 1; i < n; i++) pitch = Math.min(pitch, sorted[i]! - sorted[i - 1]!);
  const room = (viewport.width - 2 * margin - gap * (n - 1)) / n;
  const width = Math.min(room, Math.max(minWidth, Math.min(maxWidth, pitch - gap)));

  const order = rects.map((_, i) => i).sort((a, b) => centres[a]! - centres[b]!);
  const left: number[] = centres.map((c) => c - width / 2);
  for (let k = 1; k < n; k++) left[order[k]!] = Math.max(left[order[k]!]!, left[order[k - 1]!]! + width + gap);
  const last = order[n - 1]!;
  left[last] = Math.min(left[last]!, viewport.width - margin - width);
  for (let k = n - 2; k >= 0; k--) left[order[k]!] = Math.min(left[order[k]!]!, left[order[k + 1]!]! - gap - width);
  const first = order[0]!;
  left[first] = Math.max(left[first]!, margin);
  for (let k = 1; k < n; k++) left[order[k]!] = Math.max(left[order[k]!]!, left[order[k - 1]!]! + width + gap);

  const lowest = Math.max(...rects.map((r) => r.y + r.height));
  const top = Math.max(margin, Math.min(lowest + 10, viewport.height - height - bottomReserve));
  return rects.map((_, i) => ({ left: left[i]!, width, top, height }));
}


/** Engraved icons, one style: 64 x 64, deep crimson strokes of the same weight, gold details. Decorative. */
const ICONS: Record<string, string> = {
  'real-consumers':
    '<circle cx="32" cy="19" r="7.5"/><path d="M17 53c0-14 6-21 15-21s15 7 15 21z"/>' +
    '<circle cx="12" cy="27" r="5.5"/><path d="M3 53c0-9 3-14 9-14 2 0 3.5.5 5 1.5"/>' +
    '<circle cx="52" cy="27" r="5.5"/><path d="M61 53c0-9-3-14-9-14-2 0-3.5.5-5 1.5"/>' +
    '<path class="gold" d="M4 58h56M26 6l3 3 3-5 3 5 3-3"/>',
  data:
    '<path d="M9 8v47h48"/><rect x="15" y="38" width="9" height="17"/><rect x="29" y="27" width="9" height="28"/>' +
    '<rect x="43" y="14" width="9" height="41"/>' +
    '<path class="gold" d="M13 30l15-12 11 7 16-17M48 8h7v7"/><circle class="gold" cx="28" cy="18" r="2"/><circle class="gold" cx="39" cy="25" r="2"/>',
  software:
    '<path d="M22 17L7 32l15 15M42 17l15 15-15 15"/><path d="M37 11L27 53"/>' +
    '<path class="gold" d="M4 58h56"/><circle class="gold" cx="7" cy="32" r="2"/><circle class="gold" cx="57" cy="32" r="2"/>',
};

export function iconFor(href: string): string {
  const key = Object.keys(ICONS).find((k) => href.endsWith(`/${k}`)) ?? 'software';
  return `<svg class="frame-icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ICONS[key]}</svg>`;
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

export function createFrameLabels({ stage, loadFrames, heading = 'Walk of Fame' }: FrameLabelsDeps): FrameLabels {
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
   * hover glow. The link hands the pointer on, at the frame's face whichever part of the link the mouse is on,
   * and sends a pointerleave when the mouse goes. The scene's own listeners do the rest.
   */
  function bindHover(link: HTMLElement, li: HTMLElement): void {
    const canvas = () => stage.querySelector('canvas');
    link.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      // The plaque is not over the 3D frame, so the pointer is reported at the middle of the frame's face.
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
      const face = Object.assign(document.createElement('span'), { className: 'frame-face' });
      const plaque = Object.assign(document.createElement('span'), { className: 'frame-plaque' });
      link.append(face, plaque);
      li.append(link);
      bindHover(link, li);
      items.push(li);
    }
    for (const extra of items.splice(count)) extra.remove();
    const view = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const outer = rects.slice(0, count);
    const faces = faceBoxes(outer, view);
    const plaques = layoutLabels(outer, view);
    faces.forEach((face, i) => {
      const plaque = plaques[i]!;
      const li = items[i]!;
      const a = li.firstElementChild as HTMLAnchorElement;
      const frame = frames![i]!;
      const faceEl = a.querySelector<HTMLElement>('.frame-face')!;
      const plaqueEl = a.querySelector<HTMLElement>('.frame-plaque')!;
      if (plaqueEl.textContent !== frame.name) {
        plaqueEl.textContent = frame.name;
        faceEl.innerHTML = iconFor(frame.href);
      }
      if (a.getAttribute('href') !== frame.href) a.setAttribute('href', frame.href);
      // One link over the face, the gap and the plaque: a tap anywhere between them opens the vault.
      const left = Math.min(face.left, plaque.left);
      const right = Math.max(face.left + face.width, plaque.left + plaque.width);
      const top = face.top;
      const bottom = plaque.top + plaque.height;
      li.style.left = `${Math.round(left)}px`;
      li.style.top = `${Math.round(top)}px`;
      li.style.width = `${Math.round(right - left)}px`;
      li.style.height = `${Math.round(bottom - top)}px`;
      const put = (el: HTMLElement, x: number, y: number, w: number, h: number) => {
        el.style.left = `${Math.round(x - left)}px`;
        el.style.top = `${Math.round(y - top)}px`;
        el.style.width = `${Math.round(w)}px`;
        el.style.height = `${Math.round(h)}px`;
      };
      put(faceEl, face.left, face.top, face.width, face.height);
      put(plaqueEl, plaque.left, plaque.top, plaque.width, plaque.height);
      li.dataset['x'] = String(face.left);
      // Where the 3D frame is, so a hover on any part of the link can light it.
      li.dataset['fx'] = String(face.left + face.width / 2);
      li.dataset['fy'] = String(face.top + face.height / 2);
    });
    // The middle frame is the brightest in 3D, so its sheet is too.
    const middle = [...items].sort((a, b) => Number(a.dataset['x']) - Number(b.dataset['x']))[1];
    for (const li of items) li.dataset['tone'] = li === middle ? 'centre' : 'side';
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
