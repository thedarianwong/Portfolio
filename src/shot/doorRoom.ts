// The door's gym at golden hour: wall, wood floor, late sun through the high windows. Static, so it is
// painted once per size into its own canvas and then copied each frame (the blur is the costly part).
// No Three.js, no text.
type Ctx = CanvasRenderingContext2D;

export interface RoomSize {
  width: number;
  height: number;
  dpr: number;
}

/** How far down the screen the floor starts, as a share of the height. */
const HORIZON = 0.79;
/** A gradient this far away has no visible curve over the screen: it reads as a straight ramp. */
const FAR = 20000;

/** A straight ramp from (0, y0) to (0, y1) across the full width. */
function ramp(ctx: Ctx, y0: number, y1: number, stops: readonly (readonly [number, string])[]): CanvasGradient {
  const dir = y1 >= y0 ? 1 : -1;
  const g = ctx.createRadialGradient(0, y0 - dir * FAR, FAR, 0, y0 - dir * FAR, FAR + Math.abs(y1 - y0));
  for (const [k, c] of stops) g.addColorStop(k, c);
  return g;
}

/** Wall, skirting, floor and boards. */
function shell(ctx: Ctx, W: number, H: number, hz: number): void {
  ctx.fillStyle = ramp(ctx, 0, hz, [[0, '#27456c'], [0.5, '#4f6c94'], [0.8, '#a07f8c'], [1, '#d8966c']]);
  ctx.fillRect(0, 0, W, hz);
  const step = Math.max(70, W / 12);
  ctx.fillStyle = 'rgba(36,26,70,0.22)';
  for (let x = 0; x < W; x += step) ctx.fillRect(x, 0, 2, hz);
  ctx.fillStyle = '#b07e50';
  ctx.fillRect(0, hz - H * 0.085, W, H * 0.085);
  ctx.fillStyle = 'rgba(60,34,20,0.35)';
  ctx.fillRect(0, hz - H * 0.085, W, 2);
  for (let x = 0; x < W; x += step) ctx.fillRect(x, hz - H * 0.085, 2, H * 0.085);
  ctx.fillStyle = ramp(ctx, hz, H, [[0, '#d9a468'], [1, '#80502f']]);
  ctx.fillRect(0, hz, W, H - hz);
  ctx.strokeStyle = 'rgba(70,38,20,0.3)';
  ctx.lineWidth = 1;
  for (let i = -24; i <= 24; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + (i * W) / 26, hz);
    ctx.lineTo(W / 2 + (i * W) / 7, H);
    ctx.stroke();
  }
}

/** The four soft shafts and the glow where the sun comes in. Drawn blurred, added to what is below. */
function sun(ctx: Ctx, W: number, H: number): void {
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(7px)';
  for (let i = 0; i < 4; i++) {
    const x0 = W - H * 0.1 + i * H * 0.13;
    const w = H * 0.075;
    // Each shaft fades along its own slant: a radial ramp centred far up the slant.
    const dx = -0.7, dy = 1, n = Math.hypot(dx, dy);
    const g = ctx.createRadialGradient(x0 - (dx / n) * FAR, -(dy / n) * FAR, FAR, x0 - (dx / n) * FAR, -(dy / n) * FAR, FAR + H * n);
    g.addColorStop(0, 'rgba(255,176,78,0.4)');
    g.addColorStop(1, 'rgba(255,160,70,0.06)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + w, 0);
    ctx.lineTo(x0 + w * 1.5 - H * 0.75, H);
    ctx.lineTo(x0 - w * 0.5 - H * 0.75, H);
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(W, 0, 0, W, 0, H * 0.75);
  glow.addColorStop(0, 'rgba(255,150,60,0.38)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.filter = 'blur(0px)';
}

/** Dust in the light: fixed positions, so every size paints the same motes. */
function motes(ctx: Ctx, W: number, hz: number): void {
  for (let i = 0; i < 46; i++) {
    const a = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const b = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
    ctx.fillStyle = `rgba(255,232,190,${0.15 + a * 0.4})`;
    ctx.beginPath();
    ctx.arc(W * (0.15 + b * 0.8), hz * a, 1 + b * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Paints the whole room, in CSS pixels; the caller has set the dpr transform. */
export function paintRoom(ctx: Ctx, width: number, height: number): void {
  const hz = height * HORIZON;
  shell(ctx, width, height, hz);
  sun(ctx, width, height);
  motes(ctx, width, hz);
  ctx.globalCompositeOperation = 'source-over';
}

/** Keeps the painted room for one size. Each frame is a single drawImage. */
export function createRoomCache(): (ctx: Ctx, surf: RoomSize) => void {
  let layer: HTMLCanvasElement | OffscreenCanvas | null = null;
  let key = '';
  return (ctx, surf) => {
    const k = `${surf.width}x${surf.height}@${surf.dpr}`;
    if (k !== key) {
      key = k;
      const w = Math.max(1, Math.round(surf.width * surf.dpr));
      const h = Math.max(1, Math.round(surf.height * surf.dpr));
      layer = null;
      if (typeof OffscreenCanvas !== 'undefined') layer = new OffscreenCanvas(w, h);
      else if (typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        layer = c;
      }
      const lc = layer?.getContext('2d') as Ctx | null;
      if (lc) {
        lc.setTransform(surf.dpr, 0, 0, surf.dpr, 0, 0);
        paintRoom(lc, surf.width, surf.height);
      } else layer = null;
    }
    if (layer) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(layer as CanvasImageSource, 0, 0);
      ctx.restore();
    } else {
      ctx.save();
      paintRoom(ctx, surf.width, surf.height); // no second canvas to keep it in (a test's fake): paint straight
      ctx.restore();
    }
  };
}
