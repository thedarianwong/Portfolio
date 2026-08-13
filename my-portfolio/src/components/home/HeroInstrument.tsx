'use client';

import { useEffect, useState, useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useMotionValue,
  useSpring,
  useTransform,
  useMotionValueEvent,
} from 'framer-motion';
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

// Stylized "price" reading for the crosshair readout — flavor text for
// the metaphor, not a real financial claim.
function priceAt(close: number): string {
  return `$${(100 - close).toFixed(2)}`;
}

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
  const [hoverDossierIdx, setHoverDossierIdx] = useState<number | null>(null);
  const [crosshairActive, setCrosshairActive] = useState(false);
  const [crosshairIdx, setCrosshairIdx] = useState(CANDLE_COUNT - 1);
  const reduceMotion = useReducedMotion();
  const chartRef = useRef<HTMLDivElement>(null);

  // Spring-follows the pointer so the crosshair has real momentum
  // instead of snapping instantly (decorative mouse interaction, per
  // Emil Kowalski's spring-tracking pattern).
  const rawX = useMotionValue(100);
  const springX = useSpring(rawX, { stiffness: 300, damping: 32 });
  const crosshairLeft = useTransform(springX, (v) => `${v}%`);

  useMotionValueEvent(rawX, 'change', (latest) => {
    const idx = Math.round((latest / 100) * (CANDLE_COUNT - 1));
    setCrosshairIdx(Math.min(Math.max(idx, 0), CANDLE_COUNT - 1));
  });

  useEffect(() => {
    const id = setTimeout(() => setStatus('open'), reduceMotion ? 0 : 550);
    return () => clearTimeout(id);
  }, [reduceMotion]);

  const spots = annotationSpots(CANDLE_COUNT, dossier.length);

  function handlePointerMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!chartRef.current) return;
    const rect = chartRef.current.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    rawX.set(Math.min(Math.max(pct, 0), 100));
  }

  const crosshairCandle = CANDLES[crosshairIdx];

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

      {/* Chart — pure graphic, no text laid over it except the hover readout. */}
      <div
        ref={chartRef}
        className="relative w-full h-[30vh] min-h-[220px] md:h-[38vh] md:min-h-[300px]"
        onMouseMove={handlePointerMove}
        onMouseEnter={() => setCrosshairActive(true)}
        onMouseLeave={() => setCrosshairActive(false)}
      >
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
              lives in the strip below. Highlights when its strip item is hovered. */}
          {status === 'open' &&
            spots.map((idx, i) => {
              const [o, c] = CANDLES[idx];
              const x = idx * (CANDLE_WIDTH + GAP) + CANDLE_WIDTH / 2;
              const y = Math.min(o, c);
              const highlighted = hoverDossierIdx === i;
              return (
                <motion.circle
                  key={idx}
                  cx={x}
                  cy={y}
                  fill="var(--ll-amber)"
                  initial={{ opacity: 0, scale: reduceMotion ? 1 : 0 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    r: highlighted ? 3 : 1.6,
                  }}
                  transition={{
                    delay: reduceMotion ? 0 : 0.9 + i * 0.08,
                    duration: highlighted ? 0.2 : 0.25,
                    ease: EASE_OUT,
                  }}
                  style={highlighted ? { filter: 'drop-shadow(0 0 3px var(--ll-amber))' } : undefined}
                />
              );
            })}

          {/* Live marker at the endpoint — pulses continuously, not just on entrance. */}
          {status === 'open' && (
            <motion.circle
              cx={LAST_X}
              cy={LAST_Y}
              r={2}
              fill="var(--ll-bull)"
              className="status-dot"
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: reduceMotion ? 0 : 1.05, duration: 0.3, ease: EASE_OUT }}
            />
          )}
        </svg>

        {/* Crosshair — spring-follows the pointer, desktop only (no touch mousemove). */}
        {status === 'open' && !reduceMotion && (
          <motion.div
            className="absolute inset-y-0 pointer-events-none hidden md:block"
            style={{
              left: crosshairLeft,
              opacity: crosshairActive ? 1 : 0,
              borderLeft: '1px dashed var(--ll-line-acc)',
              transition: 'opacity 150ms ease-out',
            }}
          >
            <div
              className="absolute top-2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] px-1.5 py-0.5 rounded"
              style={{ background: 'var(--ll-bg-1)', color: 'var(--ll-data)', border: '1px solid var(--ll-line-dim)' }}
            >
              {priceAt(Math.min(crosshairCandle[0], crosshairCandle[1]))}
            </div>
          </motion.div>
        )}
      </div>

      {/* Annotation strip — dossier facts as a normal flex row, so they
          can never overlap the chart, the masthead, or each other.
          Hovering an item highlights its dot on the chart above. */}
      <div
        className="flex flex-wrap gap-x-6 gap-y-2 pt-4"
        style={{ borderTop: '1px solid var(--ll-line-dim)' }}
      >
        {dossier.map((item, i) => (
          <motion.div
            key={item.label}
            className="font-mono text-[10px] md:text-xs tracking-wide whitespace-nowrap cursor-default"
            initial={false}
            animate={status === 'open' ? 'shown' : 'hidden'}
            variants={{
              hidden: { opacity: 0, y: reduceMotion ? 0 : 6 },
              shown: { opacity: 1, y: 0 },
            }}
            transition={{ delay: reduceMotion ? 0 : 0.95 + i * 0.06, duration: 0.3, ease: EASE_OUT }}
            onMouseEnter={() => setHoverDossierIdx(i)}
            onMouseLeave={() => setHoverDossierIdx((cur) => (cur === i ? null : cur))}
          >
            <span style={{ color: 'var(--ll-amber)' }}>{item.label}</span>
            <span style={{ color: 'var(--ll-fg-2)' }}> · {item.value}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
