'use client';

import { useEffect, useState, useRef } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useMotionValueEvent,
} from 'framer-motion';
import Delta from '@/components/icons/Delta';
import { getAllMarketItems, proficiencyFill } from '@/lib/marketData';
import { useSafeReducedMotion } from '@/lib/motionPrefs';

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
const VOL_H = 40;
const GRID_LEVELS = [10, 30, 50, 70, 90];

// The chart's price is literally set by the watchlist gauges: skills
// sorted oldest-first (years desc, a proxy for "learned earliest") are
// bucketed into `count` groups, and each group's average proficiency
// fill becomes that candle's target price. Deterministic — a pure
// function of the skill data, no randomness.
function skillDrivenTargets(count: number): number[] {
  const items = [...getAllMarketItems()].sort((a, b) => b.years - a.years);
  const targets: number[] = [];
  for (let i = 0; i < count; i++) {
    const start = Math.floor((i / count) * items.length);
    const end = Math.max(start + 1, Math.floor(((i + 1) / count) * items.length));
    const slice = items.slice(start, end);
    const avgFill = slice.reduce((sum, it) => sum + proficiencyFill(it.proficiency), 0) / slice.length;
    targets.push(avgFill);
  }
  return targets;
}

// Candles chain open = previous close (as real OHLC data does) and
// close toward each bucket's proficiency-driven target, with a small
// index-based wiggle for texture — the trend is real data, the noise
// is just candle-to-candle visual variation.
function generateCandles(count: number, targets: number[]): [number, number, number, number][] {
  const candles: [number, number, number, number][] = [];
  let price = 95 - (targets[0] / 100) * 85;
  for (let i = 0; i < count; i++) {
    const targetY = 95 - (targets[i] / 100) * 85; // higher proficiency -> smaller y -> higher price
    const wiggle = Math.sin(i * 1.7) * 2.5 + Math.cos(i * 0.9) * 1.8;
    const open = price;
    const close = Math.min(94, Math.max(6, targetY + wiggle));
    const spread = 1.5 + Math.abs(Math.sin(i * 2.3)) * 2.5;
    const high = Math.max(2, Math.min(open, close) - spread);
    const low = Math.min(VIEW_H - 2, Math.max(open, close) + spread);
    candles.push([open, close, high, low]);
    price = close;
  }
  return candles;
}

// Deterministic volume bars, loosely correlated to each candle's body size.
function generateVolumes(candles: [number, number, number, number][]): number[] {
  return candles.map(([open, close], i) => {
    const base = Math.abs(close - open) * 2.2;
    const noise = Math.abs(Math.sin(i * 1.9)) * 12 + Math.abs(Math.cos(i * 0.6)) * 6;
    return Math.min(VOL_H - 2, Math.max(4, base + noise));
  });
}

const SKILL_TARGETS = skillDrivenTargets(CANDLE_COUNT);
const CANDLES = generateCandles(CANDLE_COUNT, SKILL_TARGETS);
const VOLUMES = generateVolumes(CANDLES);
const LAST_X = (CANDLE_COUNT - 1) * (CANDLE_WIDTH + GAP) + CANDLE_WIDTH / 2;
const LAST_Y = Math.min(CANDLES[CANDLES.length - 1][0], CANDLES[CANDLES.length - 1][1]);

const Y_AXIS_LABELS = GRID_LEVELS.map((v) => `$${(100 - v).toFixed(0)}`);

const X_AXIS_INDEXES = [0, Math.round(CANDLE_COUNT * 0.25), Math.round(CANDLE_COUNT * 0.5), Math.round(CANDLE_COUNT * 0.75), CANDLE_COUNT - 1];
const X_AXIS_LABELS = X_AXIS_INDEXES.map((i) => (i === CANDLE_COUNT - 1 ? 'NOW' : `T-${CANDLE_COUNT - 1 - i}`));

// Stylized "price" reading for the crosshair readout — flavor text for
// the metaphor, not a real financial claim.
function priceAt(y: number): string {
  return `$${(100 - y).toFixed(2)}`;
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
  const reduceMotion = useSafeReducedMotion();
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

  const [cOpen, cClose, cHigh, cLow] = CANDLES[crosshairIdx];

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

      {/* Price chart + Y-axis */}
      <div className="flex gap-2 md:gap-3">
        <div
          ref={chartRef}
          className="relative flex-1 min-w-0 h-[26vh] min-h-[200px] md:h-[32vh] md:min-h-[260px]"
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
            {/* Gridlines — chart furniture, present pre-market too */}
            {GRID_LEVELS.map((level) => (
              <line
                key={level}
                x1={0}
                y1={level}
                x2={VIEW_W}
                y2={level}
                stroke="var(--ll-line-dim)"
                strokeWidth={0.3}
              />
            ))}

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
                className="absolute top-2 -translate-x-1/2 whitespace-nowrap font-mono text-[9px] leading-[1.6] px-2 py-1 rounded"
                style={{ background: 'var(--ll-bg-1)', border: '1px solid var(--ll-line-dim)' }}
              >
                <div style={{ color: 'var(--ll-fg-2)' }}>O <span style={{ color: 'var(--ll-fg-1)' }}>{priceAt(cOpen)}</span></div>
                <div style={{ color: 'var(--ll-fg-2)' }}>H <span style={{ color: 'var(--ll-bull)' }}>{priceAt(cHigh)}</span></div>
                <div style={{ color: 'var(--ll-fg-2)' }}>L <span style={{ color: 'var(--ll-bear)' }}>{priceAt(cLow)}</span></div>
                <div style={{ color: 'var(--ll-fg-2)' }}>C <span style={{ color: 'var(--ll-fg-1)' }}>{priceAt(cClose)}</span></div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Y-axis price labels */}
        <div
          className="hidden md:flex flex-col justify-between py-0.5 w-14 shrink-0 font-mono text-[9px] text-right"
          style={{ color: 'var(--ll-fg-3)' }}
        >
          {Y_AXIS_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>

      {/* Volume sub-chart, width-matched to the price chart above */}
      <div className="flex gap-2 md:gap-3">
        <div className="relative flex-1 min-w-0 h-[7vh] min-h-[42px]">
          <svg
            viewBox={`0 0 ${VIEW_W} ${VOL_H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            {status === 'open' &&
              CANDLES.map(([open, close], i) => {
                const x = i * (CANDLE_WIDTH + GAP);
                const bullish = close < open;
                const barHeight = VOLUMES[i];
                return (
                  <motion.rect
                    key={i}
                    x={x}
                    y={VOL_H - barHeight}
                    width={CANDLE_WIDTH}
                    height={barHeight}
                    fill={bullish ? 'var(--ll-bull)' : 'var(--ll-bear)'}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.45 }}
                    transition={{ delay: reduceMotion ? 0 : 0.4 + i * 0.02, duration: 0.3, ease: EASE_OUT }}
                  />
                );
              })}
          </svg>
        </div>
        <div className="hidden md:block w-14 shrink-0" />
      </div>

      {/* X-axis time labels, width-matched to the price chart above */}
      <div className="flex gap-2 md:gap-3 -mt-2">
        <div
          className="hidden sm:flex flex-1 min-w-0 justify-between font-mono text-[9px] px-0.5"
          style={{ color: 'var(--ll-fg-4)' }}
        >
          {X_AXIS_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div className="hidden md:block w-14 shrink-0" />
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
