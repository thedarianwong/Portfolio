'use client';

import { motion } from 'framer-motion';

// Deterministic candle data: [open, close, high, low] in a 0-100 viewBox,
// hand-picked to read as a plausible "trending up" price path.
const CANDLES: [number, number, number, number][] = [
  [70, 62, 74, 60], [62, 66, 68, 58], [66, 54, 68, 52], [54, 58, 60, 48],
  [58, 44, 60, 42], [44, 48, 50, 38], [48, 36, 50, 34], [36, 40, 42, 30],
  [40, 28, 42, 26], [28, 32, 34, 22], [32, 20, 34, 18], [20, 24, 26, 14],
];

const CANDLE_WIDTH = 6;
const GAP = 2.5;

export default function CandlestickSparkline() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-30">
      <motion.svg
        viewBox={`0 0 ${CANDLES.length * (CANDLE_WIDTH + GAP)} 100`}
        className="w-full max-w-3xl h-64"
        preserveAspectRatio="xMidYMid meet"
        initial="hidden"
        animate="visible"
      >
        {CANDLES.map(([open, close, high, low], i) => {
          const x = i * (CANDLE_WIDTH + GAP);
          const bullish = close < open; // lower Y = higher price
          const bodyTop = Math.min(open, close);
          const bodyHeight = Math.max(Math.abs(close - open), 1.5);
          const color = bullish ? 'var(--ll-bull)' : 'var(--ll-bear)';

          return (
            <motion.g
              key={i}
              variants={{
                hidden: { opacity: 0, scaleY: 0.4 },
                visible: {
                  opacity: 1,
                  scaleY: 1,
                  transition: { delay: i * 0.06, duration: 0.4, ease: 'easeOut' },
                },
              }}
              style={{ transformOrigin: `${x + CANDLE_WIDTH / 2}px 50px` }}
            >
              <line x1={x + CANDLE_WIDTH / 2} y1={high} x2={x + CANDLE_WIDTH / 2} y2={low} stroke={color} strokeWidth={1} />
              <rect x={x} y={bodyTop} width={CANDLE_WIDTH} height={bodyHeight} fill={color} />
            </motion.g>
          );
        })}
      </motion.svg>
    </div>
  );
}
