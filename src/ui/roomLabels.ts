// Links over the exhibits of a standing room (M5). The names are painted on the 3D plates and tapes; this file puts
// one invisible link exactly over each, with the same words for screen readers and a visible focus ring. Nothing
// here names a room: group words ("Work", "Leadership") come from each exhibit's `wall`.
//   Everywhere: a link over its object's rect, grown to 44 px where smaller (linkBoxes).
//   A phone (with turning): the current stop is the only link that takes presses, and a swipe may start on it. The
//   other links stay focusable, and focusing one turns the view to its exhibit. The middle stop shows the group
//   words and, until the first turn, the swipe hint.
// A missing rect loses nothing: "In this room" is always on the page.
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

/**
 * Pure: the two lines of a link's words. The company (or the title when there is none) over the role. A jersey
 * of The Retirement starts with the words painted on it: "SFU 26, Simon Fraser University".
 */
export function labelText(e: Pick<Exhibit, 'title' | 'org' | 'role' | 'lettering' | 'number'>): { name: string; role: string } {
  const name = e.org ?? e.title;
  const painted = [e.lettering, e.number].filter((w): w is string => w !== undefined && w !== '').join(' ');
  return { name: painted === '' ? name : `${painted}, ${name}`, role: e.role ?? '' };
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

/** Pure: the ids of the Shoot Around's interests in the order the arc carries them, from the visitor to the hoop. */
export function arcOrder(exhibits: ReadonlyArray<Pick<Exhibit, 'id' | 'room'>>): string[] {
  return exhibits.filter((e) => e.room === 'personal').map((e) => e.id);
}

export function overlaps(a: Box, b: Box, pad = 0): boolean {
  return a.left < b.left + b.width + pad && b.left < a.left + a.width + pad && a.top < b.top + b.height + pad && b.top < a.top + a.height + pad;
}

/**
 * Pure: the box of each link. It starts as the exhibit's own rect (a plate or a tape) and grows around its centre to
 * 44 px each way where it is smaller, kept on screen. Growth stops half way to a neighbour, so no two boxes touch.
 * Where a gap is too small the box stays smaller than 44 px on that side: nothing is moved off its object.
 */
export function linkBoxes(rects: readonly ScreenRect[], view: Viewport): Box[] {
  // First each box grows and is moved onto the screen; then each is held back from its neighbours' grown boxes.
  const grown = rects.map((r) => {
    let left = Math.min(r.x, r.x + r.width / 2 - MIN_TARGET / 2);
    let right = Math.max(r.x + r.width, r.x + r.width / 2 + MIN_TARGET / 2);
    let top = Math.min(r.y, r.y + r.height / 2 - MIN_TARGET / 2);
    let bottom = Math.max(r.y + r.height, r.y + r.height / 2 + MIN_TARGET / 2);
    if (left < 0) [left, right] = [0, right - left];
    if (right > view.width) [left, right] = [left - (right - view.width), view.width];
    if (top < 0) [top, bottom] = [0, bottom - top];
    if (bottom > view.height) [top, bottom] = [top - (bottom - view.height), view.height];
    return { left: Math.max(0, left), right: Math.min(view.width, right), top: Math.max(0, top), bottom: Math.min(view.height, bottom) };
  });
  return rects.map((r, i) => {
    const g = { ...grown[i]! };
    for (const [j, o] of rects.entries()) {
      const og = grown[j]!;
      if (j === i || !(g.left < og.right && og.left < g.right && g.top < og.bottom && og.top < g.bottom)) continue;
      if (r.y + r.height <= o.y) g.bottom = Math.min(g.bottom, (r.y + r.height + o.y) / 2);
      else if (o.y + o.height <= r.y) g.top = Math.max(g.top, (o.y + o.height + r.y) / 2);
      else if (r.x + r.width <= o.x) g.right = Math.min(g.right, (r.x + r.width + o.x) / 2);
      else if (o.x + o.width <= r.x) g.left = Math.max(g.left, (o.x + o.width + r.x) / 2);
    }
    return { left: g.left, top: g.top, width: Math.max(0, g.right - g.left), height: Math.max(0, g.bottom - g.top) };
  });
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
 * Pure: the band for the group words at a phone's middle stop. Centred, just above the lowest control in the bottom
 * half (or the bottom edge). Null when it would be under 44 px, would cover the exhibit, or would touch a control.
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
  let lastPlate: Box | null = null;

  const byId = new Map(exhibits.map((e) => [e.id, e]));

  function build(): HTMLElement {
    if (root !== null) return root;
    root = document.createElement('div');
    root.className = 'room-labels';
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Exhibits');
    nav.append(document.createElement('ul'));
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
    // The words are for screen readers; the painted ones are what is seen.
    const { name, role } = labelText(e);
    const words = Object.assign(document.createElement('span'), { className: 'sr-only', textContent: role === '' ? name : `${name}, ${role}` });
    a.append(words);
    a.dataset['swipeThrough'] = '';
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
    if (spots === null) return remove();
    const known = spots.flatMap((s) => {
      const e = byId.get(s.id);
      return e === undefined ? [] : [{ e, rect: s.rect }];
    });
    if (turn === null && known.every((k) => k.rect === null)) return remove();
    const v = view();
    const wrap = build();
    wrap.hidden = covered;
    const list = wrap.querySelector('ul') as HTMLUListElement;
    // A phone keeps every link; a wide view only those on screen.
    const shown = known.filter((k) => turn !== null || k.rect !== null);
    // The jerseys of The Retirement are read left to right, whatever order the data lists them in.
    if (turn === null && shown.length > 1 && shown.every((k) => k.e.lettering !== undefined)) shown.sort((a, b) => a.rect!.x - b.rect!.x);
    // The Shoot Around's signs alternate left and right along the arc, so the links follow the arc instead: from the
    // visitor to the hoop, which is the order of the data (arcOrder).
    if (turn === null && shown.length > 1 && shown.every((k) => k.e.room === 'personal')) {
      const order = arcOrder(exhibits);
      shown.sort((a, b) => order.indexOf(a.e.id) - order.indexOf(b.e.id));
    }
    const have = new Map([...list.children].map((li) => [(li as HTMLElement).dataset['id'], li as HTMLLIElement]));
    const items = shown.map(({ e }) => have.get(e.id) ?? link(e));
    // Moving a node drops focus, so the list is only touched when its order or members changed.
    if (items.length !== list.children.length || items.some((li, i) => list.children[i] !== li)) list.replaceChildren(...items);
    for (const old of wrap.querySelectorAll('.room-group, .room-hint')) old.remove();

    if (turn === null) {
      const boxes = linkBoxes(shown.map((k) => k.rect!), v);
      items.forEach((li, i) => box(li, boxes[i]!));
      wrap.dataset['layout'] = 'each';
      delete wrap.dataset['turning'];
    } else {
      const stopId = turn.stops[turn.current] ?? null;
      const here = shown.find((k) => k.rect !== null)?.rect ?? null;
      // Every stop puts its exhibit in the same place, so one box serves all links. During a turn the old one stays.
      if (here !== null) lastPlate = linkBoxes([here], v)[0]!;
      const plate = lastPlate ?? { left: (v.width - MIN_TARGET) / 2, top: (v.height - MIN_TARGET) / 2, width: MIN_TARGET, height: MIN_TARGET };
      for (const li of items) {
        box(li, plate);
        li.dataset['current'] = li.dataset['id'] === stopId ? 'true' : 'false';
      }
      wrap.dataset['layout'] = 'plate';
      wrap.dataset['turning'] = turn.turning ? 'true' : 'false';
      if (middleAt < 0) middleAt = turn.current;
      if (turn.turning || turn.current !== middleAt) turned = true;
      if (stopId === null) {
        const band = layoutPlate(v, { obstacles: obstacles() });
        if (band !== null) {
          groupWords(shown.map((k) => k.e)).forEach((word, i) => {
            const p = document.createElement('p');
            p.className = 'room-group';
            p.dataset['side'] = i === 0 ? 'left' : 'right';
            p.setAttribute('aria-hidden', 'true');
            p.textContent = word;
            box(p, band);
            wrap.append(p);
          });
        }
        if (!turned) {
          const hint = document.createElement('p');
          hint.className = 'room-hint';
          hint.textContent = SWIPE_HINT;
          wrap.append(hint);
        }
      }
    }

    if (!wasShown && !covered) {
      wasShown = true;
      const active = document.activeElement;
      // After a walk-in the first link to take focus is the exhibit that is current (a role still held), else the first.
      const at = Math.max(0, shown.findIndex((k) => k.e.status === 'Current'));
      const first = turn === null ? items[at] : undefined;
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
        lastPlate = null;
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
