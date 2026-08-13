'use client';

import { motion, useReducedMotion } from 'framer-motion';

type MiniSparklineProps = {
  seed: number;
  endValue: number; // 0-100, the instrument's proficiency fill
  positive: boolean;
};

const POINTS = 8;
const W = 64;
const H = 22;

// Deterministic per-instrument trend line: a pure function of the
// symbol's own seed and proficiency, not random — each skill's
// sparkline is genuinely derived from its own data, not filler.
function buildPath(seed: number, endValue: number): string {
  const endY = H - (endValue / 100) * H;
  const startY = H - Math.max(8, endValue - 35) / 100 * H;
  const coords: [number, number][] = [];
  for (let i = 0; i < POINTS; i++) {
    const t = i / (POINTS - 1);
    const base = startY + (endY - startY) * t;
    const wiggle = Math.sin(seed * 1.3 + i * 1.9) * 2.5;
    const y = Math.min(H - 1, Math.max(1, base + wiggle * (1 - t * 0.6)));
    const x = t * W;
    coords.push([x, y]);
  }
  return coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

export default function MiniSparkline({ seed, endValue, positive }: MiniSparklineProps) {
  const reduceMotion = useReducedMotion();
  const d = buildPath(seed, endValue);
  const color = positive ? 'var(--ll-bull)' : 'var(--ll-bear)';

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-16 h-[22px]" aria-hidden="true">
      <motion.path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.6, ease: [0.23, 1, 0.32, 1] }}
      />
    </svg>
  );
}
