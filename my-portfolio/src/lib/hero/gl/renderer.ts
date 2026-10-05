/**
 * Minimal WebGL plumbing for a single full-screen fragment shader.
 *
 * Deliberately dependency-free and deliberately dumb: one quad, one program,
 * a handful of uniforms. There is no scene graph because there is no scene --
 * the object is defined entirely inside the fragment shader as a distance
 * field, which is what keeps it a few kilobytes instead of a few megabytes.
 *
 * No `#version` directive is emitted, so the sources are GLSL ES 1.00 and the
 * same strings compile under both a webgl2 and a webgl1 context.
 */

export interface GLUniforms {
  /** Continuous act position, 0..ACT_COUNT-1. The scroll-owned clock. */
  act: number;
  /** Ambient seconds. Derived from frame index on export, so still seekable. */
  time: number;
  /** 1 for the dark terminal, 0 for paper. */
  dark: number;
  /** Accent colour as linear-ish 0..1 rgb. */
  accent: readonly [number, number, number];
}

export interface GLHandle {
  resize(cssW: number, cssH: number, dpr: number): void;
  draw(u: GLUniforms): void;
  dispose(): void;
}

const CONTEXT_OPTS: WebGLContextAttributes = {
  alpha: true,
  premultipliedAlpha: true,
  // The object is soft-edged and sits behind the near particle pass, so MSAA
  // would cost fill rate for something nobody can see.
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: 'high-performance',
};

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

function compile(
  gl: WebGLRenderingContext,
  type: number,
  src: string,
  label: string,
): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    // Surfacing this matters: a silent shader failure looks identical to a
    // layout bug from the outside, and we lost an afternoon to that already.
    console.error(`[hero/gl] ${label} failed to compile:\n${gl.getShaderInfoLog(sh)}`);
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function createGLRenderer(
  canvas: HTMLCanvasElement,
  frag: string,
): GLHandle | null {
  const gl = (canvas.getContext('webgl2', CONTEXT_OPTS) ??
    canvas.getContext('webgl', CONTEXT_OPTS)) as WebGLRenderingContext | null;
  if (!gl) {
    console.warn('[hero/gl] no WebGL context; hero object will not render');
    return null;
  }

  const vs = compile(gl, gl.VERTEX_SHADER, VERT, 'vertex shader');
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag, 'fragment shader');
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error(`[hero/gl] link failed:\n${gl.getProgramInfoLog(prog)}`);
    return null;
  }
  // The shaders are linked into the program; the objects themselves are dead
  // weight from here on.
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uAct = gl.getUniformLocation(prog, 'uAct');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uDark = gl.getUniformLocation(prog, 'uDark');
  const uAccent = gl.getUniformLocation(prog, 'uAccent');

  let pxW = 0;
  let pxH = 0;

  return {
    resize(cssW, cssH, dpr) {
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round(cssH * dpr));
      if (w === pxW && h === pxH) return;
      pxW = w;
      pxH = h;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    },
    draw(u) {
      gl.useProgram(prog);
      gl.uniform2f(uRes, pxW, pxH);
      gl.uniform1f(uAct, u.act);
      gl.uniform1f(uTime, u.time);
      gl.uniform1f(uDark, u.dark);
      gl.uniform3f(uAccent, u.accent[0], u.accent[1], u.accent[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      // Deliberately NOT calling WEBGL_lose_context here. getContext()
      // returns the SAME context object for a given canvas, so under React's
      // Strict Mode double-invoke the first effect's cleanup would destroy
      // the context the second effect is already using -- the canvas then
      // renders nothing, with no error anywhere. The context dies with the
      // canvas element, which is soon enough.
    },
  };
}
