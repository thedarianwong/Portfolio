/* global process, URL, window, Buffer, console */// Loads each court GLB once in a small three.js page, headless, in dark arena light, and saves three-quarter renders.
// Proves the export loads (GLTFLoader + MeshoptDecoder) and prints draw calls and triangles as the renderer counts them.
// Not a vitest test (no .test suffix). Run: node tests/scene/glb-preview.mjs <glb dir> <out dir> name[:hung] ...
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const [, , glbDir, outDir, ...names] = process.argv;
const root = resolve(new URL('../..', import.meta.url).pathname);
mkdirSync(outDir, { recursive: true });

const PAGE = `<!doctype html><html><body style="margin:0;background:#07090d">
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const W = 960, H = 720;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
window.run = async (name, hung, views) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090d);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/glb/' + name + '.glb');
  scene.add(gltf.scene);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  if (!hung) {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.5 }));
    floor.receiveShadow = true; scene.add(floor);
  }
  gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const R = Math.max(size.x, size.y, size.z);
  const key = new THREE.SpotLight(0xffe9d0, 7 * (R * 3.2) ** 2, 0, 0.55, 0.7, 2);
  key.position.set(mid.x - R * 0.6, box.max.y + R * 1.6, mid.z - R * 1.2); key.target.position.copy(mid);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005;
  const rim = new THREE.DirectionalLight(0x4a78ff, 0.8); rim.position.set(mid.x + R, mid.y + R * 0.5, mid.z + R * 1.5);
  scene.add(key, key.target, rim, new THREE.HemisphereLight(0x2a3552, 0x120c08, 0.5));
  const fill = new THREE.DirectionalLight(0xdfe6ff, 0.5); fill.target.position.copy(mid); scene.add(fill, fill.target);
  const cam = new THREE.PerspectiveCamera(views.length === 3 && views[0].length === 6 && views[0][0] === 0 ? 55 : 36, W / H, 0.05, 200);
  const shots = [];
  for (const view of views) {
    if (view.length === 6) { cam.position.set(view[0], view[1], view[2]); fill.position.set(view[0], view[1] + 0.5, view[2]); cam.lookAt(view[3], view[4], view[5]); renderer.render(scene, cam); shots.push(renderer.domElement.toDataURL('image/png')); continue; }
    const [az, el, dist] = view;
    const d = R * dist;
    cam.position.set(mid.x + Math.sin(az) * Math.cos(el) * d, mid.y + Math.sin(el) * d, mid.z - Math.cos(az) * Math.cos(el) * d);
    fill.position.copy(cam.position).add(new THREE.Vector3(0, R * 0.4, 0));
    cam.lookAt(mid); renderer.render(scene, cam);
    shots.push(renderer.domElement.toDataURL('image/png'));
  }
  const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, size: size.toArray().map((v) => +v.toFixed(2)) };
  gltf.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  return { shots, info };
};
window.runRow = async (views) => {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07090d);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [chair, people] = await Promise.all([loader.loadAsync('/glb/courtside_chair.glb'), loader.loadAsync('/glb/courtside_people.glb')]);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.5 }));
  floor.receiveShadow = true; scene.add(floor);
  const skins = [0xf1c9a5, 0xc68863, 0x8d5a3b, 0xe0ac86], hairs = [0x15110e, 0x3a2412, 0x6b4a2a, 0x22201e], shirts = [0x2a55b8, 0xb83a32, 0xd9d9d9, 0x2f8a6e, 0xd0a030, 0x6c4fb0, 0x1c1c22];
  const rnd = (n) => { let s = n * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };
  const r = rnd(7);
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group(); g.position.set((i - 4.5) * 0.78, 0, 0);
    g.add(chair.scene.clone(true));
    const v = i % 4, pg = new THREE.Group();
    people.scene.children.forEach((c) => {
      if (!c.name.startsWith('p' + v + '_')) return;
      const m = c.clone(); const tint = c.name.endsWith('skin') ? skins[Math.floor(r() * 4)] : c.name.endsWith('hair') ? hairs[Math.floor(r() * 4)] : shirts[Math.floor(r() * shirts.length)];
      m.material = c.material.clone(); m.material.color.setHex(tint); pg.add(m);
    });
    g.add(pg); g.rotation.y = (r() - 0.5) * 0.3; scene.add(g);
  }
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const key = new THREE.SpotLight(0xffe9d0, 14 * 100, 0, 0.7, 0.7, 2); key.position.set(-3, 9, -9); key.target.position.set(0, 0.8, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005;
  scene.add(key, key.target, new THREE.DirectionalLight(0x4a78ff, 0.8), new THREE.HemisphereLight(0x2a3552, 0x120c08, 0.6));
  const cam = new THREE.PerspectiveCamera(36, W / H, 0.05, 200); const shots = [];
  for (const v of views) { cam.position.set(v[0], v[1], v[2]); cam.lookAt(v[3], v[4], v[5]); renderer.render(scene, cam); shots.push(renderer.domElement.toDataURL('image/png')); }
  return { shots, info: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, size: [0, 0, 0] } };
};
window.runCut = async (views) => {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07090d);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [bowl, portal] = await Promise.all([loader.loadAsync('/glb/bowl_half.glb'), loader.loadAsync('/glb/portal.glb')]);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64).rotateX(-Math.PI / 2).scale(1, 1, 1.2), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.5 }));
  scene.add(floor);
  for (const m of [bowl.scene, portal.scene]) { scene.add(m); const l = m.clone(true); l.scale.x = -1; scene.add(l); }
  const tint = [0xff3a3a, 0x7a4fff, 0xff5aa0, 0xdddddd];
  scene.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; if (o.material.name === 'glow') o.material = new THREE.MeshBasicMaterial({ color: 0xff3a3a }); } });
  const key = new THREE.SpotLight(0xffe9d0, 40000, 0, 1.0, 0.7, 2); key.position.set(0, 26, 0); key.target.position.set(0, 0, 0);
  scene.add(key, key.target, new THREE.HemisphereLight(0x5a6aa0, 0x1a120c, 1.1), new THREE.PointLight(0xff3a3a, 120, 14, 2));
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.05, 200); const shots = [];
  for (const v of views) { cam.position.set(v[0], v[1], v[2]); cam.lookAt(v[3], v[4], v[5]); renderer.render(scene, cam); shots.push(renderer.domElement.toDataURL('image/png')); }
  return { shots };
};
window.ready = true;
</script></body></html>`;

const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html' };
const server = createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') { res.setHeader('content-type', 'text/html'); res.end(PAGE); return; }
  const file = url.startsWith('/glb/') ? join(resolve(glbDir), url.slice(5)) : join(root, url);
  if (!existsSync(file)) { res.statusCode = 404; res.end('nf'); return; }
  res.setHeader('content-type', mime[extname(file)] ?? 'application/octet-stream');
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${port}/`);
await page.waitForFunction('window.ready === true');
const VIEWS = [[-0.75, 0.35, 1.9], [0.8, 0.3, 1.9], [Math.PI + 0.5, 0.3, 1.9]];
// a tunnel portal: from the court at an angle, straight on from the visitor's side, and from inside the mouth looking out of the corridor end
const PORTAL_VIEWS = [[Math.PI + 0.6, 0.12, 1.5], [0, 1.6, 9, 0, 2.2, 0], [0.9, 1.5, 0.6, -0.3, 1.4, -8]];
// the bowl half, from the visitor's standing spot: the front-right gap, the side, the back-right gap
const BOWL_VIEWS = [[0, 1.6, 2, 9.6, 3.2, -17.9], [0, 1.6, 2, 18, 3.5, -2], [0, 1.6, 2, 9.6, 3.2, 17.9]];
const FRONT_VIEWS = [[-0.35, 0.08, 2.4], [0.5, 0.05, 2.4], [0, 0, 2.2]]; // a flat hanging thing seen face on
const HUNG_VIEWS = [[-0.75, -0.3, 1.7], [0.8, -0.45, 1.5], [Math.PI + 0.5, 0.25, 1.9]]; // hung things are seen from below
for (const spec of names) {
  const [name, flag] = spec.split(':');
  if (name === 'cut') {
    const V = [[0, 1.6, 2, 9.6, 2.6, -17.9], [0, 1.6, 2, -9.6, 2.6, -17.9], [0, 1.6, 2, 9.6, 2.6, 17.9], [4, 1.6, -9, 9.6, 2.2, -17.9], [8.5, 1.7, -14.5, 9.6, 2.0, -18.5], [9.6, 9, -8, 9.6, 2, -19]];
    const rr = await page.evaluate((v) => window.runCut(v), V);
    rr.shots.forEach((s, i) => writeFileSync(join(outDir, `cut-${i}.png`), Buffer.from(s.split(',')[1], 'base64')));
    console.log('cut: six views');
    continue;
  }
  if (name === 'audience') {
    const rr = await page.evaluate((v) => window.runRow(v), [[0, 1.5, -8, 0, 0.8, 0], [0.9, 1.0, -2.2, 0.3, 0.7, 0], [-1.6, 1.0, -2.0, -0.4, 0.75, 0]]);
    rr.shots.forEach((s, i) => writeFileSync(join(outDir, `audience-${i}.png`), Buffer.from(s.split(',')[1], 'base64')));
    console.log('audience: row of ten at 8 m, close ups; drawCalls', rr.info.calls, 'triangles', rr.info.triangles);
    continue;
  }
  const r = await page.evaluate(([n, h, v]) => window.run(n, h, v), [name, flag === 'hung' || flag === 'front', flag === 'front' ? FRONT_VIEWS : flag === 'hung' ? HUNG_VIEWS : flag === 'portal' ? PORTAL_VIEWS : flag === 'bowl' ? BOWL_VIEWS : VIEWS]);
  r.shots.forEach((s, i) => writeFileSync(join(outDir, `${name}-${i}.png`), Buffer.from(s.split(',')[1], 'base64')));
  console.log(`${name}: drawCalls ${r.info.calls} (per view, shadow pass included), triangles ${r.info.triangles}, bbox ${r.info.size.join(' x ')}`);
}
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'console clean');
await browser.close();
server.close();
