import type { Camera, Viewport } from './types';

/**
 * Sets the canvas transform so world-space point (cam.x, cam.y) lands at the
 * centre of the viewport, scaled by cam.zoom and rotated by cam.rot. Resets
 * the transform first, so it is safe to call once per frame.
 *
 * This is the piece v1 never had: without a camera every shot is a locked-off
 * wide, which is the main reason v1 reads as a canvas demo rather than as
 * motion design.
 */
export function applyCamera(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  vp: Viewport,
): void {
  ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
  ctx.translate(vp.w / 2, vp.h / 2);
  ctx.rotate(cam.rot);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
}

/**
 * Depth parallax. Far particles (z -> 1) are pulled toward the camera centre
 * so they traverse less screen distance during a camera move, which is what
 * reads as depth. z = 0 is a no-op.
 */
export function parallax(
  x: number,
  y: number,
  z: number,
  cam: Camera,
  amount = 0.3,
): { x: number; y: number } {
  const f = 1 - z * amount;
  return {
    x: cam.x + (x - cam.x) * f,
    y: cam.y + (y - cam.y) * f,
  };
}

export function centeredCamera(vp: Viewport): Camera {
  return { x: vp.w / 2, y: vp.h / 2, zoom: 1, rot: 0 };
}

export function lerpCamera(a: Camera, b: Camera, k: number): Camera {
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    zoom: a.zoom + (b.zoom - a.zoom) * k,
    rot: a.rot + (b.rot - a.rot) * k,
  };
}
