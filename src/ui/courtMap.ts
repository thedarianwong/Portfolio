// The court's mini map (M5-C): a round map at the top right, as in a game. It shows the arena, the two hoops, a dot in
// each tunnel's room colour and an arrow at the centre that points where the visitor really looks. Display only:
// aria-hidden, no pointer events (the "Facing the ..." status says the same in words). The heading already arrives
// smoothly from the camera, so the arrow has no transition of its own and moves by transform alone.
import type { Palettes, RoomId } from '../types';

/**
 * Each tunnel's mouth on the floor, metres (x right, z back; the front hoop is at -z). Source:
 * docs/specs/m5-c-round-court.md "Notes on the rough version": the corners of the court, front pair z -17.9, back pair 17.9.
 */
export const TUNNEL_MOUTHS: ReadonlyArray<readonly [RoomId, number, number]> = [
  ['projects', -9.6, -17.9],
  ['work', 9.6, -17.9],
  ['research', 9.6, 17.9],
  ['press', -9.6, 17.9],
];
/** Where the visitor stands (0, 2.0): the arrow's centre. */
export const VISITOR_Z = 2.0;

/** Degrees clockwise from the front hoop, seen from the visitor's spot: what the arrow shows when it faces the mouth. */
export function bearingOf(x: number, z: number): number {
  return (Math.atan2(x, -(z - VISITOR_Z)) * 180) / Math.PI;
}

/** Map units (viewBox 0 to 100), 2 per metre. The oval bowl is about 18.4 m across the sides and 21 m at the ends. */
const C = 50;
const SCALE = 2;
const BOWL_X = 18.4 * SCALE;
const BOWL_Z = 21 * SCALE;
const AY = C + VISITOR_Z * SCALE;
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
    el('ellipse', { cx: C, cy: C, rx: BOWL_X, ry: BOWL_Z, class: 'court-map__arena' }),
    el('ellipse', { cx: C, cy: C, rx: BOWL_X - 8, ry: BOWL_Z - 8, class: 'court-map__seats' }),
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
  for (const [room, x, z] of TUNNEL_MOUTHS) {
    const dot = el('circle', {
      cx: (C + x * SCALE).toFixed(2),
      cy: (C + z * SCALE).toFixed(2),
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
  view.style.transformOrigin = `50% ${AY}%`;
  const sight = el('svg', { viewBox: '0 0 100 100', class: 'court-map__sight', focusable: 'false' });
  const half = (32 * Math.PI) / 180;
  const reach = 30;
  sight.append(
    el('path', {
      d: `M ${C} ${AY} L ${(C - reach * Math.sin(half)).toFixed(2)} ${(AY - reach * Math.cos(half)).toFixed(2)} A ${reach} ${reach} 0 0 1 ${(C + reach * Math.sin(half)).toFixed(2)} ${(AY - reach * Math.cos(half)).toFixed(2)} Z`,
      class: 'court-map__wedge',
    }),
    el('path', { d: `M ${C} ${AY - 9} L ${C + 5.5} ${AY + 6} L ${C} ${AY + 3} L ${C - 5.5} ${AY + 6} Z`, class: 'court-map__arrow' }),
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
