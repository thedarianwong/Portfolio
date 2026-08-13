export const VERTEX_SHADER = `
attribute vec2 uv;
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = `
precision highp float;
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uResolution;
uniform vec3 uColorBull;
uniform vec3 uColorAmber;
uniform vec3 uColorViolet;
varying vec2 vUv;

// Classic 2D simplex noise (Ashima Arts / Ian McEwan, public domain)
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                       -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0))
           + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / uResolution.y;
  vec2 st = vec2(uv.x * aspect, uv.y);
  vec2 mouse = vec2(uMouse.x * aspect, uMouse.y);

  float distToMouse = distance(st, mouse);
  float swirl = smoothstep(0.5, 0.0, distToMouse) * 0.35;
  float angle = swirl * 6.28318;
  float s = sin(angle);
  float c = cos(angle);
  vec2 warped = st - mouse;
  warped = vec2(warped.x * c - warped.y * s, warped.x * s + warped.y * c) + mouse;

  float n1 = snoise(warped * 1.6 + vec2(0.0, uTime * 0.03));
  float n2 = snoise(warped * 3.1 - vec2(uTime * 0.02, 0.0));
  float field = (n1 * 0.65 + n2 * 0.35) * 0.5 + 0.5;

  vec3 color = mix(uColorBull, uColorViolet, smoothstep(0.2, 0.8, field));
  color = mix(color, uColorAmber, smoothstep(0.75, 1.0, field) * 0.5);

  float vignette = smoothstep(1.1, 0.2, distance(uv, vec2(0.5)));
  float alpha = field * 0.22 * vignette;

  gl_FragColor = vec4(color, alpha);
}
`;
