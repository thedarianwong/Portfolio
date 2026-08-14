'use client';

import { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useSafeReducedMotion } from './motionPrefs';

let registered = false;

// Registers the ScrollTrigger plugin exactly once, client-side only.
// Call this at the top of any effect that creates a ScrollTrigger.
export function ensureScrollTrigger(): void {
  if (registered || typeof window === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger);
  registered = true;
}

// SSR-safe desktop check, mirrors the mounted-gated pattern in
// useSafeReducedMotion: server and first paint report false, then the
// real value syncs in after mount so hydration never disagrees.
export function useIsDesktopViewport(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)');
    setIsDesktop(mql.matches);
    const onChange = () => setIsDesktop(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

export { useSafeReducedMotion as useReducedMotionScroll };
