'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ensureScrollTrigger } from '@/lib/gsapScroll';
import { ACTS, ACT_COUNT } from '@/lib/hero/acts';
import { createBuffers, particleCount } from '@/lib/hero/buffers';
import { MOBILE_BREAKPOINT, SHOT_SECONDS } from '@/lib/hero/constants';
import { render } from '@/lib/hero/engine';
import { createFormations } from '@/lib/hero/formations';
import { createHeroState } from '@/lib/hero/beats';
import { type AdTheme } from '@/lib/hero/theme';
import { buildTimeline } from '@/lib/hero/timeline';
import type { Viewport } from '@/lib/hero/types';

declare global {
  interface Window {
    /** HyperFrames' documented registry of seekable timelines. */
    __timelines?: Record<string, gsap.core.Timeline>;
    /** Forces one synchronous redraw. Used by the screenshot runner. */
    __heroRender?: () => void;
  }
}

export interface HeroMeter {
  fps: number;
  shotTitle: string;
  particles: number;
}

interface Props {
  theme: AdTheme;
  /** Which act is on stage. Drives which formation the field holds. */
  actIndex: number;
  onMeter?: (meter: HeroMeter) => void;
}

/** Mark colour, as rgb. Dark terminal gets light marks and vice versa. */
function inkRgb(theme: AdTheme): readonly [number, number, number] {
  return theme === 'dark' ? [242, 240, 235] : [14, 14, 14];
}

/**
 * The living particle field behind the terminal: two canvases split by depth,
 * with the product card between them.
 *
 * It follows the stage's act rather than reading scroll position. Nothing here
 * touches layout or scroll, so the per-frame cost is flat -- which is what
 * makes a 120Hz display reachable.
 */
export default function HeroBackdrop({ theme, actIndex, onMeter }: Props) {
  const farRef = useRef<HTMLCanvasElement>(null);
  const nearRef = useRef<HTMLCanvasElement>(null);
  const uiRef = useRef<HTMLCanvasElement>(null);
  const meterRef = useRef(onMeter);
  meterRef.current = onMeter;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  // The act the stage wants, and a handle to re-run the transition. Kept in
  // refs so changing acts never tears down and rebuilds the timeline.
  const actTarget = useRef(actIndex);
  const actRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const far = farRef.current;
    const nearCv = nearRef.current;
    const ui = uiRef.current;
    if (!far || !nearCv || !ui) return;

    const fctx = far.getContext('2d');
    const nctx = nearCv.getContext('2d');
    const uctx = ui.getContext('2d');
    if (!fctx || !nctx || !uctx) return;

    ensureScrollTrigger();

    const state = createHeroState();
    const formations = createFormations();

    let vp: Viewport = { w: 0, h: 0, dpr: 1, mobile: false };
    let buf = createBuffers({ w: 1440, h: 900, dpr: 1, mobile: false });

    const layout = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const mobile = w < MOBILE_BREAKPOINT;
      const classChanged = mobile !== vp.mobile || vp.w === 0;
      vp = { w, h, dpr, mobile, ink: inkRgb(themeRef.current) };

      for (const cv of [far, nearCv, ui]) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      if (classChanged) buf = createBuffers(vp);
      for (const f of formations) f.layout(vp, buf);
    };

    layout();

    const draw = () => {
      vp.ink = inkRgb(themeRef.current);
      render(fctx, uctx, state, vp, buf, formations, 1, 'far');
      render(nctx, uctx, state, vp, buf, formations, 1, 'near');
    };

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = buildTimeline({ state, vp, onFrame: draw });
      window.__timelines = window.__timelines ?? {};
      window.__timelines.hero = tl;
      window.__heroRender = draw;

      // The stage owns which act is showing, so the backdrop simply follows
      // it. Nothing here reads scroll position -- that is what keeps the
      // frame cost flat regardless of how long the page is.
      actRef.current = () => {
        const target = Math.max(0, Math.min(ACT_COUNT - 1, actTarget.current));
        gsap.to(tl, {
          time: target * SHOT_SECONDS + SHOT_SECONDS * 0.5,
          duration: 0.9,
          ease: 'power2.inOut',
          overwrite: true,
        });
      };
      actRef.current();

      let raf = 0;
      let frames = 0;
      let acc = 0;
      let last = 0;
      const loop = (now: number) => {
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.008;
        last = now;
        draw();
        frames++;
        acc += dt;
        if (acc >= 0.5) {
          meterRef.current?.({
            fps: Math.round(frames / acc),
            shotTitle: ACTS[Math.min(ACT_COUNT - 1, actTarget.current)].title,
            particles: particleCount(vp),
          });
          frames = 0;
          acc = 0;
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);

      const onResize = () => {
        layout();
        draw();
      };
      window.addEventListener('resize', onResize);
      void document.fonts?.ready.then(onResize);

      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onResize);
        tl.kill();
        actRef.current = null;
        if (window.__timelines) delete window.__timelines.hero;
        delete window.__heroRender;
      };
    });

    // Reduced motion: one static frame, no rAF.
    mm.add('(prefers-reduced-motion: reduce)', () => {
      state.t = SHOT_SECONDS * 0.5;
      state.w[0] = 1;
      draw();
    });

    return () => mm.revert();
  }, []);

  // Follow the stage's act without tearing down the timeline.
  useEffect(() => {
    actTarget.current = actIndex;
    actRef.current?.();
  }, [actIndex]);

  return (
    <div aria-hidden="true">
      {/* Faint graph paper under everything -- the desk the terminal sits on. */}
      <div className="t-grid-bg fixed inset-0 z-0 opacity-50" />
      <canvas
        ref={farRef}
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full opacity-45"
      />
      <canvas
        ref={nearRef}
        className="pointer-events-none fixed inset-0 z-[3] h-full w-full opacity-30"
      />
      <canvas
        ref={uiRef}
        className="pointer-events-none fixed inset-0 z-[4] h-full w-full"
      />
    </div>
  );
}
