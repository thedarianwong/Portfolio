// Dev-only harness (scene-harness.html). Fixture exhibits, a console bus, ?place=, ?quality=, ?stats=1,
// ?lights=0|house|1 (reveal light levels: all dark, house sections only, all lit),
// ?real=1 (the real exhibits, for the flag titles),
// ?stop=0..4 puts the camera on a court stop (press, projects, hoop, work, research).
// ?walk=0|1|room:key:0.5,tunnel:0,room:move:3:0 (walk-in light and prop levels: all lights, or a list of name:level).
import { FIXTURE_EXHIBITS } from '../../tests/scene/fixtures';
import { EXHIBITS } from '../data/exhibits';
import { PALETTES } from '../data/palettes';
import { ROOM_NAMES } from '../data/schema';
import type { Exhibit, HallEventName, HallEvents, PlaceId } from '../types';
import { createHallScene } from './hall';
import { chooseTier, readSignals } from './quality';
import { HOUSE_LIGHTS, REVEAL_LIGHTS } from './reveal';
import { isRoomMove, isWalkLight, WALK_LIGHTS } from './walk';

const PLACES: readonly PlaceId[] = ['court', 'projects', 'work', 'research', 'education', 'personal', 'press'];
const params = new URLSearchParams(window.location.search);
const placeParam = params.get('place');
const place = PLACES.find((p) => p === placeParam) ?? 'court';

const events: Array<{ name: string; payload: unknown }> = [];
const bus = {
  emit<K extends HallEventName>(name: K, payload: HallEvents[K]): void {
    events.push({ name, payload });
    console.info(name, JSON.stringify(payload));
  },
};

document.documentElement.style.cssText = 'height:100%;background:#000';
document.body.style.cssText = 'margin:0;height:100%;overflow:hidden';
const canvas = document.createElement('canvas');
canvas.style.cssText = 'display:block;width:100vw;height:100vh;touch-action:none';
document.body.appendChild(canvas);

// ?work=4&lead=2&study=4 resizes the Locker room's two sides and the Film room's shelf (clones of the fixtures).
function sized(list: Exhibit[]): Exhibit[] {
  const counts: Array<[string | null, (e: Exhibit) => boolean]> = [
    ['work', (e) => e.room === 'work' && e.wall !== 'captain'],
    ['lead', (e) => e.room === 'work' && e.wall === 'captain'],
    ['study', (e) => e.room === 'research'],
  ];
  let out = list;
  for (const [name, test] of counts) {
    const want = params.get(name as string);
    if (want === null) continue;
    const of = out.filter(test);
    const rest = out.filter((e) => !test(e));
    const grown = Array.from({ length: Number(want) }, (_, i) => ({ ...(of[i % of.length] as Exhibit), id: `${name}-${i + 1}`, title: `${name} ${i + 1}` }));
    out = [...rest, ...grown];
  }
  return out;
}
const scene = createHallScene({ bus, exhibits: sized(params.get('real') === '1' ? EXHIBITS : FIXTURE_EXHIBITS), palettes: PALETTES, roomNames: ROOM_NAMES, hallOf: 'DARIAN WONG' });
const harness = { scene, events, async go(next: PlaceId) {
  await scene.attachRoom(next);
  scene.setCameraPose(scene.endFrame(next));
  await scene.renderNow();
} };
Object.assign(window, { __harness: harness });

async function start(): Promise<void> {
  await scene.init(canvas, chooseTier(readSignals(), window.location.search));
  const lights = params.get('lights');
  if (lights === '0' || lights === 'house') {
    for (const l of REVEAL_LIGHTS) scene.setLightLevel(l, 0);
    if (lights === 'house') for (const l of HOUSE_LIGHTS) scene.setLightLevel(l, 1);
  }
  const walk = params.get('walk');
  if (walk === '0' || walk === '1') for (const l of WALK_LIGHTS) scene.setLightLevel(l, Number(walk));
  else if (walk) {
    for (const part of walk.split(',')) {
      const at = part.lastIndexOf(':');
      const name = part.slice(0, at);
      if (isWalkLight(name) || isRoomMove(name)) scene.setLightLevel(name, Number(part.slice(at + 1)));
    }
  }
  await harness.go(place);
  const stop = Number(params.get('stop'));
  if (params.has('stop') && place === 'court') {
    scene.setCameraPose((scene.roomStops('court')[stop] ?? scene.roomStops('court')[2]!).pose);
    await scene.renderNow();
  }
  document.documentElement.dataset.ready = '1';
  if (params.get('stats') === '1') showStats();
}

function showStats(): void {
  const el = document.createElement('pre');
  el.style.cssText =
    'position:fixed;left:8px;top:8px;margin:0;padding:6px 8px;font:12px/1.4 ui-monospace,monospace;background:rgba(0,0,0,.6);color:#f2f4f8;pointer-events:none';
  document.body.appendChild(el);
  let frames = 0;
  let last = performance.now();
  let fps = 0;
  const tick = (now: number): void => {
    frames++;
    if (now - last >= 500) {
      fps = (frames * 1000) / (now - last);
      frames = 0;
      last = now;
      const s = scene.stats();
      el.textContent =
        `backend ${s.backend}  tier ${s.tier}  dpr ${s.pixelRatio}\n` +
        `draw calls ${s.drawCalls}  triangles ${s.triangles}  fps ${fps.toFixed(0)}\n` +
        `shadows ${s.shadows}  bloom ${s.bloom}\nbuilt ${s.built.join(', ')}  active ${s.active}`;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

start().catch((err: unknown) => {
  const name = err instanceof Error ? err.name : 'Error';
  document.documentElement.dataset.error = name;
  const el = document.createElement('p');
  el.style.cssText = 'color:#f2f4f8;font:14px sans-serif;padding:16px';
  el.textContent = `${name}: ${err instanceof Error ? err.message : String(err)}`;
  document.body.appendChild(el);
});
