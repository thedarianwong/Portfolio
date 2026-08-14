'use client';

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

export { useSafeReducedMotion as useReducedMotionScroll };
