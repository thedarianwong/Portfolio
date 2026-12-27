// Labels for the exhibits of a standing room (M5): a real link for every locker or tape, made of the exhibit's own
// text. Text is HTML, never drawn in the canvas. Nothing here names a room: group words ("Work", "Leadership") come
// from each exhibit's `wall`, and the layout follows whether the turning controls are on.
//   Row (one view shows everything): company and title under each exhibit, in one row.
//   Plate (a phone, with turning): every stop puts its exhibit in the same place, so one fixed plate under it names
//   the current one. It fades as a turn starts and returns with the new text. All links stay in the page,
//   transparent but focusable; focusing one turns to its exhibit. The middle stop shows the group words.
// If a label would be under 44 px or touch a control, no label is shown and "In this room" is all there is.
import type { Exhibit, RoomLabelSpot, RoomTurnView, RoomViewDeps, ScreenRect } from '../types';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Viewport {
  width: number;
  height: number;
}

/** The smallest a tap target may be, either way. */
export const MIN_TARGET = 44;

/** Group words by wall. A wall with no word here gets none. */
export const WALL_WORDS: Readonly<Record<string, string>> = { work: 'Work', captain: 'Leadership' };

export const SWIPE_HINT = 'Swipe to look around';

/** Pure: the two lines of a label. The company (or the title when there is none) over the role. */
export function labelText(e: Pick<Exhibit, 'title' | 'org' | 'role'>): { name: string; role: string } {
  return { name: e.org ?? e.title, role: e.role ?? '' };
}

/** Pure: the group words, left then right, in the order the walls first appear among the exhibits. */
export function groupWords(exhibits: ReadonlyArray<Pick<Exhibit, 'wall'>>): string[] {
  const words: string[] = [];
  for (const e of exhibits) {
    const word = e.wall === undefined ? undefined : WALL_WORDS[e.wall];
    if (word !== undefined && !words.includes(word)) words.push(word);
  }
  return words.slice(0, 2);
}

export function overlaps(a: Box, b: Box, pad = 0): boolean {
  return a.left < b.left + b.width + pad && b.left < a.left + a.width + pad && a.top < b.top + b.height + pad && b.top < a.top + a.height + pad;
}

export interface RowOptions {
  gap?: number;
  margin?: number;
  maxWidth?: number;
  height?: number;
  /** Boxes of controls and bars that labels must stay clear of. */
  obstacles?: readonly Box[];
}

/**
 * Pure: one row of labels, each centred under its own exhibit, all with the same width, height and top (just under
 * the lowest one), no wider than the gap between neighbours' centres. Null when a label would be under 44 px, would
 * cover an exhibit, or would touch a control.
 */
export function layoutRow(rects: readonly ScreenRect[], view: Viewport, { gap = 8, margin = 8, maxWidth = 200, height = 60, obstacles = [] }: RowOptions = {}): Box[] | null {
  const n = rects.length;
  if (n === 0) return [];
  const centres = rects.map((r) => r.x + r.width / 2);
  const sorted = [...centres].sort((a, b) => a - b);
  let pitch = Infinity;
  for (let i = 1; i < n; i++) pitch = Math.min(pitch, sorted[i]! - sorted[i - 1]!);
  const width = Math.min(maxWidth, pitch - gap, view.width - 2 * margin);
  if (!(width >= MIN_TARGET) || height < MIN_TARGET) return null;
  const lowest = Math.max(...rects.map((r) => r.y + r.height));
  const top = Math.min(lowest + gap, view.height - margin - height);
  if (top < lowest) return null;
  const boxes = centres.map((c) => ({ left: Math.min(Math.max(c - width / 2, margin), view.width - margin - width), top, width, height }));
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[a]!.left - boxes[b]!.left);
  for (let k = 1; k < n; k++) if (boxes[order[k]!]!.left < boxes[order[k - 1]!]!.left + width + 2) return null;
  if (boxes.some((b) => obstacles.some((o) => overlaps(b, o)))) return null;
  return boxes;
}

/** Pure: true when two exhibits share a column, so one row under all of them cannot work (tapes on a shelf). */
export function isStacked(rects: readonly ScreenRect[]): boolean {
  return rects.some((a, i) => rects.some((b, j) => j > i && Math.abs(a.x + a.width / 2 - (b.x + b.width / 2)) < Math.min(a.width, b.width) / 2));
}

export interface EachOptions {
  margin?: number;
  obstacles?: readonly Box[];
}

/**
 * Pure: each label on its own exhibit, centred on it, no wider than it and at least 44 px high. Null when one would
 * be under 44 px wide, leave the screen, touch a neighbour or touch a control.
 */
export function layoutEach(rects: readonly ScreenRect[], view: Viewport, { margin = 0, obstacles = [] }: EachOptions = {}): Box[] | null {
  const boxes = rects.map((r) => {
    const height = Math.max(MIN_TARGET, r.height);
    return { left: r.x, top: r.y + r.height / 2 - height / 2, width: r.width, height };
  });
  for (const [i, b] of boxes.entries()) {
    if (b.width < MIN_TARGET) return null;
    if (b.left < margin || b.top < margin || b.left + b.width > view.width - margin || b.top + b.height > view.height - margin) return null;
    if (boxes.some((o, j) => j > i && overlaps(b, o))) return null;
    if (obstacles.some((o) => overlaps(b, o))) return null;
  }
  return boxes;
}

export interface PlateOptions {
  margin?: number;
  maxWidth?: number;
  height?: number;
  /** Space kept between the plate and the control under it. */
  gap?: number;
  obstacles?: readonly Box[];
  /** Where the current exhibit is on screen, if known: the plate must stay clear of it. */
  exhibit?: ScreenRect | null;
}

/**
 * Pure: the one fixed plate of a phone. Centred, just above the lowest control in the bottom half (or the bottom
 * edge). Null when it would be under 44 px, would cover the exhibit, or would touch a control.
 */
export function layoutPlate(view: Viewport, { margin = 8, maxWidth = 280, height = 56, gap = 8, obstacles = [], exhibit = null }: PlateOptions = {}): Box | null {
  const width = Math.min(maxWidth, view.width - 2 * margin);
  if (width < MIN_TARGET || height < MIN_TARGET) return null;
  const left = (view.width - width) / 2;
  let floor = view.height - margin;
  for (const o of obstacles) {
    if (o.top >= view.height / 2 && o.left < left + width && left < o.left + o.width) floor = Math.min(floor, o.top - gap);
  }
  const box = { left, top: floor - height, width, height };
  if (box.top < 0) return null;
  if (exhibit !== null && overlaps(box, { left: exhibit.x, top: exhibit.y, width: exhibit.width, height: exhibit.height })) return null;
  if (obstacles.some((o) => overlaps(box, o))) return null;
  return box;
}

export interface RoomLabels {
  /** Where each exhibit is on screen, left to right; null removes the labels. */
  place(spots: readonly RoomLabelSpot[] | null, focusFirst?: boolean): void;
  /** The turning view: non-null switches to the phone's plate. */
  setTurn(view: RoomTurnView | null): void;
  /** Hide while a panel covers the room, so the labels are neither seen nor tabbed to. */
  setCovered(covered: boolean): void;
  destroy(): void;
}

export interface RoomLabelsDeps {
  stage: HTMLElement;
  exhibits: readonly Exhibit[];
  onTurn: RoomViewDeps['onTurn'];
  /** Boxes of the controls and bars on screen now. Defaults to reading them from the page. */
  obstacles?: () => Box[];
  viewport?: () => Viewport;
}

/** Everything a label must stay clear of: the bar's controls, Back, Skip, the room button and the panel's Close. */
const CONTROLS = '.back-to-court, .hall-controls, .jumbotron, .skip-court, .room-list-btn, .panel-close, .room-turn .room-look';

export function pageObstacles(): Box[] {
  const found: Box[] = [];
  for (const el of document.querySelectorAll<HTMLElement>(CONTROLS)) {
    if (el.hidden || el.closest('[hidden]') !== null) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) found.push({ left: r.left, top: r.top, width: r.width, height: r.height });
  }
  return found;
}

export function createRoomLabels({ stage, exhibits, onTurn, obstacles = pageObstacles, viewport }: RoomLabelsDeps): RoomLabels {
  const view = viewport ?? (() => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight }));
  let root: HTMLElement | null = null;
  let spots: readonly RoomLabelSpot[] | null = null;
  let turn: RoomTurnView | null = null;
  let covered = false;
  let wasShown = false;
  let focusFirst = false;
  let turned = false;
  let middleAt = -1;

  const byId = new Map(exhibits.map((e) => [e.id, e]));

  function build(): HTMLElement {
    if (root !== null) return root;
    root = document.createElement('div');
    root.className = 'room-labels';
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Exhibits');
    const list = document.createElement('ul');
    nav.append(list);
    root.append(nav);
    stage.append(root);
    return root;
  }

  function box(el: HTMLElement, b: Box): void {
    el.style.left = `${Math.round(b.left)}px`;
    el.style.top = `${Math.round(b.top)}px`;
    el.style.width = `${Math.round(b.width)}px`;
    el.style.height = `${Math.round(b.height)}px`;
  }

  function link(e: Exhibit): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'room-label';
    li.dataset['id'] = e.id;
    const a = document.createElement('a');
    a.href = `/${e.room}/${e.id}`;
    const { name, role } = labelText(e);
    const top = Object.assign(document.createElement('span'), { className: 'room-label-name', textContent: name });
    a.append(top);
    if (role !== '') a.append(Object.assign(document.createElement('span'), { className: 'room-label-role', textContent: role }));
    // On a phone a focused link is a request to look at that exhibit.
    a.addEventListener('focus', () => {
      if (turn === null) return;
      if (turn.stops[turn.current] !== e.id && turn.stops.includes(e.id)) onTurn({ id: e.id });
    });
    li.append(a);
    return li;
  }

  function remove(): void {
    root?.remove();
    root = null;
    wasShown = false;
  }

  function layout(): void {
    if (spots === null || (turn === null && spots.every((s) => s.rect === null))) return remove();
    const known = spots.flatMap((s) => {
      const e = byId.get(s.id);
      return e === undefined ? [] : [{ e, rect: s.rect }];
    });
    const v = view();
    const hidden = covered;
    const wrap = build();
    wrap.hidden = hidden;
    const list = wrap.querySelector('ul') as HTMLUListElement;
    const have = new Map([...list.children].map((li) => [(li as HTMLElement).dataset['id'], li as HTMLLIElement]));
    const items = known.map(({ e }) => have.get(e.id) ?? link(e));
    // Moving a node drops focus, so the list is only touched when its order or members changed.
    if (items.length !== list.children.length || items.some((li, i) => list.children[i] !== li)) list.replaceChildren(...items);
    for (const old of wrap.querySelectorAll('.room-group, .room-hint')) old.remove();

    let ok: boolean;
    if (turn === null) {
      const shown = known.filter((k) => k.rect !== null);
      const rects = shown.map((k) => k.rect!);
      const stacked = isStacked(rects);
      const obs = obstacles();
      let boxes = stacked ? layoutEach(rects, v, { obstacles: obs }) : layoutRow(rects, v, { obstacles: obs });
      const place = (list: Box[] | null): void => {
        known.forEach(({ e }, i) => {
          const li = items[i]!;
          const at = shown.findIndex((k) => k.e === e);
          li.hidden = at < 0;
          if (list !== null && at >= 0) box(li, list[at]!);
        });
      };
      place(boxes);
      if (boxes !== null && !stacked) {
        // One row, as tall as the longest text needs and the same for every label.
        let need = 0;
        for (const li of items) {
          if (li.hidden) continue;
          li.style.height = 'auto';
          (li.firstElementChild as HTMLElement).style.height = 'auto';
          need = Math.max(need, li.offsetHeight);
          (li.firstElementChild as HTMLElement).style.height = '';
        }
        if (need > boxes[0]!.height) {
          boxes = layoutRow(rects, v, { obstacles: obs, height: Math.ceil(need) });
          place(boxes);
        }
      }
      ok = boxes !== null;
      wrap.dataset['each'] = stacked ? 'true' : 'false';
      wrap.dataset['layout'] = 'row';
    } else {
      const stopId = turn.stops[turn.current] ?? null;
      const here = known.find((k) => k.e.id === stopId);
      const plate = layoutPlate(v, { obstacles: obstacles(), exhibit: here?.rect ?? null });
      ok = plate !== null;
      for (const li of items) {
        li.hidden = false;
        if (plate !== null) box(li, plate);
        li.dataset['current'] = li.dataset['id'] === stopId ? 'true' : 'false';
      }
      wrap.dataset['layout'] = 'plate';
      wrap.dataset['turning'] = turn.turning ? 'true' : 'false';
      const middle = stopId === null;
      if (middleAt < 0) middleAt = turn.current;
      if (turn.turning || turn.current !== middleAt) turned = true;
      if (plate !== null && middle) {
        const words = groupWords(known.map((k) => k.e));
        words.forEach((word, i) => {
          const p = document.createElement('p');
          p.className = 'room-group';
          p.dataset['side'] = i === 0 ? 'left' : 'right';
          p.setAttribute('aria-hidden', 'true');
          p.textContent = word;
          box(p, plate);
          wrap.append(p);
        });
        if (!turned) {
          const hint = document.createElement('p');
          hint.className = 'room-hint';
          hint.textContent = SWIPE_HINT;
          wrap.append(hint);
        }
      }
    }
    wrap.dataset['fit'] = ok ? 'true' : 'false';
    // No room for a label: the page's "In this room" button is all there is, and no link stays to tab to.
    if (!ok) {
      remove();
      return;
    }

    if (!wasShown && !hidden) {
      wasShown = true;
      const active = document.activeElement;
      const first = turn === null ? items.find((li) => !li.hidden) : undefined;
      if (focusFirst && first !== undefined && (active === null || active === document.body || active.classList.contains('skip-court'))) {
        (first.firstElementChild as HTMLElement).focus({ preventScroll: true });
      }
    }
  }

  return {
    place(next, focus = false) {
      spots = next;
      if (focus) focusFirst = true;
      if (next === null) {
        focusFirst = false;
        turned = false;
        middleAt = -1;
        remove();
        return;
      }
      layout();
    },
    setTurn(next) {
      turn = next;
      if (spots !== null) layout();
    },
    setCovered(next) {
      if (covered === next) return;
      covered = next;
      if (root !== null) root.hidden = next;
      if (!next) layout();
    },
    destroy: remove,
  };
}
