// The Retirement's dressing (docs/specs/m5-b1-the-retirement.md, section 3): the three jerseys painted like regular basketball jerseys
// (the short name across the chest, the big number under it, piping from the model's bands), the bars and ropes they hang from, and the
// spotlight's cone. A lazy chunk: it loads with the court's models and is applied while the court is covered. The lift, sway and settle are
// pure functions of `retire:rise` (retireLayout.ts); the ropes join the beams' mesh and take only their jersey's own light and the spot.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, output, cos, float, length, mix, normalLocal, normalWorld, positionLocal, positionWorld, sin, smoothstep, step, texture as tslTexture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bake } from './courtAudienceMesh';
import { JERSEY_SCALE, JERSEY_SIZE, liftPose, ROPE, SPOT_AT, type Hang, type RetireDress } from './retireLayout';
import { tagReveal, type RevealUniforms } from './revealNodes';
import { BAND_W, chestLayout, DIST_SCALE, halfWidthAt, MODEL_Y } from './jerseyShape';
import { markReadable } from './readable';

const FONT = '"Helvetica Neue", Helvetica, Arial, system-ui, sans-serif';
/** One atlas cell per jersey: the front of a 1.1 x 1.5 m jersey. */
const CELL = { w: 440, h: 600 } as const;

/** WCAG contrast of two "#RRGGBB" colours. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string): number => {
    const c = new THREE.Color(hex);
    const f = (v: number): number => {
      const s = THREE.ColorManagement.workingColorSpace === THREE.LinearSRGBColorSpace ? Math.pow(v, 1 / 2.2) : v;
      return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Cap height over font size for the sans stack (Helvetica, Arial); the painter lays letters out by their cap height. */
const CAP = 0.716;
/** Clear cloth kept between the name and the side bands, metres. */
const SIDE_CLEAR = 0.035;

/**
 * Where the name and number stand on a jersey cell, in canvas pixels (baselines) and sizes. Pure: the same numbers feed the test.
 * `outline` is whether the letters carry an outline stroke (its half width is ink above and below the cap height, and counts as letter).
 * The gap between the two lines is 0.4 of the name's cap height, clear of ink; at least half a cap height stays clear under the neck band.
 * If that does not fit, the name shrinks (to 90%) first, then the number (to 95%).
 */
export function jerseyLetters(measure: (text: string, px: number) => number, name: string, number: string, outline = false): { name: { px: number; base: number }; number: { px: number; base: number }; layout: ReturnType<typeof chestLayout>; nameCapM: number } {
  const { w, h } = CELL;
  const ppmY = h / (MODEL_Y.max - MODEL_Y.min); // the cell is the model's whole mesh (hem to the top of the hanger cord) and 1 m of width
  const ppmX = w;
  const py = (y: number): number => (1 - (y - MODEL_Y.min) / (MODEL_Y.max - MODEL_Y.min)) * h;
  const fitted = (text: string, max: number, width: number): number => {
    const wide = measure(text, max);
    return wide > width ? Math.floor((max * width) / wide) : Math.round(max);
  };
  const strokeOf = (px: number): number => (outline ? Math.max(4, px * 0.1) : 0);
  const ink = (px: number): number => (px * CAP + strokeOf(px)) / ppmY; // metres of ink, stroke included
  const place = (namePx: number, numPx: number): ReturnType<typeof chestLayout> => chestLayout(ink(namePx), ink(numPx), 0.4 * ((namePx * CAP) / ppmY));
  let numPx = fitted(number, h * 0.3, w * 0.6);
  let namePx = Math.round(h * 0.12);
  let layout = place(namePx, numPx);
  // The name is as big as it was, held back only by the cloth beside it (the side bands and the armholes).
  for (let i = 0; i < 3; i++) {
    const room = 2 * (halfWidthAt(layout.nameTop) - BAND_W - SIDE_CLEAR) * ppmX; // the narrowest the cloth is beside the name is at its top
    namePx = fitted(name, Math.min(h * 0.12, namePx * 1.5), Math.min(w * 0.66, room));
    layout = place(namePx, numPx);
  }
  const need = (px: number): number => 0.5 * ((px * CAP) / ppmY);
  const minName = Math.floor(namePx * 0.9);
  while (layout.clearTop < need(namePx) && namePx > minName) {
    namePx--;
    layout = place(namePx, numPx);
  }
  const minNum = Math.floor(numPx * 0.95);
  while (layout.clearTop < need(namePx) && numPx > minNum) {
    numPx--;
    layout = place(namePx, numPx);
  }
  // A baseline is the ink's bottom lifted by half the stroke.
  return {
    name: { px: namePx, base: py(layout.nameBottom) - strokeOf(namePx) / 2 },
    number: { px: numPx, base: py(layout.numberBottom) - strokeOf(numPx) / 2 },
    layout,
    nameCapM: (namePx * CAP) / ppmY,
  };
}

/** The words and number on a jersey cell: the name across the chest with clear cloth under the neck band, the big number under it, the pair centred between the neck band and the hem band; outlined where the trim is too close to the body. */
export function paintJersey(g: CanvasRenderingContext2D, x0: number, slot: { lettering: string; number: string; jersey: string; trim: string }): void {
  const { w } = CELL;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  const outline = contrast(slot.trim, slot.jersey) < 3;
  const measure = (text: string, px: number): number => {
    g.font = `800 ${px}px ${FONT}`;
    return g.measureText(text).width;
  };
  const text = slot.lettering.toUpperCase();
  const put = (t: string, px: number, base: number): void => {
    g.font = `800 ${px}px ${FONT}`;
    if (outline) {
      g.strokeStyle = contrast('#000000', slot.trim) > contrast('#ffffff', slot.trim) ? '#000000' : '#ffffff';
      g.lineWidth = Math.max(4, px * 0.1);
      g.strokeText(t, x0 + w / 2, base);
    }
    g.fillStyle = slot.trim;
    g.fillText(t, x0 + w / 2, base);
  };
  const at = jerseyLetters(measure, text, slot.number, outline);
  put(text, at.name.px, at.name.base);
  put(slot.number, at.number.px, at.number.base);
}

export function createRetirement({ model, hangs, spot, group, reveal, beams }: RetireDress): { setPose(i: number, bar: number, swing: number): void; setRise(rise: number): void; setSpot(level: number): void } {
  const rev = reveal as RevealUniforms;
  // Without a DOM (tests) the jerseys stay unpainted, like the court's other signs.
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
  const g = canvas?.getContext('2d') ?? null;
  if (canvas && g) {
    canvas.width = CELL.w * hangs.length;
    canvas.height = CELL.h;
    hangs.forEach((h, i) => paintJersey(g, i * CELL.w, h.slot));
  }
  const atlas = new THREE.CanvasTexture(canvas as HTMLCanvasElement);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;

  const source = (() => {
    let found: THREE.Mesh | null = null;
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !found) found = m;
    });
    return found as THREE.Mesh | null;
  })();
  if (!source) return { setPose: () => {}, setRise: () => {}, setSpot: () => {} };
  const geometry = bake(source, model);
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox as THREE.Box3;
  const size = bb.getSize(new THREE.Vector3());

  // A dark cloth would vanish into the dark roof: lift it to charcoal (the sheen below does the rest).
  const clothOf = (hex: string): THREE.Color => {
    const c = new THREE.Color(hex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    return hsl.l < 0.16 ? c.lerp(new THREE.Color('#4a4d57'), 0.85) : c;
  };
  hangs.forEach((h: Hang, i) => {
    const body = clothOf(h.slot.jersey);
    const trim = new THREE.Color(h.slot.trim);
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    const vc = attribute('color', 'vec4');
    const p = attribute('position', 'vec3');
    // The painted front is the model's -z side; the mesh is turned half a turn, so the visitor's right is the model's -x.
    const u = float(0.5).sub(p.x.sub((bb.min.x + bb.max.x) / 2).div(size.x));
    const v = p.y.sub(bb.min.y).div(size.y);
    const ink = tslTexture(atlas, vec2(u.add(i).div(hangs.length), v));
    const front = smoothstep(-0.3, -0.7, normalLocal.z).mul(ink.a);
    // The band along the outline (neck, armholes, sides, hem) takes the trim colour: piping. The body is shaded by the baked light.
    const tone = vc.x.div(0.8);
    // The band is where the distance to the outline (the model's UV u) is under BAND_W: one even width all round, smooth at the neck's point.
    const dist = attribute('uv', 'vec2').x.mul(DIST_SCALE);
    const band = float(1).sub(smoothstep(BAND_W - 0.003, BAND_W + 0.003, dist));
    const sheen = float(1).sub(v).mul(0.12).add(0.9); // a little more light toward the shoulders
    const cloth = mix(vec3(body.r, body.g, body.b).mul(tone.min(1)).mul(sheen), vec3(trim.r, trim.g, trim.b).mul(0.8), band);
    // The spotlight adds up to 45% on the middle one, strongest on the chest and falling off across the cloth: never so much that the maroon washes out.
    const fall = float(1).sub(length(vec2(u, v).sub(0.5)).mul(1.1));
    const lift = h.boost ? float(1).add((h.boost as unknown as ReturnType<typeof float>).mul(0.45).mul(fall.max(0.3))) : float(1);
    const level = h.level as unknown as ReturnType<typeof float>;
    // The letters take only their own level (no spotlight on top), so they stay clean and below the bloom.
    const letters = ink.rgb.mul(0.8).mul(level);
    mat.colorNode = mix(cloth.mul(0.65).mul(level).mul(lift), letters, front.mul(float(1).sub(band))) as never;
    const mesh = markReadable(new THREE.Mesh(geometry, mat));
    mesh.scale.setScalar(JERSEY_SCALE);
    mesh.position.y = -JERSEY_SIZE.h / 2;
    mesh.rotation.y = Math.PI;
    tagReveal(mesh, { kind: 'light', light: 'rafters' }, rev);
    h.group.add(mesh);
  });

  // Bars and ropes: each jersey hangs from a bar on two ropes up to the front beam. They join the beams' mesh (one draw): the beams stay where
  // they are, and the vertex shader puts a bar and its ropes where the jersey's pose says (a rigid bar at the pose, rope ends fixed on the beam).
  const parts: THREE.BufferGeometry[] = [];
  const tag = (g: THREE.BufferGeometry, v: { hang: number; who: number; base: [number, number]; top: number; side: number; at: [number, number] }): THREE.BufferGeometry => {
    const n = g.getAttribute('position').count;
    const fill = (name: string, size: number, f: (i: number) => number[]): void => {
      const a = new Float32Array(n * size);
      for (let i = 0; i < n; i++) a.set(f(i), i * size);
      g.setAttribute(name, new THREE.BufferAttribute(a, size));
    };
    const pos = g.getAttribute('position');
    // Packed into three attributes (a pipeline has 8 vertex buffers, and position and normal take two): flags, base and thickness, and where it hangs.
    fill('aA', 4, (i) => [v.hang, v.who, v.top ? (pos.getY(i) > 0 ? 1 : 0) : 0, v.side]);
    fill('aB', 4, (i) => [v.base[0] + (v.hang && !v.top ? pos.getX(i) : 0), v.base[1] + (v.hang && !v.top ? pos.getY(i) : 0), v.hang && v.top ? pos.getX(i) : 0, v.hang ? pos.getZ(i) : 0]);
    fill('aAt', 2, () => v.at);
    return g;
  };
  const beamParts = beams.geometry.index ? beams.geometry.toNonIndexed() : beams.geometry.clone();
  parts.push(tag(beamParts, { hang: 0, who: 0, base: [0, 0], top: 0, side: 0, at: [0, 0] }));
  const T = ROPE.thick;
  hangs.forEach((h, i) => {
    const at: [number, number] = [h.slot.x, h.slot.z];
    // The bar: rigid at the pose.
    parts.push(tag(new THREE.BoxGeometry(ROPE.barHalf * 2, T, T).toNonIndexed(), { hang: 1, who: i, base: [0, 0], top: 0, side: 0, at }));
    for (const side of [-1, 1]) {
      // A rope: its bottom end rigid on the bar's end, its top end fixed on the beam.
      const g = new THREE.BoxGeometry(T, 1, T).toNonIndexed();
      parts.push(tag(g, { hang: 1, who: i, base: [side * ROPE.ropeX, 0], top: 1, side: side * ROPE.ropeX, at }));
    }
  });
  const merged = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; })) as THREE.BufferGeometry;
  const bars = hangs.map((h) => ({ bar: uniform(h.slot.y + JERSEY_SIZE.h / 2), swing: uniform(0) }));
  const aA = attribute('aA', 'vec4') as unknown as ReturnType<typeof vec4>;
  const aB = attribute('aB', 'vec4') as unknown as ReturnType<typeof vec4>;
  const who = aA.y;
  const pick = (f: (b: (typeof bars)[number]) => unknown): ReturnType<typeof float> => {
    let v = f(bars[0]!) as ReturnType<typeof float>;
    for (let k = 1; k < bars.length; k++) v = mix(v, f(bars[k]!) as ReturnType<typeof float>, step(float(k - 0.5), who)) as unknown as ReturnType<typeof float>;
    return v;
  };
  const barY = pick((b) => b.bar);
  const sw = pick((b) => b.swing);
  const base = vec2(aB.x, aB.y);
  const thick = vec2(aB.z, aB.w);
  const at = attribute('aAt', 'vec2') as unknown as ReturnType<typeof vec2>;
  const bottom = vec3(at.x.add(base.x.mul(cos(sw))).sub(base.y.mul(sin(sw))).add(thick.x), barY.add(base.x.mul(sin(sw))).add(base.y.mul(cos(sw))), at.y.add(thick.y));
  const topP = vec3(at.x.add(aA.w).add(thick.x), float(ROPE.topY), thick.y.add(ROPE.topZ));
  const hung = mix(bottom, topP, aA.z);
  const barsMat = beams.material as THREE.MeshStandardNodeMaterial;
  barsMat.positionNode = mix(positionLocal, hung, aA.x) as never;
  // Ropes and bars are not lit by the arena (a pale steel in the blue key glowed): they show only the jersey's own light and the spot, so they are
  // nearly invisible in the dark, softly there around a lit jersey, and faint on the plain view. An unlit jersey has unlit ropes.
  const hang = aA.x;
  barsMat.colorNode = mix(vec3(0.08, 0.09, 0.11), vec3(0, 0, 0), hang) as never; // no diffuse from the arena on bars and ropes
  barsMat.roughnessNode = mix(float(0.85), float(1), hang) as never;
  barsMat.metalnessNode = float(0) as never;
  const own = (k: number): ReturnType<typeof float> => {
    const h = hangs[k]!;
    const level = h.level as unknown as ReturnType<typeof float>;
    return h.boost ? level.mul(float(1).add((h.boost as unknown as ReturnType<typeof float>).mul(0.8))) as unknown as ReturnType<typeof float> : level;
  };
  let lit = own(0);
  for (let k = 1; k < hangs.length; k++) lit = mix(lit, own(k), step(float(k - 0.5), who)) as unknown as ReturnType<typeof float>;
  const isRope = step(float(0.5), aA.w.abs()) as unknown as ReturnType<typeof float>;
  const warmGrey = vec3(0.5, 0.46, 0.4); // rope
  const metal = vec3(0.2, 0.21, 0.24); // the bar
  // No arena light at all on them (not even its specular): the output is the jersey's own light on the rope colour, under the rafters level.
  const rafters = (rev as unknown as Record<string, ReturnType<typeof float>>)['rafters'] as ReturnType<typeof float>;
  const ropeOut = mix(metal, warmGrey, isRope).mul(lit).mul(0.3).mul(rafters);
  barsMat.outputNode = vec4(mix(output.rgb.mul(rafters), ropeOut, hang), output.a) as never;
  barsMat.needsUpdate = true;
  beams.geometry = merged;
  beams.frustumCulled = false;
  const setPose = (i: number, bar: number, swing: number): void => {
    const b = bars[i];
    if (!b) return;
    b.bar.value = bar;
    b.swing.value = swing;
  };

  // The spotlight: a plain cone from the roof ring behind the visitor to the middle jersey; its length and aim follow the lift.
  const len = 30;
  const coneGeo = new THREE.ConeGeometry(1.7, len, 28, 1, true).translate(0, -len / 2, 0);
  const cone = new THREE.Mesh(coneGeo, (() => {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    m.colorNode = vec3(1, 0.93, 0.8) as never;
    // A faint haze: thin at the source, nothing near the eyes (it comes from behind the visitor), and soft at its edges where the surface turns away.
    const along = uv().y; // 1 at the source, 0 at the jersey
    const away = smoothstep(7, 15, length(positionWorld.sub(cameraPosition)));
    const edge = normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().pow(1.5);
    m.opacityNode = (spot as unknown as ReturnType<typeof float>).mul(0.05).mul(smoothstep(0, 0.35, along)).mul(float(0.35).add(along.mul(0.65))).mul(away).mul(edge) as never;
    return m;
  })());
  cone.position.set(SPOT_AT.x, SPOT_AT.y, SPOT_AT.z);
  cone.frustumCulled = false;
  cone.renderOrder = 5;
  cone.visible = false; // at rest there is no spotlight: no draw
  group.add(cone);
  const middle = hangs.find((h) => h.slot.slot === 'middle');
  const from = new THREE.Vector3(SPOT_AT.x, SPOT_AT.y, SPOT_AT.z);
  const to = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  const setRise = (rise: number): void => {
    if (!middle) return;
    const p = liftPose(rise);
    to.set(middle.slot.x, p.bar - JERSEY_SIZE.h / 2, middle.slot.z);
    const dir = to.clone().sub(from);
    cone.scale.y = dir.length() / len;
    cone.quaternion.setFromUnitVectors(down, dir.normalize());
  };
  setRise(1);
  return { setPose, setRise, setSpot: (level) => (cone.visible = level > 0.001) };
}
