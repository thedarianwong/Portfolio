// The Press Conference's painted parts, drawn on canvases: the step-and-repeat wall and the table's name plate.
// The words are part of the 3D objects (the same words are in the page as HTML too).
import * as THREE from 'three/webgpu';
import { SITE_NAME } from '../names';
import type { QualityTier } from '../../types';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Pixels per metre of a wall's texture, per tier. */
const WALL_PPM: Record<QualityTier, number> = { high: 230, medium: 190, low: 130 };

function canvasOf(w: number, h: number): { canvas: HTMLCanvasElement; c: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  return c ? { canvas, c } : null;
}

const finish = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** DARIAN WONG and MYCAREER (the site's name, in capitals like the rest of the wall), repeated in offset rows, silver on blue, with a small ball between. No logos but the two names. */
export function paintWall(tier: QualityTier, wall: { width: number; height: number }): THREE.CanvasTexture | null {
  const w = Math.round(WALL_PPM[tier] * wall.width);
  const h = Math.round((w * wall.height) / wall.width);
  const made = canvasOf(w, h);
  if (!made) return null;
  const { canvas, c } = made;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1b46b4');
  g.addColorStop(1, '#122f7e');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const rowH = h / 6;
  const colW = rowH * 2.6; // the same lettering on a wall of any length
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let row = 0; row < 6; row++) {
    for (let col = -1; col < w / colW + 1; col++) {
      const x = (col + (row % 2 ? 0.5 : 0) + 0.5) * colW;
      const y = (row + 0.5) * rowH;
      const name = (row + col) % 2 === 0;
      c.font = `800 ${rowH * 0.2}px ${FONT}`;
      c.fillStyle = name ? '#e6ecf5' : '#aebfdc';
      c.fillText(name ? 'DARIAN WONG' : SITE_NAME.toUpperCase(), x, y - rowH * 0.1);
      // A small ball between the lines.
      c.strokeStyle = name ? '#e6ecf5' : '#aebfdc';
      c.lineWidth = rowH * 0.012;
      const r = rowH * 0.07;
      c.beginPath();
      c.arc(x, y + rowH * 0.16, r, 0, Math.PI * 2);
      c.moveTo(x - r, y + rowH * 0.16);
      c.lineTo(x + r, y + rowH * 0.16);
      c.moveTo(x, y + rowH * 0.16 - r);
      c.lineTo(x, y + rowH * 0.16 + r);
      c.stroke();
    }
  }
  return finish(canvas);
}

/** The name plate on the table. */
export function paintPlate(text: string): THREE.CanvasTexture | null {
  const made = canvasOf(512, 128);
  if (!made) return null;
  const { canvas, c } = made;
  c.fillStyle = '#a9b1bd';
  c.fillRect(0, 0, 512, 128);
  c.fillStyle = '#1a1d24';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `800 62px ${FONT}`;
  c.fillText(text, 256, 68);
  return finish(canvas);
}
