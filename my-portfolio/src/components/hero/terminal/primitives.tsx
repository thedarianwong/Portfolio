'use client';

import type { ReactNode } from 'react';

/*
 * The type system.
 *
 * Three roles, and only three: a semibold tightly-tracked sans for anything
 * that carries meaning, the same sans at regular weight for prose, and a small
 * uppercase mono for data labels. Colour appears only where it means
 * something -- bull green and bear red -- and nowhere else.
 *
 * Structure is carried by hairlines and whitespace rather than by boxes. The
 * previous version drew a border around almost every element, which is what
 * made a page of real content read as a form to be filled in.
 */

export const ACCENT: Record<string, string> = {
  bull: 'var(--t-bull)',
  bear: 'var(--t-bear)',
  amber: 'var(--t-amber)',
  data: 'var(--t-data)',
};

export function accentOf(id: string): string {
  return ACCENT[id] ?? ACCENT.bull;
}

/** Small uppercase mono label. The only decorative typeface on the page. */
export function Label({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`font-[family-name:var(--font-mono)] text-[10px] uppercase leading-none tracking-[0.16em] text-[var(--t-fg-faint)] ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Section header: a numbered eyebrow, a large tight title, one line of
 * context. Identical on every act, so the eye never has to re-learn where it
 * is between sections.
 */
export function SectionHead({
  title,
  brief,
  tight = false,
}: {
  title: string;
  brief: string;
  /** Less air below, for acts with enough rows to risk the bottom edge. */
  tight?: boolean;
}) {
  return (
    <header data-act-in className={tight ? 'mb-5 sm:mb-7' : 'mb-8 sm:mb-11'}>
      {/*
        No numbered eyebrow. The sequence carries no information a reader
        needs -- it was decoration dressed as structure, and the heading
        already holds the position on its own.
      */}
      <h2 className="text-[clamp(32px,5.2vw,60px)] font-semibold leading-[1.04] tracking-[-0.032em] text-[var(--t-fg)]">
        {title}
      </h2>
      <p className="mt-2.5 max-w-[46ch] text-[15px] leading-[1.5] text-[var(--t-fg-dim)] sm:text-[16px]">
        {brief}
      </p>
    </header>
  );
}

/**
 * A hairline-separated list row. `rule` is false on the first row of a list so
 * the group opens without a stray line above it.
 */
export function Row({
  children,
  rule = true,
  className = '',
}: {
  children: ReactNode;
  rule?: boolean;
  className?: string;
}) {
  return (
    <div
      data-act-in
      className={`py-4 sm:py-5 ${rule ? 'border-t border-[var(--t-grid)]' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

/** A figure and its label. Tabular so columns of numbers line up. */
export function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div>
      <div
        className="text-[clamp(26px,3.4vw,40px)] font-semibold leading-none tracking-[-0.03em] tabular-nums"
        style={{ color: accent ? accentOf(accent) : 'var(--t-fg)' }}
      >
        {value}
      </div>
      <div className="mt-2">
        <Label>{label}</Label>
      </div>
    </div>
  );
}

/**
 * A hairline meter. Animated with scaleX -- a transform composites, where
 * animating width would force layout on every frame.
 */
export function Meter({ ratio, accent = 'bull' }: { ratio: number; accent?: string }) {
  return (
    <div className="h-px w-full bg-[var(--t-grid-strong)]">
      <div
        data-meter
        className="h-full origin-left"
        style={{
          transform: `scaleX(${Math.max(0, Math.min(1, ratio))})`,
          background: accentOf(accent),
        }}
      />
    </div>
  );
}

/**
 * Deterministic candlestick sparkline, seeded off the row's own key so a given
 * project or skill always draws the same series. It is decoration, but it
 * should not flicker into something different on every render.
 *
 * Drawn finer than the old version: 2px bodies and hairline wicks, so at a
 * glance it reads as texture and only resolves into candles up close.
 */
export function Candles({
  seed,
  bars = 16,
  up = true,
  className = '',
}: {
  seed: string;
  bars?: number;
  up?: boolean;
  className?: string;
}) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };

  const W = 2;
  const GAP = 2.5;
  const H = 22;
  let price = H * 0.5;
  const out: Array<{ x: number; o: number; c: number; hi: number; lo: number }> = [];
  for (let i = 0; i < bars; i++) {
    const o = price;
    const c = Math.max(3, Math.min(H - 3, o + (rand() - 0.5) * 6 + (up ? 0.5 : -0.28)));
    out.push({
      x: i * (W + GAP),
      o,
      c,
      hi: Math.min(H - 1, Math.max(o, c) + rand() * 2.4),
      lo: Math.max(1, Math.min(o, c) - rand() * 2.4),
    });
    price = c;
  }

  return (
    <svg
      viewBox={`0 0 ${bars * (W + GAP)} ${H}`}
      width={bars * (W + GAP)}
      height={H}
      className={className}
      aria-hidden="true"
    >
      {out.map((d, i) => {
        const col = d.c >= d.o ? 'var(--t-bull)' : 'var(--t-bear)';
        return (
          <g key={i} fill={col} stroke={col}>
            <line
              x1={d.x + W / 2}
              x2={d.x + W / 2}
              y1={H - d.hi}
              y2={H - d.lo}
              strokeWidth={0.75}
            />
            <rect
              x={d.x}
              y={H - Math.max(d.o, d.c)}
              width={W}
              height={Math.max(1.25, Math.abs(d.c - d.o))}
            />
          </g>
        );
      })}
    </svg>
  );
}
