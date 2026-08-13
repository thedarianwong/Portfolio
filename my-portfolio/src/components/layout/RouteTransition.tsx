'use client';

import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useSafeReducedMotion } from '@/lib/motionPrefs';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export default function RouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useSafeReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        className="relative h-dvh w-full overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.25, ease: EASE_OUT }}
      >
        {children}
        {!reduceMotion && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[90]"
            style={{
              background: 'linear-gradient(180deg, transparent 0%, var(--ll-bull) 50%, transparent 100%)',
              mixBlendMode: 'overlay',
              transformOrigin: 'top',
            }}
            initial={{ opacity: 0.5, scaleY: 0 }}
            animate={{ opacity: 0, scaleY: 1 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
}
