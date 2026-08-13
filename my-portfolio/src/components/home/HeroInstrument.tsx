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

// Strong ease-out — built-in CSS/Motion easings are too weak to feel
// intentional (per Emil Kowalski's animation framework).
const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const CANDLE_COUNT = 22;
const CANDLE_WIDTH = 6;
const GAP = 2.5;
const VIEW_W = CANDLE_COUNT * (CANDLE_WIDTH + GAP);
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
const LAST_X = (CANDLE_COUNT - 1) * (CANDLE_WIDTH + GAP) + CANDLE_WIDTH / 2;
const LAST_Y = Math.min(CANDLES[CANDLES.length - 1][0], CANDLES[CANDLES.length - 1][1]);

// Pin dossier facts along the timeline, evenly spaced — these only
// need an x-position (a dot on the chart); their text lives in a
// separate flex row below, so nothing can ever overlap the chart or
// the price tag, and items can't overlap each other either.
function annotationSpots(count: number, items: number): number[] {
  const spots: number[] = [];
  for (let i = 0; i < items; i++) {
    spots.push(Math.round(((i + 0.5) / items) * (count - 1)));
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
    <div className="relative w-full flex flex-col gap-4 md:gap-6">
      {/* Masthead — status + live quote. Its own row, never over the chart. */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div
          className="flex items-center gap-2 font-mono text-[11px] tracking-[0.15em] uppercase"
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

        <motion.div
          className="text-left md:text-right"
          initial={false}
          animate={status === 'open' ? 'shown' : 'hidden'}
          variants={{
            hidden: { opacity: 0, y: reduceMotion ? 0 : 8 },
            shown: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
        >
          <div
            className="flex items-center gap-2 md:justify-end font-mono text-xs mb-1"
            style={{ color: 'var(--ll-bull)' }}
          >
            <Delta direction="up" size={9} />
            LAST PRINT
          </div>
          <div
            className="font-ledgerDisplay font-semibold leading-none"
            style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(2rem, 6vw, 4.5rem)' }}
          >
            {name}
          </div>
          <div
            className="font-mono text-xs md:text-sm tracking-[0.1em] uppercase mt-2"
            style={{ color: 'var(--ll-fg-2)' }}
          >
            {role}
          </div>
        </motion.div>
      </div>

      {/* Chart — pure graphic, no text laid over it. */}
      <div className="relative w-full h-[30vh] min-h-[220px] md:h-[38vh] md:min-h-[300px]">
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
              x2={VIEW_W}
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
                  transition={{ delay: reduceMotion ? 0 : i * 0.035, duration: 0.35, ease: EASE_OUT }}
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

          {/* Annotation ticks — a dot on the line only, no text; the text
              lives in the strip below. */}
          {status === 'open' &&
            spots.map((idx, i) => {
              const [o, c] = CANDLES[idx];
              const x = idx * (CANDLE_WIDTH + GAP) + CANDLE_WIDTH / 2;
              const y = Math.min(o, c);
              return (
                <motion.circle
                  key={idx}
                  cx={x}
                  cy={y}
                  r={1.6}
                  fill="var(--ll-amber)"
                  initial={{ opacity: 0, scale: reduceMotion ? 1 : 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: reduceMotion ? 0 : 0.9 + i * 0.08, duration: 0.25, ease: EASE_OUT }}
                />
              );
            })}

          {/* Live marker at the endpoint — pulses, no text, no collision risk. */}
          {status === 'open' && (
            <motion.circle
              cx={LAST_X}
              cy={LAST_Y}
              r={2}
              fill="var(--ll-bull)"
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: reduceMotion ? 0 : 1.05, duration: 0.3, ease: EASE_OUT }}
            />
          )}
        </svg>
      </div>

      {/* Annotation strip — dossier facts as a normal flex row, so they
          can never overlap the chart, the masthead, or each other. */}
      <div
        className="flex flex-wrap gap-x-6 gap-y-2 pt-4"
        style={{ borderTop: '1px solid var(--ll-line-dim)' }}
      >
        {dossier.map((item, i) => (
          <motion.div
            key={item.label}
            className="font-mono text-[10px] md:text-xs tracking-wide whitespace-nowrap"
            initial={false}
            animate={status === 'open' ? 'shown' : 'hidden'}
            variants={{
              hidden: { opacity: 0, y: reduceMotion ? 0 : 6 },
              shown: { opacity: 1, y: 0 },
            }}
            transition={{ delay: reduceMotion ? 0 : 0.95 + i * 0.06, duration: 0.3, ease: EASE_OUT }}
          >
            <span style={{ color: 'var(--ll-amber)' }}>{item.label}</span>
            <span style={{ color: 'var(--ll-fg-2)' }}> · {item.value}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
