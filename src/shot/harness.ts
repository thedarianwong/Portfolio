// Dev-only harness (shot-harness.html). A console bus, keyboard and pointer stand-ins for M3-C's
// gestures, and stills: ?beat=<FrontDoorBeat>, ?follow=<0..1>, ?reduced=1, ?misses=<n> (shots
// auto-missed first, so the widened window and the ghost arc can be tried by hand).
import type { FrontDoorBeat, HallEventName, HallEvents, ShotGesture } from '../types';
import { buildFlight } from './arc';
import { createFrontDoor } from './frontdoor';
import { decideShot } from './outcome';

const BEATS: readonly FrontDoorBeat[] = ['idle', 'aim', 'flight', 'rim', 'swish', 'miss', 'hint'];
const params = new URLSearchParams(window.location.search);

const events: Array<{ name: string; payload: unknown }> = [];
const listeners: Array<(name: HallEventName) => void> = [];
const bus = {
  emit<K extends HallEventName>(name: K, payload: HallEvents[K]): void {
    events.push({ name, payload });
    console.info(name, JSON.stringify(payload));
    for (const fn of listeners) fn(name);
  },
};

document.documentElement.style.cssText = 'height:100%;background:#000';
document.body.style.cssText = 'margin:0;height:100%;overflow:hidden';
const canvas = document.createElement('canvas');
canvas.style.cssText = 'display:block;width:100vw;height:100vh;touch-action:none';
document.body.appendChild(canvas);

const door = createFrontDoor({ bus, reducedMotion: params.get('reduced') === '1' });
door.mount(canvas);
Object.assign(window, { __harness: { door, events } });

const beat = BEATS.find((b) => b === params.get('beat'));
const follow = params.get('follow');
if (beat) door.stage(beat);
else if (follow !== null) door.followThrough(Number(follow));

// Keyboard: Left/Right aim, Up/Down power, Space shoots, Escape clears the arc.
const g: ShotGesture = { angle: 0, power: 0.55, source: 'keyboard' };
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') g.angle -= 0.04;
  else if (e.key === 'ArrowRight') g.angle += 0.04;
  else if (e.key === 'ArrowUp') g.power = Math.min(1, g.power + 0.04);
  else if (e.key === 'ArrowDown') g.power = Math.max(0, g.power - 0.04);
  else if (e.key === 'Escape') return door.aim(null);
  else if (e.key === ' ') {
    e.preventDefault();
    door.release({ ...g });
    return;
  } else return;
  door.aim({ ...g });
});

// Pointer: drag up to aim, let go to shoot. Power is release speed over the short side, per 0.5 s.
let down: { x: number; y: number; samples: Array<{ x: number; y: number; t: number }> } | null = null;
const gestureOf = (x: number, y: number, power: number): ShotGesture => {
  const dx = x - (down?.x ?? x);
  const dy = (down?.y ?? y) - y;
  return { angle: Math.atan2(dx, Math.max(1, dy)), power: Math.min(1, Math.max(0, power)), source: 'pointer' };
};
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, samples: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  down.samples.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  const short = Math.min(window.innerWidth, window.innerHeight);
  door.aim(gestureOf(e.clientX, e.clientY, (down.y - e.clientY) / short));
});
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const recent = down.samples.filter((s) => e.timeStamp - s.t <= 80);
  const first = recent[0] ?? down.samples[0];
  const short = Math.min(window.innerWidth, window.innerHeight);
  const dt = Math.max(1, e.timeStamp - (first?.t ?? e.timeStamp)) / 1000;
  const speed = Math.hypot(e.clientX - (first?.x ?? e.clientX), e.clientY - (first?.y ?? e.clientY)) / dt;
  const gesture = gestureOf(e.clientX, e.clientY, (speed / short) * 0.5);
  down = null;
  if (Math.abs(gesture.angle) > 1.4) return door.aim(null);
  door.release(gesture);
});

// ?misses=n: burn n misses through wide-left releases. Each next release waits for the previous
// shot:landed plus that miss's return to the hands, and retries until the door accepts it.
const burn = Math.max(0, Math.floor(Number(params.get('misses') ?? 0)));
if (burn > 0 && !beat && follow === null) {
  const wide: ShotGesture = { angle: -1.2, power: 0.1, source: 'keyboard' };
  const f = buildFlight(wide, decideShot(wide, 0));
  const returnMs = (f.duration - f.landedAt) * 1000 + 50;
  let left = burn;
  let taken = false;
  const shoot = (): void => {
    if (left <= 0) return;
    taken = false;
    door.release({ ...wide });
    if (taken) left -= 1;
    else window.setTimeout(shoot, 100); // still returning: try again shortly
  };
  listeners.push((name) => {
    if (name === 'shot:taken') taken = true;
    if (name === 'shot:landed') window.setTimeout(shoot, returnMs);
  });
  shoot();
}

document.documentElement.dataset.ready = '1';
