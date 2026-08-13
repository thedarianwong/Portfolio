'use client';

import { motion, useReducedMotion } from 'framer-motion';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

// Authored abstract signature mark — a drawn flourish, not literal
// cursive letterforms. Draws itself in once, reinforcing the
// "authorized document" framing of the Prospectus page.
export default function Signature() {
  const reduceMotion = useReducedMotion();

  return (
    <svg
      viewBox="0 0 220 60"
      className="w-40 h-11"
      aria-hidden="true"
    >
      <motion.path
        d="M8,42 C20,14 30,10 38,28 C45,44 52,20 62,22 C74,25 78,46 90,38 C100,32 96,14 108,16 C122,18 118,42 132,40 C146,38 142,16 156,20 C168,23 164,40 178,36 C188,33 190,24 198,24"
        fill="none"
        stroke="var(--ll-fg-1)"
        strokeWidth={1.6}
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{
          pathLength: { duration: reduceMotion ? 0 : 1.1, ease: EASE_OUT },
          opacity: { duration: 0.2 },
        }}
      />
      <motion.line
        x1={8}
        y1={50}
        x2={198}
        y2={50}
        stroke="var(--ll-amber)"
        strokeWidth={1}
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{
          pathLength: { duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : 1.0, ease: EASE_OUT },
          opacity: { duration: 0.2, delay: reduceMotion ? 0 : 1.0 },
        }}
      />
    </svg>
  );
}
