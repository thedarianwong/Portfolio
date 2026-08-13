'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion, hasFinePointer } from '@/lib/motionPrefs';

const MAGNETIC_RADIUS_PX = 70;
const MAGNETIC_STRENGTH = 0.35;
const INTERACTIVE_SELECTOR = 'a, button, [role="button"], [data-magnetic]';

export default function ReticleCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const ringInnerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion() || !hasFinePointer()) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const ringInner = ringInnerRef.current;
    if (!dot || !ring || !ringInner) return;

    document.documentElement.classList.add('reticle-active');

    const setDotX = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3.out' });
    const setDotY = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3.out' });
    const setRingX = gsap.quickTo(ring, 'x', { duration: 0.32, ease: 'power3.out' });
    const setRingY = gsap.quickTo(ring, 'y', { duration: 0.32, ease: 'power3.out' });

    let magneticEls: HTMLElement[] = [];
    function refreshMagneticEls() {
      magneticEls = Array.from(document.querySelectorAll<HTMLElement>('[data-magnetic]'));
    }
    refreshMagneticEls();
    const observer = new MutationObserver(refreshMagneticEls);
    observer.observe(document.body, { childList: true, subtree: true });

    const magneticSetters = new Map<HTMLElement, { x: ReturnType<typeof gsap.quickTo>; y: ReturnType<typeof gsap.quickTo> }>();
    function settersFor(el: HTMLElement) {
      let setters = magneticSetters.get(el);
      if (!setters) {
        setters = {
          x: gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' }),
          y: gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' }),
        };
        magneticSetters.set(el, setters);
      }
      return setters;
    }

    function onPointerMove(e: PointerEvent) {
      setDotX(e.clientX);
      setDotY(e.clientY);
      setRingX(e.clientX);
      setRingY(e.clientY);

      const target = e.target as HTMLElement;
      const isInteractive = !!target.closest(INTERACTIVE_SELECTOR);
      ringInner.style.setProperty('--reticle-scale', isInteractive ? '1.6' : '1');

      for (const el of magneticEls) {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        const { x, y } = settersFor(el);
        if (dist < MAGNETIC_RADIUS_PX) {
          x(dx * MAGNETIC_STRENGTH);
          y(dy * MAGNETIC_STRENGTH);
        } else {
          x(0);
          y(0);
        }
      }
    }
    window.addEventListener('pointermove', onPointerMove);

    return () => {
      document.documentElement.classList.remove('reticle-active');
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <>
      <div
        ref={dotRef}
        aria-hidden="true"
        className="fixed top-0 left-0 z-[100] w-1.5 h-1.5 -ml-[3px] -mt-[3px] rounded-full pointer-events-none"
        style={{ background: 'var(--ll-bull)', boxShadow: '0 0 6px var(--ll-bull)' }}
      />
      <div ref={ringRef} aria-hidden="true" className="fixed top-0 left-0 z-[100] pointer-events-none">
        <div
          ref={ringInnerRef}
          className="w-8 h-8 -ml-4 -mt-4 rounded-full transition-transform duration-150"
          style={{ border: '1px solid var(--ll-line-acc)', transform: 'scale(var(--reticle-scale, 1))' }}
        />
      </div>
    </>
  );
}
