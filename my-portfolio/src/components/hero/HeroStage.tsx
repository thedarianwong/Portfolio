'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ensureScrollTrigger } from '@/lib/gsapScroll';
import { createBuffers, particleCount } from '@/lib/hero/buffers';
import { MOBILE_BREAKPOINT, SCROLL_VH } from '@/lib/hero/constants';
import { render } from '@/lib/hero/engine';
import { createFormations } from '@/lib/hero/formations';
import CaptionLayer from '@/components/hero/CaptionLayer';
import ProductCard from '@/components/hero/ProductCard';
import { BEATS, beatIndexAt, createHeroState } from '@/lib/hero/beats';
import { BEAT_FIELDS, fieldHex, type AdTheme } from '@/lib/hero/theme';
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
  onMeter?: (meter: HeroMeter) => void;
}

/** Paper, as rgb. Marks on a saturated field are always paper-coloured. */
const PAPER_RGB = [242, 240, 235] as const;

function inkRgb(theme: AdTheme): readonly [number, number, number] {
  return theme === 'dark' ? PAPER_RGB : [14, 14, 14];
}

export default function HeroStage({ theme, onMeter }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const nearRef = useRef<HTMLCanvasElement>(null);
  const uiRef = useRef<HTMLCanvasElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  // Held in refs so the effect never re-runs when these change -- re-running
  // would tear down and rebuild the whole timeline mid-scroll.
  const meterRef = useRef(onMeter);
  meterRef.current = onMeter;
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const fx = fxRef.current;
    const nearCv = nearRef.current;
    const ui = uiRef.current;
    const wrap = wrapRef.current;
    if (!fx || !nearCv || !ui || !wrap) return;

    const ctx = fx.getContext('2d');
    const nctx = nearCv.getContext('2d');
    const uctx = ui.getContext('2d');
    if (!ctx || !nctx || !uctx) return;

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
      vp = { w, h, dpr, mobile };

      for (const cv of [fx, nearCv, ui]) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      if (classChanged) buf = createBuffers(vp);
      for (const f of formations) f.layout(vp, buf);
    };

    layout();

    const draw = () => {
      // Marks must read on paper AND on a saturated field, so the ink is
      // resolved per frame: ink-on-paper, paper-on-colour.
      const field = BEAT_FIELDS[state.shot] ?? BEAT_FIELDS[0];
      vp.ink = field === 'paper' ? inkRgb(themeRef.current) : PAPER_RGB;

      // Two passes split by depth, with the product card (z-2) sandwiched
      // between them. Near particles crossing in front of the card are what
      // make it read as an object inside the scene rather than pasted on top.
      render(ctx, uctx, state, vp, buf, formations, 1, 'far');
      render(nctx, uctx, state, vp, buf, formations, 1, 'near');
      if (bgRef.current) {
        // Flat field, HARD CUT at the beat boundary -- never interpolated.
        // Crossfading red into blue passes through purple, which is mud; a
        // clean cut is the correct edit, and the card's rotation carrying
        // continuously through it is what makes the cut read as authored.
        const field = BEAT_FIELDS[state.shot] ?? BEAT_FIELDS[0];
        bgRef.current.style.backgroundColor = fieldHex(field, themeRef.current);
      }
    };

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = buildTimeline({ state, vp, onFrame: draw, root: wrap });

      window.__timelines = window.__timelines ?? {};
      window.__timelines.hero = tl;
      window.__heroRender = draw;

      // Drive progress by hand. Attaching the ScrollTrigger to the timeline
      // would make ScrollTrigger own the playhead and break seek-based export.
      const st = ScrollTrigger.create({
        trigger: wrap,
        start: 'top top',
        end: `+=${SCROLL_VH - 100}%`,
        scrub: 1,
        onUpdate: (self) => tl.progress(self.progress),
      });

      let raf = 0;
      let frames = 0;
      let acc = 0;
      let last = 0;
      const loop = (now: number) => {
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
        last = now;
        draw();
        frames++;
        acc += dt;
        if (acc >= 0.5) {
          meterRef.current?.({
            fps: Math.round(frames / acc),
            shotTitle: BEATS[beatIndexAt(state.t)].title,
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
        ScrollTrigger.refresh();
        draw();
      };
      window.addEventListener('resize', onResize);
      // Glyph sampling in shot 6 depends on loaded fonts; re-layout once ready.
      void document.fonts?.ready.then(onResize);

      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onResize);
        st.kill();
        tl.kill();
        if (window.__timelines) delete window.__timelines.hero;
        delete window.__heroRender;
      };
    });

    return () => mm.revert();
  }, []);

  return (
    <div ref={wrapRef} className="relative" style={{ height: `${SCROLL_VH}vh` }}>
      {/*
        Layer stack. Must not use negative z-index -- that would place the
        field behind <body>'s own background and paint it black. Reserved
        slots: z-2 is the product card, z-3 the near-particle canvas.
          0  field        1  far particles
          2  card         3  near particles
          4  UI chrome    5+ captions / topbar
      */}
      <div
        ref={bgRef}
        className="fixed inset-0 z-0"
        style={{ backgroundColor: fieldHex(BEAT_FIELDS[0], theme) }}
        aria-hidden="true"
      />
      <canvas
        ref={fxRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full"
      />
      <ProductCard />
      <canvas
        ref={nearRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[3] h-full w-full"
      />
      <canvas
        ref={uiRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[4] h-full w-full"
      />
      <CaptionLayer />
    </div>
  );
}
