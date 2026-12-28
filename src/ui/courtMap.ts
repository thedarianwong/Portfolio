// The court's mini map (M5-C): a round map at the top right, as in a game. It shows the arena, the two hoops, a dot in
// each tunnel's room colour and an arrow at the centre that points where the visitor really looks. Display only:
// aria-hidden, no pointer events (the "Facing the ..." status says the same in words). The heading already arrives
// smoothly from the camera, so the arrow has no transition of its own and moves by transform alone.
import type { Palettes, RoomId } from '../types';

/**
 * Where each tunnel is seen from centre court, degrees clockwise from the front hoop.
 * Source: docs/specs/m5-c-round-court.md section 1 (front pair at plus and minus 45, back pair at plus and minus 135;
 * Walk of Fame front left, Locker room front right, Press room back left, Film room back right).
 */
export const TUNNEL_BEARINGS: ReadonlyArray<readonly [RoomId, number]> = [
  ['projects', -45],
  ['work', 45],
  ['research', 135],
  ['press', -135],
];

/** Map units (viewBox 0 to 100). The arena's real radius is about 30 m, the floor 15 by 28 m. */
const C = 50;
const RIM = 46;
const SCALE = RIM / 30;
const NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

export interface CourtMap {
  /** Degrees clockwise from the front hoop, or null. The map shows only when it is both visible and has a heading. */
  setHeading(degrees: number | null): void;
  /** The room whose tunnel is faced (a bigger dot), or null for the hoop. */
  setFacing(room: RoomId | null): void;
  setVisible(visible: boolean): void;
  destroy(): void;
}

export function createCourtMap({ stage, palettes }: { stage: HTMLElement; palettes: Palettes }): CourtMap {
  const root = document.createElement('div');
  root.className = 'court-map';
  root.setAttribute('aria-hidden', 'true');
  root.hidden = true;

  const floor = el('svg', { viewBox: '0 0 100 100', class: 'court-map__floor', focusable: 'false' });
  floor.append(
    el('circle', { cx: C, cy: C, r: RIM, class: 'court-map__arena' }),
    el('circle', { cx: C, cy: C, r: RIM - 9, class: 'court-map__seats' }),
    el('rect', {
      x: C - 7.5 * SCALE,
      y: C - 14 * SCALE,
      width: 15 * SCALE,
      height: 28 * SCALE,
      rx: 1,
      class: 'court-map__floor-line',
    }),
    el('line', { x1: C - 7.5 * SCALE, y1: C, x2: C + 7.5 * SCALE, y2: C, class: 'court-map__floor-line' }),
    el('circle', { cx: C, cy: C, r: 1.8 * SCALE, class: 'court-map__floor-line' }),
  );
  for (const side of [-1, 1]) {
    const y = C + side * 12.42 * SCALE;
    floor.append(
      el('line', { x1: C - 4, y1: y + side * 2, x2: C + 4, y2: y + side * 2, class: 'court-map__board' }),
      el('circle', { cx: C, cy: y, r: 2.1, class: 'court-map__hoop' }),
    );
  }
  const dots = new Map<RoomId, SVGCircleElement>();
  for (const [room, bearing] of TUNNEL_BEARINGS) {
    const rad = (bearing * Math.PI) / 180;
    const dot = el('circle', {
      cx: (C + RIM * Math.sin(rad)).toFixed(2),
      cy: (C - RIM * Math.cos(rad)).toFixed(2),
      r: 4.2,
      class: 'court-map__tunnel',
    });
    dot.style.fill = palettes[room]?.field ?? 'var(--blue)';
    dots.set(room, dot);
    floor.append(dot);
  }

  // The view: a faint wedge for what is in sight and the arrow itself, turned as one.
  const view = document.createElement('div');
  view.className = 'court-map__view';
  const sight = el('svg', { viewBox: '0 0 100 100', class: 'court-map__sight', focusable: 'false' });
  const half = (32 * Math.PI) / 180;
  const reach = 34;
  sight.append(
    el('path', {
      d: `M ${C} ${C} L ${(C - reach * Math.sin(half)).toFixed(2)} ${(C - reach * Math.cos(half)).toFixed(2)} A ${reach} ${reach} 0 0 1 ${(C + reach * Math.sin(half)).toFixed(2)} ${(C - reach * Math.cos(half)).toFixed(2)} Z`,
      class: 'court-map__wedge',
    }),
    el('path', { d: `M ${C} ${C - 9} L ${C + 5.5} ${C + 6} L ${C} ${C + 3} L ${C - 5.5} ${C + 6} Z`, class: 'court-map__arrow' }),
  );
  view.append(sight);
  root.append(floor, view);
  stage.append(root);

  let heading: number | null = null;
  let visible = false;
  let turned = Number.NaN;

  function show(): void {
    root.hidden = !(visible && heading !== null);
    if (heading === null) return;
    const deg = Math.round(heading * 10) / 10;
    if (deg === turned) return;
    turned = deg;
    view.style.transform = `rotate(${deg}deg)`;
  }

  return {
    setHeading(degrees) {
      heading = degrees !== null && Number.isFinite(degrees) ? degrees : null;
      show();
    },
    setFacing(room) {
      for (const [id, dot] of dots) {
        if (id === room) dot.setAttribute('data-facing', 'true');
        else dot.removeAttribute('data-facing');
      }
    },
    setVisible(next) {
      visible = next;
      show();
    },
    destroy() {
      root.remove();
    },
  };
}
