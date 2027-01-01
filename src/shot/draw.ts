// Canvas 2D drawing of the front door, straight on from the shooter's eyes: ball low in frame,
// hoop, net and backboard above, the dotted aim arc and the ghost arc. ADR-002 tokens only, no
// green, and never any text in the canvas (exhibit and hint copy is HTML).
import { DOOR, type Vec3 } from './arc';
import type { FeelSample } from './feel';
import { project, projectSegment, type DoorCamera, type Projected } from './view';

export interface DoorTokens {
  black: string;
  blue: string;
  blueBright: string;
  orange: string;
  text1: string;
  text2: string;
  line: string;
}

/** ADR-002 token values, used only when the CSS custom properties are missing (dev harness). */
export const TOKEN_FALLBACK: DoorTokens = {
  black: '#000000',
  blue: '#1E63C7',
  blueBright: '#5B93E6',
  orange: '#F06A1C',
  text1: '#F2F4F8',
  text2: '#A9B4C6',
  line: '#2A3A55',
};

const TOKEN_VARS: Record<keyof DoorTokens, string> = {
  black: '--black',
  blue: '--blue',
  blueBright: '--blue-bright',
  orange: '--orange',
  text1: '--text-1',
  text2: '--text-2',
  line: '--line',
};

/** Reads the tokens once from computed CSS; any missing one falls back to its ADR-002 value. */
export function readTokens(style: Pick<CSSStyleDeclaration, 'getPropertyValue'> | null): DoorTokens {
  const out = { ...TOKEN_FALLBACK };
  if (!style) return out;
  for (const key of Object.keys(TOKEN_VARS) as Array<keyof DoorTokens>) {
    const v = style.getPropertyValue(TOKEN_VARS[key]).trim();
    if (v) out[key] = v;
  }
  return out;
}

/** rgba() from a #rgb or #rrggbb token; other formats are returned unchanged. */
export function withAlpha(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return color;
  let hex = m[1] as string;
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
  const n = Number.parseInt(hex, 16);
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 1000) / 1000;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export interface DoorFrame {
  cam: DoorCamera;
  ball: { pos: Vec3; spin: number } | null;
  /** Dotted aim arc points (FR-2). */
  aim: readonly Vec3[] | null;
  /** Ghost arc points for the hint beat (FR-4). */
  ghost: readonly Vec3[] | null;
  feel: FeelSample;
  /** Horizontal direction of the last rim contact: where the rim dips. */
  contactDir: { x: number; z: number };
  /** 0..1 fade to black over everything (end of the follow-through). */
  dim: number;
}

export interface Surface {
  width: number;
  height: number;
  dpr: number;
}

type Ctx = CanvasRenderingContext2D;

const RIM_POINTS = 28;
const NET_STRINGS = 12;

function path(ctx: Ctx, pts: readonly (Projected | null)[]): void {
  let open = false;
  for (const p of pts) {
    if (!p) {
      open = false;
      continue;
    }
    if (open) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
    open = true;
  }
}

function line(ctx: Ctx, cam: DoorCamera, a: Vec3, b: Vec3): void {
  const s = projectSegment(cam, a, b);
  if (!s) return;
  ctx.moveTo(s[0].x, s[0].y);
  ctx.lineTo(s[1].x, s[1].y);
}

function backdrop(ctx: Ctx, f: DoorFrame, surf: Surface, t: DoorTokens): void {
  const centre = project(f.cam, { x: 0, y: DOOR.boardBottom + DOOR.boardHeight / 2, z: DOOR.boardZ });
  if (centre) {
    const r = Math.max(surf.width, surf.height) * 0.75;
    const g = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, r);
    g.addColorStop(0, withAlpha(t.blueBright, 0.34));
    g.addColorStop(0.45, withAlpha(t.blueBright, 0.14));
    g.addColorStop(1, withAlpha(t.blue, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-16, -16, surf.width + 32, surf.height + 32);
  }
  // The lane and baseline on the floor give depth without drawing an arena.
  const base = DOOR.boardZ + 1.2;
  const half = 2.45;
  ctx.beginPath();
  line(ctx, f.cam, { x: -half, y: 0, z: 0 }, { x: -half, y: 0, z: base });
  line(ctx, f.cam, { x: half, y: 0, z: 0 }, { x: half, y: 0, z: base });
  line(ctx, f.cam, { x: -half, y: 0, z: 0 }, { x: half, y: 0, z: 0 });
  line(ctx, f.cam, { x: -7.5, y: 0, z: base }, { x: 7.5, y: 0, z: base });
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function board(ctx: Ctx, f: DoorFrame, t: DoorTokens): void {
  const z = DOOR.boardZ;
  const hw = DOOR.boardWidth / 2;
  const y0 = DOOR.boardBottom;
  const y1 = y0 + DOOR.boardHeight;
  const quad = (x0: number, x1: number, b: number, top: number): (Projected | null)[] => [
    project(f.cam, { x: x0, y: b, z }),
    project(f.cam, { x: x1, y: b, z }),
    project(f.cam, { x: x1, y: top, z }),
    project(f.cam, { x: x0, y: top, z }),
    project(f.cam, { x: x0, y: b, z }),
  ];
  const mid = project(f.cam, { x: 0, y: (y0 + y1) / 2, z });
  const k = mid ? mid.scale : 1;
  ctx.beginPath();
  path(ctx, quad(-hw, hw, y0, y1));
  ctx.fillStyle = withAlpha(t.text1, 0.045);
  ctx.fill();
  ctx.strokeStyle = withAlpha(t.text2, 0.6);
  ctx.lineWidth = Math.max(1, 0.035 * k);
  ctx.stroke();
  ctx.beginPath();
  path(ctx, quad(-0.295, 0.295, DOOR.rim.y + 0.15, DOOR.rim.y + 0.6));
  ctx.strokeStyle = withAlpha(t.orange, 0.9);
  ctx.lineWidth = Math.max(1, 0.036 * k);
  ctx.stroke();
  // Bracket from the board to the back of the rim.
  ctx.beginPath();
  line(ctx, f.cam, { x: 0, y: DOOR.rim.y - 0.02, z }, { x: 0, y: DOOR.rim.y, z: DOOR.rim.z + DOOR.rimRadius });
  ctx.strokeStyle = withAlpha(t.text2, 0.5);
  ctx.stroke();
}

interface Hoop {
  rim: Vec3[];
  strings: Array<[Vec3, Vec3]>;
}

/** Rim and net in door metres, bent by the springs. */
export function hoopGeometry(feel: FeelSample, contactDir: { x: number; z: number }): Hoop {
  const { rim: c, rimRadius: r, netDepth } = DOOR;
  const contact = Math.atan2(contactDir.z, contactDir.x);
  const rim: Vec3[] = [];
  for (let i = 0; i <= RIM_POINTS; i++) {
    const a = (i / RIM_POINTS) * Math.PI * 2;
    const dip = feel.rimDip * Math.max(0, Math.cos(a - contact));
    rim.push({ x: c.x + Math.cos(a) * r, y: c.y - dip, z: c.z + Math.sin(a) * r });
  }
  const depth = netDepth + feel.netStretch;
  const ring = (radius: number, y: number, sway: number, offset: number) => (i: number): Vec3 => {
    const a = ((i + offset) / NET_STRINGS) * Math.PI * 2;
    return { x: c.x + Math.cos(a) * radius + sway, y, z: c.z + Math.sin(a) * radius };
  };
  const top = ring(r, c.y, 0, 0);
  const mid = ring(r * 0.82, c.y - depth * 0.5, feel.netSway * 0.5, 0.5);
  const bot = ring(r * 0.58, c.y - depth, feel.netSway, 0);
  const strings: Array<[Vec3, Vec3]> = [];
  for (let i = 0; i < NET_STRINGS; i++) {
    strings.push([top(i), mid(i)], [top(i + 1), mid(i)], [mid(i), bot(i)], [mid(i), bot(i + 1)]);
  }
  strings.push(...Array.from({ length: NET_STRINGS }, (_, i): [Vec3, Vec3] => [bot(i), bot(i + 1)]));
  return { rim, strings };
}

function hoopHalf(ctx: Ctx, f: DoorFrame, hoop: Hoop, t: DoorTokens, back: boolean): void {
  const behind = (z: number): boolean => z >= DOOR.rim.z;
  const centre = project(f.cam, DOOR.rim);
  const k = centre ? centre.scale : 1;
  ctx.beginPath();
  for (const [a, b] of hoop.strings) if (behind((a.z + b.z) / 2) === back) line(ctx, f.cam, a, b);
  ctx.strokeStyle = withAlpha(t.text1, back ? 0.4 : 0.7);
  ctx.lineWidth = Math.min(6, Math.max(0.8, 0.011 * k));
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.beginPath();
  const pts = hoop.rim.map((p) => (behind(p.z) === back ? project(f.cam, p) : null));
  path(ctx, pts);
  ctx.strokeStyle = t.orange;
  ctx.lineWidth = Math.min(14, Math.max(2, 0.035 * k));
  ctx.lineCap = 'round';
  ctx.stroke();
}

function ball(ctx: Ctx, f: DoorFrame, t: DoorTokens): void {
  if (!f.ball) return;
  const p = project(f.cam, f.ball.pos);
  if (!p) return;
  const r = DOOR.ballRadius * p.scale;
  if (r < 0.5) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = t.orange;
  ctx.fill();
  ctx.clip();
  // Seams turn with the spin; drawn in a local frame.
  ctx.translate(p.x, p.y);
  ctx.rotate(f.ball.spin);
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.moveTo(-r * 0.62, -r);
  ctx.quadraticCurveTo(-r * 0.18, 0, -r * 0.62, r);
  ctx.moveTo(r * 0.62, -r);
  ctx.quadraticCurveTo(r * 0.18, 0, r * 0.62, r);
  ctx.strokeStyle = withAlpha(t.black, 0.6);
  ctx.lineWidth = Math.max(0.75, r * 0.07);
  ctx.stroke();
  ctx.restore();
  // Light from above the hoop: a soft top highlight and a shadowed lower edge.
  const hl = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.4, 0, p.x - r * 0.3, p.y - r * 0.4, r * 0.95);
  hl.addColorStop(0, withAlpha(t.text1, 0.28));
  hl.addColorStop(1, withAlpha(t.text1, 0));
  const sh = ctx.createRadialGradient(p.x - r * 0.2, p.y - r * 0.3, r * 0.4, p.x, p.y, r * 1.05);
  sh.addColorStop(0, withAlpha(t.black, 0));
  sh.addColorStop(1, withAlpha(t.black, 0.5));
  for (const g of [sh, hl]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }
}

function aimDots(ctx: Ctx, f: DoorFrame, t: DoorTokens): void {
  if (!f.aim) return;
  const n = f.aim.length;
  f.aim.forEach((pt, i) => {
    const p = project(f.cam, pt);
    if (!p) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.min(5, Math.max(1.5, 0.028 * p.scale)), 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(t.text1, 0.85 - (0.7 * i) / Math.max(1, n - 1));
    ctx.fill();
  });
}

/**
 * The hint's ghost arc: a faint multiple-exposure photograph of the perfect shot. Hollow ball
 * outlines in the court's bright blue, growing more present toward the rim, joined by a fine
 * dashed path. Static, so it costs no frames while the visitor reads the HTML hint.
 */
function ghostArc(ctx: Ctx, f: DoorFrame, t: DoorTokens): void {
  if (!f.ghost || f.ghost.length === 0) return;
  const pts = [DOOR.release, ...f.ghost].map((p) => project(f.cam, p));
  ctx.save();
  ctx.beginPath();
  path(ctx, pts);
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = withAlpha(t.blueBright, 0.18);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);
  const n = f.ghost.length;
  f.ghost.forEach((pt, i) => {
    const p = project(f.cam, pt);
    if (!p) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, DOOR.ballRadius * p.scale, 0, Math.PI * 2);
    ctx.strokeStyle = withAlpha(t.blueBright, 0.08 + (0.2 * (i + 1)) / n);
    ctx.lineWidth = 1.25;
    ctx.stroke();
  });
  ctx.restore();
}

/** The swish flash: a small glow inside the rim, never the whole screen. */
function flash(ctx: Ctx, f: DoorFrame, t: DoorTokens): void {
  if (f.feel.flash <= 0) return;
  const c = project(f.cam, { x: DOOR.rim.x, y: DOOR.rim.y - DOOR.netDepth * 0.35, z: DOOR.rim.z });
  if (!c) return;
  const r = DOOR.rimRadius * 2.4 * c.scale;
  const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
  g.addColorStop(0, withAlpha(t.text1, 0.5 * f.feel.flash));
  g.addColorStop(0.5, withAlpha(t.blueBright, 0.22 * f.feel.flash));
  g.addColorStop(1, withAlpha(t.blueBright, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** True when the ball is at or inside the hoop, so the front rim and net draw over it. */
export function ballInsideHoop(pos: Vec3): boolean {
  return pos.z > DOOR.rim.z - DOOR.rimRadius - DOOR.ballRadius && pos.y < DOOR.rim.y + DOOR.ballRadius * 2;
}

export function drawDoor(ctx: Ctx, f: DoorFrame, surf: Surface, t: DoorTokens): void {
  ctx.setTransform(surf.dpr, 0, 0, surf.dpr, 0, 0);
  ctx.globalAlpha = 1;
  const W = surf.width, H = surf.height, hz = H * 0.79;
  const wall = ctx.createLinearGradient(0, 0, 0, hz);
  for (const [k, c] of [[0, '#27456c'], [0.5, '#4f6c94'], [0.8, '#a07f8c'], [1, '#d8966c']] as const) wall.addColorStop(k, c);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, hz);
  ctx.fillStyle = 'rgba(36, 26, 70, 0.22)';
  for (let x = 0; x < W; x += Math.max(70, W / 12)) ctx.fillRect(x, 0, 2, hz);
  ctx.fillStyle = '#b07e50';
  ctx.fillRect(0, hz - H * 0.085, W, H * 0.085);
  ctx.fillStyle = 'rgba(60, 34, 20, 0.35)';
  ctx.fillRect(0, hz - H * 0.085, W, 2);
  for (let x = 0; x < W; x += Math.max(70, W / 12)) ctx.fillRect(x, hz - H * 0.085, 2, H * 0.085);
  const fl = ctx.createLinearGradient(0, hz, 0, H);
  fl.addColorStop(0, '#d9a468');
  fl.addColorStop(1, '#80502f');
  ctx.fillStyle = fl;
  ctx.fillRect(0, hz, W, H - hz);
  ctx.strokeStyle = 'rgba(70, 38, 20, 0.3)';
  ctx.lineWidth = 1;
  for (let i = -24; i <= 24; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + (i * W) / 26, hz); ctx.lineTo(W / 2 + (i * W) / 7, H); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(7px)';
  for (let i = 0; i < 4; i++) {
    const x0 = W - H * 0.1 + i * H * 0.13, w = H * 0.075;
    const sg = ctx.createLinearGradient(x0, 0, x0 - H * 0.7, H);
    sg.addColorStop(0, 'rgba(255, 176, 78, 0.62)');
    sg.addColorStop(1, 'rgba(255, 160, 70, 0.1)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(x0, 0); ctx.lineTo(x0 + w, 0); ctx.lineTo(x0 + w * 1.5 - H * 0.75, H); ctx.lineTo(x0 - w * 0.5 - H * 0.75, H);
    ctx.fill();
  }
  const lk = ctx.createRadialGradient(W, 0, 0, W, 0, H * 0.75);
  lk.addColorStop(0, 'rgba(255, 150, 60, 0.6)');
  lk.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = lk;
  ctx.fillRect(0, 0, W, H);
  ctx.filter = 'none';
  for (let i = 0; i < 46; i++) {
    const a = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, b = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
    ctx.fillStyle = `rgba(255, 232, 190, ${0.15 + a * 0.4})`;
    ctx.beginPath();
    ctx.arc(W * (0.15 + b * 0.8), hz * a, 1 + b * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(surf.dpr, 0, 0, surf.dpr, f.feel.shakeX * surf.dpr, f.feel.shakeY * surf.dpr);

  backdrop(ctx, f, surf, t);
  board(ctx, f, t);
  const hoop = hoopGeometry(f.feel, f.contactDir);
  hoopHalf(ctx, f, hoop, t, true);
  ghostArc(ctx, f, t);
  const inside = f.ball !== null && ballInsideHoop(f.ball.pos);
  if (inside) ball(ctx, f, t);
  flash(ctx, f, t);
  hoopHalf(ctx, f, hoop, t, false);
  if (!inside) ball(ctx, f, t);
  aimDots(ctx, f, t);

  if (f.dim > 0) {
    ctx.setTransform(surf.dpr, 0, 0, surf.dpr, 0, 0);
    ctx.fillStyle = withAlpha(t.black, Math.min(1, f.dim));
    ctx.fillRect(0, 0, surf.width, surf.height);
  }
}
