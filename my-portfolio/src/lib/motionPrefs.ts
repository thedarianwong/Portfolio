import { useEffect, useState } from 'react';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function hasFinePointer(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

// Hydration-safe reduced-motion read for components whose SSR-rendered
// markup depends on it. Framer Motion's own `useReducedMotion()` reads
// `matchMedia` synchronously during render, so on a real device with the
// OS preference enabled, the client's first render disagrees with the
// server's (which has no `window` and assumes non-reduced) and React
// throws a hydration mismatch. Mirrors the `mounted`-gated localStorage
// read already used in AudioToggle: always agree with SSR (false) on
// the first paint, then sync the real value after mount.
export function useSafeReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);
  return reduced;
}
