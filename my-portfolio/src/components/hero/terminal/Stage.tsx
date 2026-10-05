'use client';

import { useEffect, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ensureScrollTrigger } from '@/lib/gsapScroll';
import { ACT_COUNT } from '@/lib/hero/acts';

/** Scroll distance allotted per act. Pure input -- nothing moves vertically. */
const VH_PER_ACT = 150;

/**
 * How close (in act-units) an act must be to hold fully, and how far before it
 * is gone. The plateau is wide and the swap short: content is the point, so an
 * act reads fully for most of its travel and changes over quickly at the edges.
 */
const FULL_WITHIN = 0.4;
/**
 * Must exceed 0.5, the distance to the midpoint between two acts.
 *
 * At exactly 0.5 both neighbours evaluate to zero and every transition passes
 * through a frame of empty page. That gap -- not the easing -- is why the
 * swap read as lifeless: there was nothing on screen to carry it.
 */
const GONE_BY = 0.58;

/** Travel, scale and defocus applied across a full swap. */
/**
 * Travel across a full swap. Large on purpose: at the midpoint the two acts
 * are both partly visible, and only distance keeps them from stacking into
 * one illegible smear. 72px left two headlines sitting on top of each other.
 */
const DRIFT_PX = 170;
const SCALE_DEPTH = 0.055;
const BLUR_PX = 9;

interface Props {
  children: React.ReactNode[];
  onProgress?: (actPos: number) => void;
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Exponential ease-out. Arrivals decelerate; nothing moves at a constant rate. */
function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * A fixed 100vh stage. The page never scrolls visually: a tall invisible
 * spacer collects scroll input and the stage swaps acts in place.
 *
 * The swap is a depth push, not a crossfade. An act being left behind recedes
 * -- it rises, shrinks and defocuses -- while the next one arrives from below
 * at slight overscale and resolves. The previous version moved BOTH acts in
 * the same direction (`delta * DRIFT`, where delta is positive for the act you
 * are leaving), so the two slid in parallel and the transition read as a
 * dissolve with no sense of travel.
 *
 * Everything remains a continuous function of one scroll number read on one
 * frame: no per-act tweens, no second clock.
 */
export default function Stage({ children, onProgress }: Props) {
  const spacerRef = useRef<HTMLDivElement>(null);
  const actRefs = useRef<Array<HTMLDivElement | null>>([]);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useEffect(() => {
    ensureScrollTrigger();
    const els = actRefs.current.filter(Boolean) as HTMLDivElement[];
    if (els.length === 0) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Cached per-act child lists; querying every frame would be wasteful.
    const parts = els.map((el) =>
      Array.from(el.querySelectorAll<HTMLElement>('[data-act-in]')),
    );

    const apply = (actPos: number) => {
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        const delta = actPos - i;
        const raw = 1 - clamp01((Math.abs(delta) - FULL_WITHIN) / (GONE_BY - FULL_WITHIN));
        // Opacity stays LINEAR so the outgoing and incoming acts sum to
        // roughly one through the dissolve. Easing it would dim both at the
        // midpoint and reopen the hole in a subtler form. Easing belongs on
        // the movement, where deceleration is what the eye reads.
        const vis = raw;
        const depth = easeOut(1 - raw);

        el.style.opacity = String(vis);
        el.style.visibility = vis <= 0.002 ? 'hidden' : 'visible';
        el.style.pointerEvents = vis > 0.6 ? 'auto' : 'none';

        if (reduced) {
          // Reduced motion keeps the state change legible and drops the travel.
          el.style.transform = 'none';
          el.style.filter = 'none';
          continue;
        }

        // Negative delta: this act is still ahead, so it waits BELOW and rises
        // into place. Positive: it is behind us and lifts away.
        const y = -delta * DRIFT_PX;
        // Receding acts shrink; arriving acts resolve down from overscale.
        const leaving = delta > 0;
        const scale = leaving ? 1 - depth * SCALE_DEPTH : 1 + depth * SCALE_DEPTH;
        el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        // Only what is LEAVING defocuses. Blurring both sides turns the
        // midpoint into mush; blurring one makes it depth -- the eye reads a
        // sharp thing arriving in front of a soft thing falling away.
        el.style.filter =
          leaving && depth > 0.004 ? `blur(${(depth * BLUR_PX).toFixed(2)}px)` : 'none';

        // Children trail the act, further the further down the page they sit,
        // so arrival reads as the page assembling rather than one flat plane.
        const list = parts[i];
        for (let j = 0; j < list.length; j++) {
          const lag = 1 + j * 0.22;
          list[j].style.transform = `translate3d(0, ${(y * 0.34 * lag).toFixed(2)}px, 0)`;
          list[j].style.opacity = String(clamp01(vis * 1.3 - j * 0.02));
        }
      }

      onProgressRef.current?.(actPos);
    };

    els.forEach((el) => {
      el.style.willChange = 'transform, opacity, filter';
    });
    apply(0);

    const st = ScrollTrigger.create({
      trigger: spacerRef.current!,
      start: 'top top',
      end: 'bottom bottom',
      // Smoothing lives here and only here, so everything reads one number.
      scrub: 0.5,
      onUpdate: (self) => apply(self.progress * (ACT_COUNT - 1)),
    });

    return () => {
      st.kill();
    };
  }, []);

  return (
    <>
      {/* Invisible scroll input. Nothing is rendered into it. */}
      <div ref={spacerRef} style={{ height: `${ACT_COUNT * VH_PER_ACT}vh` }} aria-hidden="true" />

      <div className="pointer-events-none fixed inset-0 z-20">
        {children.map((child, i) => (
          <div
            key={i}
            ref={(el) => {
              actRefs.current[i] = el;
            }}
            className="absolute inset-0 flex items-center pb-28 pt-24 sm:pb-32 sm:pt-28"
          >
            {child}
          </div>
        ))}
      </div>
    </>
  );
}
