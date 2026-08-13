'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import Delta from '@/components/icons/Delta';

type DossierItem = { label: string; value: string };

type HeroInstrumentProps = {
  name: string;
  role: string;
  dossier: DossierItem[];
};

const CANDLE_COUNT = 22;
const CANDLE_WIDTH = 6;
const GAP = 2.5;
const TRAILING_SPACE = 20; // empty viewBox units after the last candle, reserved for the price tag
const VIEW_W = CANDLE_COUNT * (CANDLE_WIDTH + GAP) + TRAILING_SPACE;
const VIEW_H = 100;

// Deterministic upward-trending price path with organic noise — a pure
// function of index, no randomness, so it's stable across renders/SSR.
function generateCandles(count: number): [number, number, number, number][] {
  const candles: [number, number, number, number][] = [];
  let price = 82;
  for (let i = 0; i < count; i++) {
    const trend = (i / count) * 62;
    const wiggle = Math.sin(i * 1.7) * 4 + Math.cos(i * 0.9) * 2.5;
    const open = price;
    const close = Math.max(8, 82 - trend + wiggle);
    const spread = 2 + Math.abs(Math.sin(i * 2.3)) * 3;
    const high = Math.max(2, Math.min(open, close) - spread);
    const low = Math.min(VIEW_H - 2, Math.max(open, close) + spread);
    candles.push([open, close, high, low]);
    price = close;
  }
  return candles;
}

const CANDLES = generateCandles(CANDLE_COUNT);
const LAST = CANDLES[CANDLES.length - 1];
const LAST_X_PCT = (((CANDLE_COUNT - 1) * (CANDLE_WIDTH + GAP) + CANDLE_WIDTH / 2) / VIEW_W) * 100;
const LAST_Y_PCT = Math.min(LAST[0], LAST[1]);

// Pin dossier facts along the first ~72% of the timeline, leaving the
// tail clear for the price tag so the two never collide.
function annotationSpots(count: number, items: number): number[] {
  const usable = Math.floor(count * 0.72);
  const spots: number[] = [];
  for (let i = 0; i < items; i++) {
    spots.push(Math.round(((i + 1) / (items + 1)) * usable));
  }
  return spots;
}

export default function HeroInstrument({ name, role, dossier }: HeroInstrumentProps) {
  const [status, setStatus] = useState<'pre' | 'open'>('pre');
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const id = setTimeout(() => setStatus('open'), reduceMotion ? 0 : 550);
    return () => clearTimeout(id);
  }, [reduceMotion]);

  const spots = annotationSpots(CANDLE_COUNT, dossier.length);

  return (
    <div className="relative w-full h-[46vh] min-h-[340px] md:h-[56vh] md:min-h-[420px]">
      {/* Status badge */}
      <div
        className="absolute top-0 left-0 flex items-center gap-2 font-mono text-[11px] tracking-[0.15em] uppercase z-20"
        style={{ color: status === 'open' ? 'var(--ll-bull)' : 'var(--ll-fg-3)' }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full status-dot"
          style={{
            background: status === 'open' ? 'var(--ll-bull)' : 'var(--ll-fg-4)',
            boxShadow: status === 'open' ? '0 0 8px var(--ll-bull)' : 'none',
          }}
        />
        {status === 'open' ? 'Market Open · $DW' : 'Pre-Market'}
      </div>

      {/* Chart */}
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        {status === 'pre' && (
          <motion.line
            x1={0}
            y1={82}
            x2={CANDLE_COUNT * (CANDLE_WIDTH + GAP)}
            y2={82}
            stroke="var(--ll-fg-4)"
            strokeWidth={0.5}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          />
        )}
        {status === 'open' &&
          CANDLES.map(([open, close, high, low], i) => {
            const x = i * (CANDLE_WIDTH + GAP);
            const bullish = close < open;
            const bodyTop = Math.min(open, close);
            const bodyHeight = Math.max(Math.abs(close - open), 1.5);
            const color = bullish ? 'var(--ll-bull)' : 'var(--ll-bear)';

            return (
              <motion.g
                key={i}
                initial={{ opacity: 0, scaleY: reduceMotion ? 1 : 0.3 }}
                animate={{ opacity: 1, scaleY: 1 }}
                transition={{ delay: reduceMotion ? 0 : i * 0.035, duration: 0.35, ease: 'easeOut' }}
                style={{ transformOrigin: `${x + CANDLE_WIDTH / 2}px ${VIEW_H / 2}px` }}
              >
                <line
                  x1={x + CANDLE_WIDTH / 2}
                  y1={high}
                  x2={x + CANDLE_WIDTH / 2}
                  y2={low}
                  stroke={color}
                  strokeWidth={1}
                />
                <rect x={x} y={bodyTop} width={CANDLE_WIDTH} height={bodyHeight} fill={color} />
              </motion.g>
            );
          })}
      </svg>

      {/* Annotation callouts — dossier facts pinned along the timeline */}
      {status === 'open' &&
        dossier.map((item, i) => {
          const idx = spots[i];
          const [o, c] = CANDLES[idx];
          const x = ((idx * (CANDLE_WIDTH + GAP) + CANDLE_WIDTH / 2) / VIEW_W) * 100;
          const y = Math.min(o, c);
          const above = i % 2 === 0;

          return (
            <motion.div
              key={item.label}
              className="absolute pointer-events-none"
              style={{ left: `${x}%`, top: `${y}%` }}
              initial={{ opacity: 0, y: reduceMotion ? 0 : above ? 6 : -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduceMotion ? 0 : 0.9 + i * 0.08, duration: 0.3, ease: 'easeOut' }}
            >
              <div
                className={`absolute left-1/2 -translate-x-1/2 w-px ${above ? 'bottom-0' : 'top-0'}`}
                style={{ height: '14px', background: 'var(--ll-line-acc)' }}
              />
              <div
                className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] tracking-wide ${
                  above ? 'bottom-[18px]' : 'top-[18px]'
                }`}
              >
                <span style={{ color: 'var(--ll-amber)' }}>{item.label}</span>
                <span style={{ color: 'var(--ll-fg-2)' }}> · {item.value}</span>
              </div>
            </motion.div>
          );
        })}

      {/* Price tag — the live quote, anchored at the chart's endpoint */}
      {status === 'open' && (
        <motion.div
          className="absolute pointer-events-none text-right"
          style={{ right: `${100 - LAST_X_PCT}%`, top: `${LAST_Y_PCT}%`, transform: 'translateY(-50%)' }}
          initial={{ opacity: 0, x: reduceMotion ? 0 : 8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: reduceMotion ? 0.1 : 1.1, duration: 0.4, ease: 'easeOut' }}
        >
          <div className="pr-4">
            <div
              className="flex items-center justify-end gap-2 font-mono text-xs mb-1"
              style={{ color: 'var(--ll-bull)' }}
            >
              LAST PRINT
              <Delta direction="up" size={9} />
            </div>
            <div
              className="font-ledgerDisplay font-semibold leading-none whitespace-nowrap"
              style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(1.5rem, 4.5vw, 3.5rem)' }}
            >
              {name}
            </div>
            <div
              className="font-mono text-xs md:text-sm tracking-[0.1em] uppercase mt-2"
              style={{ color: 'var(--ll-fg-2)' }}
            >
              {role}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
