'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
  onMeter?: (meter: HeroMeter) => void;
}

/** Mark colour, as rgb. Dark terminal gets light marks and vice versa. */
function inkRgb(theme: AdTheme): readonly [number, number, number] {
  return theme === 'dark' ? [242, 240, 235] : [14, 14, 14];
}

/**
 * The living backdrop behind the terminal: two particle canvases split by
 * depth with the product card between them.
 *
 * The page is content-driven now, so acts have wildly different heights.
 * Rather than one fixed-length scroll container, EACH act section maps its own
 * scroll range onto its own 4-second slot of the master timeline. The timeline
 * stays a single seekable object, and `t` still advances continuously across
 * the page, but a tall act (projects) simply takes longer to cross.
 */
export default function HeroBackdrop({ theme, onMeter }: Props) {
  const farRef = useRef<HTMLCanvasElement>(null);
  const nearRef = useRef<HTMLCanvasElement>(null);
  const uiRef = useRef<HTMLCanvasElement>(null);
  const meterRef = useRef(onMeter);
  meterRef.current = onMeter;
  const themeRef = useRef(theme);
  themeRef.current = theme;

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

      const triggers: ScrollTrigger[] = [];

      const attach = () => {
        triggers.forEach((t) => t.kill());
        triggers.length = 0;

        // One trigger per act section: its scroll range drives that act's
        // slot of the timeline. Never attach a ScrollTrigger to the timeline
        // itself -- that hands over the playhead and breaks seeking.
        ACTS.forEach((act) => {
          const el = document.querySelector<HTMLElement>(`[data-act="${act.id}"]`);
          if (!el) return;
          triggers.push(
            ScrollTrigger.create({
              trigger: el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1,
              onUpdate: (self) => {
                tl.time(act.index * SHOT_SECONDS + self.progress * SHOT_SECONDS);
              },
            }),
          );
        });

        // The product card lives in a fixed layer so particles can pass in
        // front of it, which also means it would hang over every section.
        // It belongs to the hero act only: tie its visibility to that section.
        const card = document.querySelector<HTMLElement>('[data-card-wrap]');
        const heroEl = document.querySelector<HTMLElement>('[data-act="hero"]');
        if (card && heroEl) {
          triggers.push(
            ScrollTrigger.create({
              trigger: heroEl,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.6,
              onUpdate: (self) => {
                // Dock away rather than simply vanish: it recedes and lifts,
                // so leaving the hero reads as the object being put down.
                const p = self.progress;
                gsap.set(card, {
                  opacity: 1 - Math.min(1, p * 1.6),
                  scale: 1 - p * 0.18,
                  y: -p * 70,
                });
              },
            }),
          );
        }

        // Reveal pass. Content is static in the DOM and animated in here, so
        // it stays readable with JS off and to screen readers.
        document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
          gsap.set(el, { opacity: 0, y: 18 });
          triggers.push(
            ScrollTrigger.create({
              trigger: el,
              start: 'top 88%',
              once: true,
              onEnter: () =>
                gsap.to(el, { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' }),
            }),
          );
        });
      };

      attach();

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
          const idx = Math.max(
            0,
            Math.min(ACT_COUNT - 1, Math.floor(state.t / SHOT_SECONDS)),
          );
          meterRef.current?.({
            fps: Math.round(frames / acc),
            shotTitle: ACTS[idx].title,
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
      void document.fonts?.ready.then(onResize);

      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onResize);
        triggers.forEach((t) => t.kill());
        tl.kill();
        if (window.__timelines) delete window.__timelines.hero;
        delete window.__heroRender;
      };
    });

    // Reduced motion: one static frame, no rAF, content fully visible.
    mm.add('(prefers-reduced-motion: reduce)', () => {
      state.t = SHOT_SECONDS * 0.6;
      state.w[0] = 1;
      draw();
      document
        .querySelectorAll<HTMLElement>('[data-reveal]')
        .forEach((el) => gsap.set(el, { opacity: 1, y: 0 }));
    });

    return () => mm.revert();
  }, []);

  return (
    <div aria-hidden="true">
      {/* Faint graph paper under everything -- the desk the terminal sits on. */}
      <div className="t-grid-bg fixed inset-0 z-0 opacity-70" />
      <canvas
        ref={farRef}
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full opacity-70"
      />
      <canvas
        ref={nearRef}
        className="pointer-events-none fixed inset-0 z-[3] h-full w-full opacity-70"
      />
      <canvas
        ref={uiRef}
        className="pointer-events-none fixed inset-0 z-[4] h-full w-full"
      />
    </div>
  );
}
