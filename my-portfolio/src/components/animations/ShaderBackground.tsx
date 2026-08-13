'use client';

import { useEffect, useRef } from 'react';
import { Renderer, Program, Mesh, Triangle } from 'ogl';
import { VERTEX_SHADER, FRAGMENT_SHADER } from './shaders/liveTerminal.glsl';
import { prefersReducedMotion, hasFinePointer } from '@/lib/motionPrefs';

const MOBILE_BREAKPOINT_PX = 768;

function hexToVec3(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// Matches tailwind.config.ts: bull, llAmber, vio
const COLOR_BULL = hexToVec3('#4ade80');
const COLOR_AMBER = hexToVec3('#eab308');
const COLOR_VIOLET = hexToVec3('#c44dff');

export default function ShaderBackground() {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    if (prefersReducedMotion()) return;
    if (!hasFinePointer()) return;
    if (window.innerWidth < MOBILE_BREAKPOINT_PX) return;

    const renderer = new Renderer({ alpha: true, dpr: Math.min(window.devicePixelRatio, 2) });
    const gl = renderer.gl;
    wrap.appendChild(gl.canvas);

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: VERTEX_SHADER,
      fragment: FRAGMENT_SHADER,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: [0.5, 0.5] },
        uResolution: { value: [wrap.clientWidth, wrap.clientHeight] },
        uColorBull: { value: COLOR_BULL },
        uColorAmber: { value: COLOR_AMBER },
        uColorViolet: { value: COLOR_VIOLET },
      },
    });
    const mesh = new Mesh(gl, { geometry, program });

    function resize() {
      const w = wrap!.clientWidth;
      const h = wrap!.clientHeight;
      renderer.setSize(w, h);
      program.uniforms.uResolution.value = [w, h];
    }
    resize();
    window.addEventListener('resize', resize);

    const mouseTarget = { x: 0.5, y: 0.5 };
    const mouseSmoothed = { x: 0.5, y: 0.5 };
    function onPointerMove(e: PointerEvent) {
      mouseTarget.x = e.clientX / window.innerWidth;
      mouseTarget.y = 1 - e.clientY / window.innerHeight;
    }
    window.addEventListener('pointermove', onPointerMove);

    let rafId = 0;
    let running = true;
    function onVisibilityChange() {
      running = !document.hidden;
      if (running) rafId = requestAnimationFrame(loop);
      else cancelAnimationFrame(rafId);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    function loop(time: number) {
      if (!running) return;
      mouseSmoothed.x += (mouseTarget.x - mouseSmoothed.x) * 0.06;
      mouseSmoothed.y += (mouseTarget.y - mouseSmoothed.y) * 0.06;
      program.uniforms.uTime.value = time * 0.001;
      program.uniforms.uMouse.value = [mouseSmoothed.x, mouseSmoothed.y];
      renderer.render({ scene: mesh });
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      wrap.removeChild(gl.canvas);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return <div ref={wrapRef} aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" style={{ opacity: 0.9 }} />;
}
