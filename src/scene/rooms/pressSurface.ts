// The Press Conference's surfaces (M6-B): painted, procedural, per tier, no download. The same family as the Hall of Fame's
// speckled stone: a base colour, a hand of deterministic noise and dark seams. Wood grain and plank seams for the stage, panels
// and doors; a soft woven carpet for the floor; a faint plaster speckle for the side walls.
// Each painter returns one tile (a metre across, repeated) or null without a DOM, and the room keeps its plain colours then.
import * as THREE from 'three/webgpu';
import { float, normalWorld, positionWorld, select, texture } from 'three/tsl';
import type { QualityTier } from '../../types';

/** Pixels across one tile, per tier. Lower tiers cost less memory and bandwidth; the look is the same. */
export const TILE_PX: Readonly<Record<QualityTier, number>> = { high: 256, medium: 192, low: 128 };

/** Metres one tile covers on each surface: a plank board, a carpet weave, a plaster patch. */
export const TILE_METRES = { wood: 1.2, carpet: 0.9, plaster: 2 } as const;

function rngOf(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasOf(px: number): { c: HTMLCanvasElement; x: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const x = c.getContext('2d');
  return x ? { c, x } : null;
}

/** `hex` moved toward black (k < 0) or white (k > 0), as a css colour. */
export function shade(hex: number, k: number): string {
  const t = k < 0 ? 0 : 255;
  const a = Math.abs(k);
  const ch = (v: number): number => Math.round(v + (t - v) * a);
  return `rgb(${ch((hex >> 16) & 255)},${ch((hex >> 8) & 255)},${ch(hex & 255)})`;
}

/**
 * Wood: `planks` boards across the tile with their grain running along x, each board a touch lighter or darker, its own
 * seam between boards and a butt joint part-way along, a few long dark grain lines and a little speckle.
 */
export function paintWood(tier: QualityTier, hex: number, planks = 5, seed = 7): HTMLCanvasElement | null {
  const px = TILE_PX[tier];
  const made = canvasOf(px);
  if (!made) return null;
  const { c, x } = made;
  const rnd = rngOf(seed);
  const h = px / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * h;
    x.fillStyle = shade(hex, (rnd() - 0.5) * 0.16);
    x.fillRect(0, y, px, h);
    // grain: long thin lines along the board, darker and lighter
    const lines = tier === 'low' ? 5 : 9;
    for (let g = 0; g < lines; g++) {
      x.strokeStyle = shade(hex, rnd() < 0.6 ? -0.22 : 0.16);
      x.globalAlpha = 0.1 + rnd() * 0.16;
      x.lineWidth = 0.6 + rnd() * 1.1;
      const gy = y + rnd() * h;
      x.beginPath();
      x.moveTo(0, gy);
      x.bezierCurveTo(px * 0.3, gy + (rnd() - 0.5) * h * 0.35, px * 0.65, gy + (rnd() - 0.5) * h * 0.35, px, gy + (rnd() - 0.5) * 2);
      x.stroke();
    }
    x.globalAlpha = 1;
    // the butt joint, at a different place on each board
    x.fillStyle = shade(hex, -0.5);
    x.globalAlpha = 0.55;
    x.fillRect(Math.floor(rnd() * px), y, 1.5, h);
    x.globalAlpha = 1;
  }
  // the seams between boards (the tile wraps, so the last seam is the tile's edge)
  x.fillStyle = shade(hex, -0.55);
  x.globalAlpha = 0.6;
  for (let i = 0; i < planks; i++) x.fillRect(0, i * h, px, 1.5);
  x.globalAlpha = 1;
  speckle(x, px, rnd, tier === 'low' ? 250 : 600, 0.09);
  return c;
}

/** A soft woven carpet: a weave of small cells a touch lighter and darker in a checker, a fibre speckle, nothing bold. */
export function paintCarpet(tier: QualityTier, hex: number, seed = 11): HTMLCanvasElement | null {
  const px = TILE_PX[tier];
  const made = canvasOf(px);
  if (!made) return null;
  const { c, x } = made;
  const rnd = rngOf(seed);
  x.fillStyle = shade(hex, 0);
  x.fillRect(0, 0, px, px);
  const cell = Math.max(3, Math.round(px / 48)); // 48 weave cells across a tile
  for (let j = 0; j * cell < px; j++)
    for (let i = 0; i * cell < px; i++) {
      x.fillStyle = shade(hex, (i + j) % 2 ? 0.05 : -0.05);
      x.globalAlpha = 0.55;
      x.fillRect(i * cell, j * cell, cell - 1, cell - 1);
    }
  x.globalAlpha = 1;
  speckle(x, px, rnd, tier === 'low' ? 900 : 2600, 0.1);
  return c;
}

/** Plaster: the wall colour with a faint speckle and the odd slow patch. Calm. */
export function paintPlaster(tier: QualityTier, hex: number, seed = 5): HTMLCanvasElement | null {
  const px = TILE_PX[tier];
  const made = canvasOf(px);
  if (!made) return null;
  const { c, x } = made;
  const rnd = rngOf(seed);
  x.fillStyle = shade(hex, 0);
  x.fillRect(0, 0, px, px);
  for (let i = 0; i < 6; i++) {
    const g = x.createRadialGradient(rnd() * px, rnd() * px, 0, rnd() * px, rnd() * px, px * 0.5);
    g.addColorStop(0, shade(hex, rnd() < 0.5 ? 0.05 : -0.05));
    g.addColorStop(1, shade(hex, 0));
    x.globalAlpha = 0.5;
    x.fillStyle = g;
    x.fillRect(0, 0, px, px);
  }
  x.globalAlpha = 1;
  speckle(x, px, rnd, tier === 'low' ? 300 : 900, 0.07);
  return c;
}

function speckle(x: CanvasRenderingContext2D, px: number, rnd: () => number, n: number, alpha: number): void {
  for (let i = 0; i < n; i++) {
    x.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * alpha})`;
    x.fillRect(rnd() * px, rnd() * px, 1.5, 1.5);
  }
}

/** A tile as a repeating sRGB texture. The caller owns it. */
export function tileTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/**
 * The colour of a tile laid on a box or plane by where the point is in the world, not by the mesh's own 0..1 uv, so a long wall
 * and a short step have the same board width. Tops use x and z, sides the two axes they span. `vertical` turns the grain upright.
 */
export function worldTile(tex: THREE.Texture, metres: number, vertical = false): unknown {
  const n = normalWorld.abs();
  const p = positionWorld;
  const flat = select(n.y.greaterThan(0.6), p.xz, select(n.x.greaterThan(n.z), p.zy, p.xy));
  const uv = (vertical ? flat.yx : flat).div(float(metres));
  return texture(tex, uv as never).rgb;
}
