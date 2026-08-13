'use client';

import { useState, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import Delta from '@/components/icons/Delta';
import { generateProjectCandles, chartHeadline, type Project } from '@/lib/projectsData';

type ProjectChartProps = {
  project: Project;
  color: string;
};

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const CANDLE_WIDTH = 6;
const GAP = 2.5;
const VIEW_H = 100;
const GRID_LEVELS = [10, 30, 50, 70, 90];

function priceAt(y: number): string {
  return `$${(100 - y).toFixed(2)}`;
}

export default function ProjectChart({ project, color }: ProjectChartProps) {
  const reduceMotion = useReducedMotion();
  const chartRef = useRef<HTMLDivElement>(null);
  const [crosshairIdx, setCrosshairIdx] = useState<number | null>(null);

  const candles = generateProjectCandles(project);
  const viewW = candles.length * (CANDLE_WIDTH + GAP);
  const headline = chartHeadline(candles);
  const yAxisLabels = GRID_LEVELS.map((v) => `$${((100 - v) * 1.85 + 12).toFixed(0)}`);

  function handlePointerMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!chartRef.current) return;
    const rect = chartRef.current.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    const idx = Math.round(pct * (candles.length - 1));
    setCrosshairIdx(Math.min(Math.max(idx, 0), candles.length - 1));
  }

  const hovered = crosshairIdx !== null ? candles[crosshairIdx] : null;

  return (
    <div className="flex flex-col gap-4" style={{ border: '1px solid var(--ll-line-dim)' }}>
      {/* Headline */}
      <div className="flex items-start justify-between px-4 pt-4">
        <div>
          <p className="font-mono text-[10px] tracking-widest uppercase" style={{ color }}>
            {project.category}
          </p>
          <h2
            className="font-ledgerDisplay font-semibold leading-tight mt-1"
            style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(1.25rem, 2.5vw, 1.75rem)' }}
          >
            {project.title}
          </h2>
        </div>
        <div className="text-right">
          <p className="font-mono text-lg" style={{ color: 'var(--ll-fg-0)' }}>
            {hovered ? priceAt(Math.min(hovered[0], hovered[1])) : headline.price}
          </p>
          <p
            className="flex items-center justify-end gap-1 font-mono text-[11px]"
            style={{ color: headline.positive ? 'var(--ll-bull)' : 'var(--ll-bear)' }}
          >
            <Delta direction={headline.positive ? 'up' : 'down'} size={8} />
            {headline.change}
          </p>
        </div>
      </div>

      {/* Chart + Y-axis */}
      <div className="flex gap-2 px-4">
        <div
          ref={chartRef}
          className="relative flex-1 min-w-0 h-[28vh] min-h-[220px]"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setCrosshairIdx(null)}
        >
          <svg
            viewBox={`0 0 ${viewW} ${VIEW_H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            {GRID_LEVELS.map((level) => (
              <line key={level} x1={0} y1={level} x2={viewW} y2={level} stroke="var(--ll-line-dim)" strokeWidth={0.3} />
            ))}
            {candles.map(([open, close, high, low], i) => {
              const x = i * (CANDLE_WIDTH + GAP);
              const bullish = close < open;
              const bodyTop = Math.min(open, close);
              const bodyHeight = Math.max(Math.abs(close - open), 1.5);
              const candleColor = bullish ? 'var(--ll-bull)' : 'var(--ll-bear)';
              return (
                <motion.g
                  key={`${project.id}-${i}`}
                  initial={{ opacity: 0, scaleY: reduceMotion ? 1 : 0.3 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  transition={{ delay: reduceMotion ? 0 : i * 0.03, duration: 0.3, ease: EASE_OUT }}
                  style={{ transformOrigin: `${x + CANDLE_WIDTH / 2}px ${VIEW_H / 2}px` }}
                >
                  <line x1={x + CANDLE_WIDTH / 2} y1={high} x2={x + CANDLE_WIDTH / 2} y2={low} stroke={candleColor} strokeWidth={1} />
                  <rect x={x} y={bodyTop} width={CANDLE_WIDTH} height={bodyHeight} fill={candleColor} />
                </motion.g>
              );
            })}
            {crosshairIdx !== null && (
              <line
                x1={crosshairIdx * (CANDLE_WIDTH + GAP) + CANDLE_WIDTH / 2}
                y1={0}
                x2={crosshairIdx * (CANDLE_WIDTH + GAP) + CANDLE_WIDTH / 2}
                y2={VIEW_H}
                stroke="var(--ll-line-acc)"
                strokeWidth={0.4}
                strokeDasharray="2,2"
              />
            )}
          </svg>
        </div>

        <div className="hidden md:flex flex-col justify-between py-0.5 w-14 shrink-0 font-mono text-[9px] text-right" style={{ color: 'var(--ll-fg-3)' }}>
          {yAxisLabels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
