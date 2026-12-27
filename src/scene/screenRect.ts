// Pure screen-space maths for SceneApi.screenRect (M4). No three.js import: hall.ts projects the box
// corners and passes them in.
import type { PickTarget, ScreenRect } from '../types';

export interface ProjectedPoint {
  /** Normalised device coordinates, -1 .. 1, y up. */
  x: number;
  y: number;
  /** True when the point is at or behind the camera's near plane, where the projection means nothing. */
  behind: boolean;
}

export interface Viewport {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Same target, same key: what a pickable's userData.pick is compared with. */
export function pickKey(t: PickTarget): string {
  switch (t.kind) {
    case 'room':
      return `room:${t.room}`;
    case 'category':
      return `category:${t.category}`;
    case 'exhibit':
      return `exhibit:${t.id}`;
    default:
      return `${t.kind}:${t.id}`;
  }
}

/**
 * The box around the projected points in CSS px of the viewport, or null when there are none, any is
 * behind the camera, or the box lies wholly outside the viewport. A box partly off screen is returned whole.
 */
export function screenRectOf(points: readonly ProjectedPoint[], view: Viewport): ScreenRect | null {
  if (points.length === 0 || points.some((p) => p.behind || !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    const x = view.left + (p.x * 0.5 + 0.5) * view.width;
    const y = view.top + (0.5 - p.y * 0.5) * view.height;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  if (x1 <= view.left || x0 >= view.left + view.width || y1 <= view.top || y0 >= view.top + view.height) return null;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}
