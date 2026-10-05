'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ensureScrollTrigger } from '@/lib/gsapScroll';
import { ACTS, ACT_COUNT } from '@/lib/hero/acts';
import { accentOf } from './primitives';

/** Scroll distance allotted per act. Pure input -- nothing moves vertically. */
const VH_PER_ACT = 110;

interface Props {
  children: React.ReactNode[];
  onAct?: (index: number) => void;
}

/**
 * A fixed 100vh stage. The page never scrolls visually: a tall invisible
 * spacer collects scroll input, and the stage swaps acts in place.
 *
 * This is the single biggest thing for smoothness. Scrolling a 6,600px
 * document while compositing two full-screen canvases forces the browser to
 * repaint the whole page every frame; a fixed stage only ever composites
 * transforms and opacity, which is what makes a 120Hz display reachable.
 */
export default function Stage({ children, onAct }: Props) {
  const spacerRef = useRef<HTMLDivElement>(null);
  const actRefs = useRef<Array<HTMLDivElement | null>>([]);
  const railRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const current = useRef(-1);
  const onActRef = useRef(onAct);
  onActRef.current = onAct;

  useEffect(() => {
    ensureScrollTrigger();
    const els = actRefs.current.filter(Boolean) as HTMLDivElement[];
    if (els.length === 0) return;

    // Acts start hidden and off-axis; `show` is the only thing that moves them.
    els.forEach((el, i) => {
      gsap.set(el, { autoAlpha: i === 0 ? 1 : 0, pointerEvents: i === 0 ? 'auto' : 'none' });
      gsap.set(el.querySelectorAll('[data-act-in]'), { autoAlpha: 1, y: 0 });
    });

    const show = (next: number, dir: number) => {
      if (next === current.current) return;
      const prev = current.current;
      current.current = next;
      onActRef.current?.(next);

      if (prev >= 0 && els[prev]) {
        gsap.to(els[prev], {
          autoAlpha: 0,
          y: -18 * dir,
          duration: 0.28,
          ease: 'power2.in',
          pointerEvents: 'none',
          overwrite: true,
        });
      }

      const el = els[next];
      if (!el) return;
      gsap.killTweensOf(el);
      gsap.fromTo(
        el,
        { autoAlpha: 0, y: 22 * dir },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.42,
          ease: 'power3.out',
          pointerEvents: 'auto',
          overwrite: true,
        },
      );
      // Children stagger in behind the act, so arrival reads as assembly
      // rather than a crossfade.
      const parts = el.querySelectorAll('[data-act-in]');
      if (parts.length) {
        gsap.fromTo(
          parts,
          { autoAlpha: 0, y: 14 * dir },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.45,
            ease: 'power3.out',
            stagger: 0.035,
            overwrite: true,
          },
        );
      }

      railRefs.current.forEach((r, i) => {
        if (!r) return;
        r.style.background = i === next ? accentOf(ACTS[next].accent) : 'var(--t-grid-strong)';
        r.style.transform = i === next ? 'scaleX(1)' : 'scaleX(0.4)';
      });
    };

    show(0, 1);

    const st = ScrollTrigger.create({
      trigger: spacerRef.current!,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        const idx = Math.max(
          0,
          Math.min(ACT_COUNT - 1, Math.round(self.progress * (ACT_COUNT - 1))),
        );
        show(idx, self.direction >= 0 ? 1 : -1);
      },
    });

    // Arrow keys and Home/End -- an app affordance, and the only way to use
    // this without a trackpad.
    const goTo = (i: number) => {
      const clamped = Math.max(0, Math.min(ACT_COUNT - 1, i));
      const max = document.body.scrollHeight - window.innerHeight;
      window.scrollTo({ top: (clamped / (ACT_COUNT - 1)) * max, behavior: 'smooth' });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') goTo(current.current + 1);
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') goTo(current.current - 1);
      else if (e.key === 'Home') goTo(0);
      else if (e.key === 'End') goTo(ACT_COUNT - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      st.kill();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <>
      {/* Invisible scroll input. Nothing is rendered into it. */}
      <div ref={spacerRef} style={{ height: `${ACT_COUNT * VH_PER_ACT}vh` }} aria-hidden="true" />

      <div className="pointer-events-none fixed inset-0 z-20">
        {children.map((child, i) => (
          <div
            key={ACTS[i]?.id ?? i}
            ref={(el) => {
              actRefs.current[i] = el;
            }}
            className="absolute inset-0 flex items-center pb-16 pt-24 sm:pb-20 sm:pt-28"
            style={{ willChange: 'transform, opacity' }}
          >
            {child}
          </div>
        ))}
      </div>

      {/* Progress rail: where you are, and how much is left. */}
      <nav
        className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-7"
        aria-label="Sections"
      >
        {ACTS.map((a, i) => (
          <button
            key={a.id}
            type="button"
            aria-label={a.title}
            onClick={() => {
              const max = document.body.scrollHeight - window.innerHeight;
              window.scrollTo({ top: (i / (ACT_COUNT - 1)) * max, behavior: 'smooth' });
            }}
            className="group flex h-6 w-7 items-center justify-center"
          >
            <span
              ref={(el) => {
                railRefs.current[i] = el;
              }}
              className="block h-[3px] w-full origin-center transition-[transform,background] duration-300"
              style={{ background: 'var(--t-grid-strong)', transform: 'scaleX(0.4)' }}
            />
          </button>
        ))}
      </nav>
    </>
  );
}
