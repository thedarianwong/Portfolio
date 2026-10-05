/**
 * Three candidate hero objects, each a signed distance field raymarched in a
 * fragment shader.
 *
 * Why shaders rather than a mesh: the award-winning sites this is chasing get
 * their look from custom shading far more than from their 3D engine, and a
 * procedural object is ~4KB instead of a multi-megabyte GLB with textures.
 * More importantly it stays a PURE FUNCTION of its uniforms, so it inherits
 * the one-clock property the rest of the hero depends on -- scroll backwards
 * or seek cold and it renders identically, which a GLB on its own animation
 * clock would not.
 *
 * `uTime` is the one non-scroll input, and it exists so the object is alive
 * when the page is still. It is still deterministic: the video export derives
 * it from the frame index rather than a wall clock.
 */

/** Shared preamble: uniforms, SDF primitives, noise, and the lighting rig. */
const HEAD = `
precision highp float;

uniform vec2  uRes;
uniform float uAct;    // continuous act position, scroll-owned
uniform float uTime;   // ambient seconds
uniform float uDark;   // 1 = dark terminal, 0 = paper
uniform vec3  uAccent;

mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 rotY(vec3 p, float a){ p.xz = rot2(a) * p.xz; return p; }
vec3 rotX(vec3 p, float a){ p.yz = rot2(a) * p.yz; return p; }

float sdSphere(vec3 p, float r){ return length(p) - r; }
float sdTorus(vec3 p, vec2 t){
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}
float sdRoundBox(vec3 p, vec3 b, float r){
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

/**
 * Ray against the object's bounding sphere. Almost every pixel on screen
 * misses the object entirely, so this test is what makes a full-screen
 * raymarch affordable -- without it we would march 72 steps of empty space
 * for ~80% of the framebuffer.
 */
bool hitSphere(vec3 ro, vec3 rd, float r, out float t0, out float t1){
  float b = dot(ro, rd);
  float c = dot(ro, ro) - r * r;
  float h = b * b - c;
  if (h < 0.0) return false;
  h = sqrt(h);
  t0 = -b - h;
  t1 = -b + h;
  return t1 > 0.0;
}

/**
 * A procedural environment, not a light sum. Metal reads as metal because of
 * what it REFLECTS, so two hard strip lights over a gradient sell the surface
 * far better than a diffuse term would.
 */
vec3 envColor(vec3 rd, vec3 accent){
  float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 sky = mix(vec3(0.030, 0.032, 0.040), vec3(0.26, 0.27, 0.32), up);
  // A broad soft panel just above the horizon. Studio product shots are lit
  // this way and it is what gives a curved surface its long travelling
  // highlight instead of a single hot dot.
  sky += vec3(0.30, 0.31, 0.36) * pow(max(0.0, 1.0 - abs(rd.y - 0.22) * 3.4), 3.0);
  float s1 = pow(max(0.0, dot(rd, normalize(vec3(-0.55, 0.78, 0.30)))), 26.0);
  float s2 = pow(max(0.0, dot(rd, normalize(vec3( 0.70, 0.26, -0.50)))), 11.0);
  float s3 = pow(max(0.0, dot(rd, normalize(vec3( 0.10, -0.90, 0.35)))), 18.0);
  return sky + vec3(1.0) * s1 * 2.1 + accent * s2 * 1.05 + accent * s3 * 0.35;
}
`;

/** Marching, shading and compositing. Identical for every variant. */
const MAIN = `
vec3 calcNormal(vec3 p){
  vec2 e = vec2(0.0016, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)
  ));
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y * 2.0;

  // Placement is a function of the act: the object owns the frame while it is
  // the hero, then yields -- smaller and further out -- so the content acts
  // stay readable instead of competing with it.
  float yield_ = smoothstep(0.0, 1.0, clamp(uAct, 0.0, 1.0));

  // uv is normalised by HEIGHT, so x only spans +/-aspect. On a 390x844 phone
  // that is +/-0.46 -- a centre of 0.52 is literally off the side of the
  // frame, which is exactly how the first pass put the object through the
  // middle of the headline. Placement has to be chosen per aspect, not once.
  float narrow = smoothstep(1.10, 0.75, uRes.x / uRes.y);

  // Landscape: beside the headline, then away to the right edge.
  vec2  cWide = mix(vec2(0.52, -0.02), vec2(1.34, 0.10), yield_);
  float sWide = mix(1.00, 0.82, yield_);
  // Portrait: above the headline in the empty upper third, and much smaller
  // -- a larger scale narrows the field of view, so this value shrinks it.
  vec2  cTall = mix(vec2(0.04, 0.60), vec2(0.42, 0.74), yield_);
  float sTall = mix(0.52, 0.42, yield_);

  vec2  centre = mix(cWide, cTall, narrow);
  float scale  = mix(sWide, sTall, narrow);
  uv = (uv - centre) / scale;

  vec3 ro = vec3(0.0, 0.0, 3.2);
  vec3 rd = normalize(vec3(uv, -2.45));

  float t0, t1;
  if (!hitSphere(ro, rd, BOUND, t0, t1)) { gl_FragColor = vec4(0.0); return; }

  float t = max(t0, 0.0);
  float minD = 1e9;
  float tBest = t;
  for (int i = 0; i < 72; i++) {
    float d = map(ro + rd * t);
    if (d < minD) { minD = d; tBest = t; }
    if (d < 0.0012) break;
    t += max(d, 0.0009);
    if (t > t1) break;
  }

  // Antialiasing straight off the distance field: a near-miss pixel gets
  // partial coverage, which is cheaper and cleaner than MSAA on a full-screen
  // quad and is why the context asks for antialias:false.
  float aa = 1.0 - smoothstep(0.0, 0.0035, minD);
  if (aa <= 0.002) { gl_FragColor = vec4(0.0); return; }

  vec3 p = ro + rd * tBest;
  vec3 n = calcNormal(p);
  vec3 col = material(p, n, rd);

  // On paper the object has to sit DARKER than its ground or it disappears;
  // on the dark terminal it has to glow. Same geometry, inverted role.
  col = mix(col * 0.42, col, uDark);

  // Once it has yielded it also steps back in weight, so it reads as depth
  // behind the content rather than something competing with it.
  float presence = mix(1.0, 0.45, yield_);
  float a = aa * presence;
  gl_FragColor = vec4(col * a, a);   // premultiplied, matches the context
}
`;

/* ------------------------------------------------------------------ 01 */

/**
 * INGOT -- a machined slab of dark metal with a chart etched into its face.
 * The literal reading of the brief: Darian as a traded asset, an object with
 * mass. Lowest risk, closest to the terminal the rest of the page already is.
 */
const INGOT = `
#define BOUND 1.15

float turnY(){ return 0.35 + uAct * 0.42 + uTime * 0.07; }
float turnX(){ return -0.16 + sin(uTime * 0.13) * 0.045; }

vec3 toObj(vec3 v){ return rotX(rotY(v, turnY()), turnX()); }

float map(vec3 p){
  return sdRoundBox(toObj(p), vec3(0.40, 0.70, 0.085), 0.03);
}

vec3 material(vec3 p, vec3 n, vec3 rd){
  vec3 q = toObj(p);
  // toObj is a pure rotation, so it transforms the normal as well.
  vec3 nq = toObj(n);
  float fres = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 4.0);

  vec3 col = vec3(0.042, 0.044, 0.050);
  col += envColor(reflect(rd, n), uAccent) * mix(0.22, 1.0, fres);

  // Fine directional grain. This single term is most of the difference
  // between "machined metal" and "grey plastic".
  col *= 0.88 + vnoise(vec2(q.y * 170.0, q.x * 5.0)) * 0.26;

  // Face detail, only where the face actually points at us.
  float front = smoothstep(0.84, 0.99, abs(nq.z));

  // Engraved horizontal rules.
  float rule = smoothstep(0.0022, 0.0, abs(fract(q.y * 9.0) - 0.5) / 9.0 - 0.0014);
  col = mix(col, col * 0.40, rule * front * 0.85);

  // One bright trace across the face: a price line, not a fake candlestick
  // grid -- at this scale a single confident line reads and a grid muddies.
  float trace = sin(q.x * 7.0) * 0.085
              + sin(q.x * 17.0 + 1.7) * 0.032
              + vnoise(vec2(q.x * 4.0, 2.0)) * 0.075;
  float tl = smoothstep(0.013, 0.0, abs(q.y - trace));
  col += uAccent * tl * front * 2.4;
  // A soft bloom under the trace, so it reads as emitting rather than painted.
  col += uAccent * smoothstep(0.075, 0.0, abs(q.y - trace)) * front * 0.22;

  // Edge light picks out the bevel and separates it from the ground. The
  // bevel is the only part of a flat slab that shows it is a solid.
  col += uAccent * fres * 0.9;
  col += vec3(0.9, 0.93, 1.0) * pow(fres, 2.0) * 0.5;
  return col;
}
`;

/* ------------------------------------------------------------------ 02 */

/**
 * APERTURE -- nested gyroscopic rings around a lit core. Reads as a precision
 * instrument rather than a commodity, which argues "engineer" instead of
 * "asset". The rings counter-rotate, so it is never visually static.
 */
const APERTURE = `
#define BOUND 1.08

float map(vec3 p){
  vec3 b = rotX(rotY(p, 0.20 + uAct * 0.50 + uTime * 0.09),
                0.45 + sin(uTime * 0.07) * 0.06);
  float d = sdSphere(b, 0.125);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec3 q = rotY(rotX(b, fi * 0.52 + uTime * 0.06 * (1.0 + fi * 0.5)), fi * 0.31);
    d = min(d, sdTorus(q, vec2(0.32 + fi * 0.17, 0.027 - fi * 0.003)));
  }
  return d;
}

vec3 material(vec3 p, vec3 n, vec3 rd){
  float fres = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 3.5);
  vec3 col = vec3(0.055, 0.057, 0.063);
  col += envColor(reflect(rd, n), uAccent) * mix(0.26, 1.0, fres);

  // Brushed titanium: grain follows the ring, so it runs around the
  // circumference rather than across it.
  float around = atan(p.z, p.x);
  col *= 0.86 + vnoise(vec2(around * 42.0, length(p.xz) * 30.0)) * 0.28;

  // The core is a sphere centred on the origin and every transform above is a
  // rotation about that origin, so world-space length is still its radius.
  float core = smoothstep(0.20, 0.125, length(p));
  float lam = clamp(dot(n, normalize(vec3(-0.40, 0.70, 0.60))), 0.0, 1.0);
  vec3 coreCol = uAccent * (0.35 + 1.25 * pow(lam, 1.6))
               + vec3(1.0) * pow(fres, 2.0) * 0.6;
  col = mix(col, coreCol, core);

  col += uAccent * fres * 0.5;
  return col;
}
`;

/* ------------------------------------------------------------------ 03 */

/**
 * SIGNAL -- a chrome ribbon frozen mid-flow, the shape of a price series
 * turned into sculpture. The most abstract of the three and the closest to
 * the Awwwards register the brief keeps pointing at.
 */
const SIGNAL = `
#define BOUND 1.45

float ribbon(vec2 xz){
  return sin(xz.x * 2.3 + uTime * 0.33) * 0.165
       + sin(xz.x * 5.3 - uTime * 0.21 + xz.y * 1.5) * 0.058
       + vnoise(xz * 1.6 + vec2(uTime * 0.07, 0.0)) * 0.115;
}

float map(vec3 p){
  vec3 q = rotX(rotY(p, 0.45 + uAct * 0.30 + uTime * 0.045), 0.38);
  float d = abs(q.y - ribbon(q.xz)) - 0.032;
  d = max(d, abs(q.x) - 0.90);
  d = max(d, abs(q.z) - 0.33);
  // Displacing a surface voids the distance-field guarantee, so the result is
  // scaled down to step conservatively. Without this the march tunnels
  // straight through the ribbon and it renders full of holes.
  return d * 0.55;
}

vec3 material(vec3 p, vec3 n, vec3 rd){
  float fres = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 3.0);
  vec3 col = envColor(reflect(rd, n), uAccent) * 1.30;

  // Thin-film iridescence TINTS the reflection rather than replacing it.
  // Mixing the full colour wheel in at 55% is what turned this olive.
  vec3 irid = 0.62 + 0.38 * cos(6.2831 * (fres * 1.15 + vec3(0.0, 0.33, 0.67)));
  col *= mix(vec3(1.0), irid, 0.32);

  // A near-white grazing rim is the single strongest chrome cue.
  col += vec3(0.88, 0.91, 1.0) * pow(fres, 1.6) * 0.75;
  col += uAccent * fres * 0.40;
  return col;
}
`;

export interface HeroObjectDef {
  readonly id: string;
  /** Shown in the comparison switcher. */
  readonly name: string;
  /** One line on what this option is arguing. */
  readonly pitch: string;
  readonly frag: string;
}

export const HERO_OBJECTS: readonly HeroObjectDef[] = [
  {
    id: 'ingot',
    name: 'Ingot',
    pitch: 'A machined slab with a trace etched into its face. An asset with mass.',
    frag: HEAD + INGOT + MAIN,
  },
  {
    id: 'aperture',
    name: 'Aperture',
    pitch: 'Counter-rotating rings around a lit core. An instrument, not a commodity.',
    frag: HEAD + APERTURE + MAIN,
  },
  {
    id: 'signal',
    name: 'Signal',
    pitch: 'A chrome ribbon frozen mid-flow. A price series as sculpture.',
    frag: HEAD + SIGNAL + MAIN,
  },
];

/** Resolves `?obj=` to a variant, tolerating an index, an id, or nonsense. */
export function resolveObject(param: string | null): HeroObjectDef {
  if (param) {
    const byId = HERO_OBJECTS.find((o) => o.id === param.toLowerCase());
    if (byId) return byId;
    const n = Number(param);
    if (Number.isInteger(n) && n >= 1 && n <= HERO_OBJECTS.length) {
      return HERO_OBJECTS[n - 1];
    }
  }
  return HERO_OBJECTS[0];
}
