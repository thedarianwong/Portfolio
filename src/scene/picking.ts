// Picking: raycast meshes that carry userData.pick. A tap emits scene:picked once; pick() never emits.
import { Camera, Object3D, Raycaster, Vector2 } from 'three/webgpu';
import type { PickTarget, EventBus } from '../types';

const ROOMS = ['projects', 'work', 'research', 'education', 'personal', 'press'];
const CATEGORIES = ['real-consumers', 'data', 'software'];

export const TAP_MAX_MOVE_PX = 8;
export const TAP_MAX_MS = 400;

/** Validates userData.pick and returns a fresh PickTarget, or null when absent or malformed. */
export function pickTargetOf(userData: unknown): PickTarget | null {
  if (typeof userData !== 'object' || userData === null) return null;
  const p = (userData as { pick?: unknown }).pick;
  if (typeof p !== 'object' || p === null) return null;
  const t = p as Record<string, unknown>;
  switch (t.kind) {
    case 'room':
      return typeof t.room === 'string' && ROOMS.includes(t.room) ? { kind: 'room', room: t.room as never } : null;
    case 'category':
      return typeof t.category === 'string' && CATEGORIES.includes(t.category)
        ? { kind: 'category', category: t.category as never }
        : null;
    case 'exhibit':
      return typeof t.id === 'string' && t.id !== '' ? { kind: 'exhibit', id: t.id } : null;
    case 'jersey':
    case 'spot':
      return typeof t.id === 'string' && t.id !== '' ? { kind: t.kind, id: t.id } : null;
    default:
      return null;
  }
}

export interface PointerSample {
  x: number;
  y: number;
  t: number;
}

/** A tap is a pointerup within 8 px and 400 ms of its pointerdown. */
export function isTap(down: PointerSample, up: PointerSample): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) <= TAP_MAX_MOVE_PX && up.t - down.t <= TAP_MAX_MS;
}

export interface PickerOptions {
  canvas: HTMLCanvasElement;
  camera: Camera;
  /** Current pickable meshes; the picker filters out ones whose ancestors are hidden. */
  pickables: () => readonly Object3D[];
  bus: Pick<EventBus, 'emit'>;
}

export interface Picker {
  pick(clientX: number, clientY: number): PickTarget | null;
  dispose(): void;
}

function isShown(o: Object3D | null): boolean {
  for (let n = o; n; n = n.parent) if (!n.visible && n.userData.pickProxy !== true) return false;
  return true;
}

export function createPicker({ canvas, camera, pickables, bus }: PickerOptions): Picker {
  const raycaster = new Raycaster();
  const ndc = new Vector2();

  const pick = (clientX: number, clientY: number): PickTarget | null => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
    // The list first: asking for it brings the layout and the camera's matrices up to date (hall.ts), and the ray is cast from those.
    const list = pickables().filter((o) => isShown(o));
    raycaster.setFromCamera(ndc, camera);
    for (const hit of raycaster.intersectObjects(list, false)) {
      const target = pickTargetOf(hit.object.userData);
      if (target) return target;
    }
    return null;
  };

  let down: PointerSample | null = null;
  const onDown = (e: PointerEvent): void => {
    down = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  };
  const onUp = (e: PointerEvent): void => {
    const start = down;
    down = null;
    if (!start || !isTap(start, { x: e.clientX, y: e.clientY, t: e.timeStamp })) return;
    const target = pick(e.clientX, e.clientY);
    if (target) bus.emit('scene:picked', { target });
  };
  const onMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : '';
  };
  const onCancel = (): void => {
    down = null;
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointercancel', onCancel);

  return {
    pick,
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.style.cursor = '';
    },
  };
}
