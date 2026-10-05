'use client';

import { useEffect, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ensureScrollTrigger } from '@/lib/gsapScroll';
import { ACTS, ACT_COUNT } from '@/lib/hero/acts';
import { accentOf } from './primitives';

/** Scroll distance allotted per act. Pure input -- nothing moves vertically. */
const VH_PER_ACT = 150;

/**
 * How close (in act-units) you must be for an act to be fully opaque, and how
 * far before it is fully gone.
 *
 * The plateau is deliberately WIDE and the fade deliberately short: content is
 * the point, so an act holds fully legible for ~76% of its travel and swaps
 * over the remaining ~12% at each edge. The first cut of this had the ratio
 * inverted -- 32% holding, 68% mid-transition -- which is why nothing ever
 * seemed to settle.
 */
const FULL_WITHIN = 0.38;
const GONE_BY = 0.5;

/** Drift, in px, an act travels across its whole visible range. */
const DRIFT_PX = 44;

interface Props {
  children: React.ReactNode[];
  /** Continuous act position, e.g. 2.37 = 37% of the way from act 2 to act 3. */
  onProgress?: (actPos: number) => void;
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * A fixed 100vh stage. The page never scrolls visually: a tall invisible
 * spacer collects scroll input, and the stage cross-dissolves acts in place.
 *
 * Everything here is a CONTINUOUS function of scroll position -- no snapping,
 * no per-act tweens with their own durations. That matters for two reasons:
 * snapping throws away all the scroll input between thresholds (which is what
 * made this feel sluggish), and independent tween clocks let the DOM and the
 * particle field drift out of sync (which is what made the fields overlap).
 */
export default function Stage({ children, onProgress }: Props) {
  const spacerRef = useRef<HTMLDivElement>(null);
  const actRefs = useRef<Array<HTMLDivElement | null>>([]);
  const railRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const lastIndex = useRef(-1);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useEffect(() => {
    ensureScrollTrigger();
    const els = actRefs.current.filter(Boolean) as HTMLDivElement[];
    if (els.length === 0) return;

    // Cached per-act child lists; querying every frame would be wasteful.
    const parts = els.map((el) =>
      Array.from(el.querySelectorAll<HTMLElement>('[data-act-in]')),
    );

    const apply = (actPos: number) => {
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        const delta = actPos - i;
        const dist = Math.abs(delta);
        const vis = 1 - clamp01((dist - FULL_WITHIN) / (GONE_BY - FULL_WITHIN));

        // Only transform and opacity -- both composite, neither reflows.
        el.style.opacity = String(vis);
        el.style.transform = `translate3d(0, ${delta * DRIFT_PX}px, 0)`;
        el.style.visibility = vis <= 0.001 ? 'hidden' : 'visible';
        el.style.pointerEvents = vis > 0.6 ? 'auto' : 'none';

        // Children trail the act slightly, scaled by how far off-centre it is,
        // so arrival still reads as assembly rather than a flat crossfade.
        const list = parts[i];
        for (let j = 0; j < list.length; j++) {
          const lag = 1 + j * 0.16;
          list[j].style.transform = `translate3d(0, ${delta * DRIFT_PX * 0.45 * lag}px, 0)`;
          list[j].style.opacity = String(clamp01(vis * 1.25 - j * 0.015));
        }
      }

      const idx = Math.max(0, Math.min(ACT_COUNT - 1, Math.round(actPos)));
      if (idx !== lastIndex.current) {
        lastIndex.current = idx;
        railRefs.current.forEach((r, i) => {
          if (!r) return;
          r.style.background = i === idx ? accentOf(ACTS[idx].accent) : 'var(--t-grid-strong)';
          r.style.transform = i === idx ? 'scaleX(1)' : 'scaleX(0.4)';
        });
      }
      onProgressRef.current?.(actPos);
    };

    els.forEach((el) => {
      el.style.willChange = 'transform, opacity';
    });
    apply(0);

    const st = ScrollTrigger.create({
      trigger: spacerRef.current!,
      start: 'top top',
      end: 'bottom bottom',
      // Smoothing lives here and ONLY here, so the DOM and the particle field
      // are always reading the same number on the same frame.
      scrub: 0.45,
      onUpdate: (self) => apply(self.progress * (ACT_COUNT - 1)),
    });

    const goTo = (i: number) => {
      const clamped = Math.max(0, Math.min(ACT_COUNT - 1, i));
      const max = document.body.scrollHeight - window.innerHeight;
      window.scrollTo({ top: (clamped / (ACT_COUNT - 1)) * max, behavior: 'smooth' });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') goTo(lastIndex.current + 1);
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') goTo(lastIndex.current - 1);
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
          >
            {child}
          </div>
        ))}
      </div>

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
