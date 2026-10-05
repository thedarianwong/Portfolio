'use client';

import type { ReactNode } from 'react';

/*
 * Terminal primitives. Bloomberg grammar: hairline grid, monospace labels,
 * tabular numerals, a small fixed set of data colours that each mean one
 * thing. Everything here is layout-only -- motion is applied by the act
 * sections so it stays on one timeline.
 */

export const ACCENT: Record<string, string> = {
  bull: 'var(--t-bull)',
  bear: 'var(--t-bear)',
  amber: 'var(--t-amber)',
  data: 'var(--t-data)',
};

export function accentOf(id: string): string {
  return ACCENT[id] ?? ACCENT.amber;
}

/** Small uppercase mono label -- the workhorse of the whole layout. */
export function Label({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`font-[family-name:var(--font-mono)] text-[10px] uppercase leading-none tracking-[0.16em] text-[var(--t-fg-dim)] ${className}`}
    >
      {children}
    </span>
  );
}

/** Bordered surface. `inset` drops the padding for tables that rule themselves. */
export function Panel({
  children,
  className = '',
  inset = false,
}: {
  children: ReactNode;
  className?: string;
  inset?: boolean;
}) {
  return (
    <div
      className={`border border-[var(--t-grid-strong)] bg-[var(--t-panel)] ${
        inset ? '' : 'p-4 sm:p-5'
      } ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Section header. The code + rule + brief is what makes a page of content read
 * as a terminal screen rather than as a CV.
 */
export function ActHeader({
  code,
  title,
  brief,
  accent,
}: {
  code: string;
  title: string;
  brief: string;
  accent: string;
}) {
  const color = accentOf(accent);
  return (
    <header className="mb-6 sm:mb-8">
      <div className="flex items-baseline gap-3">
        <span
          className="font-[family-name:var(--font-mono)] text-[11px] tabular-nums tracking-[0.18em]"
          style={{ color }}
        >
          {code}
        </span>
        <h2 className="font-[family-name:var(--font-display)] text-[clamp(26px,5vw,52px)] uppercase leading-[0.9] tracking-[-0.01em] text-[var(--t-fg)]">
          {title}
        </h2>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="h-[2px] w-10 shrink-0" style={{ background: color }} />
        <div className="h-px flex-1 bg-[var(--t-grid)]" />
      </div>
      <p className="mt-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)]">
        {brief}
      </p>
    </header>
  );
}

/** Big tabular number with a label and a note. The dashboard's headline unit. */
export function KpiTile({
  label,
  value,
  note,
  accent = 'bull',
}: {
  label: string;
  value: string;
  note: string;
  accent?: string;
}) {
  const color = accentOf(accent);
  return (
    <div className="border border-[var(--t-grid-strong)] bg-[var(--t-panel)] p-3 sm:p-4">
      <Label>{label}</Label>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span
          data-kpi-value
          className="font-[family-name:var(--font-display)] text-[clamp(28px,4.4vw,44px)] leading-none tabular-nums"
          style={{ color }}
        >
          {value}
        </span>
        <span className="font-[family-name:var(--font-mono)] text-[11px]" style={{ color }}>
          &#9650;
        </span>
      </div>
      <p className="mt-1.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.1em] text-[var(--t-fg-faint)]">
        {note}
      </p>
    </div>
  );
}

/**
 * Horizontal meter. Animated with scaleX (a transform) rather than width,
 * so it composites instead of forcing layout on every frame.
 */
export function Meter({ ratio, accent = 'bull' }: { ratio: number; accent?: string }) {
  return (
    <div className="h-[6px] w-full border border-[var(--t-grid-strong)] bg-[var(--t-panel-2)]">
      <div
        data-meter
        className="h-full origin-left"
        style={{ transform: `scaleX(${Math.max(0, Math.min(1, ratio))})`, background: accentOf(accent) }}
      />
    </div>
  );
}

/**
 * Deterministic candlestick sparkline. Seeded off the row's own key so a given
 * project or skill always draws the same series -- it is decoration, but it
 * should not flicker into something different on every render.
 */
export function Candles({
  seed,
  bars = 14,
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

  const W = 4;
  const GAP = 2;
  const H = 26;
  let price = H * 0.5;
  const out: Array<{ x: number; o: number; c: number; hi: number; lo: number }> = [];
  for (let i = 0; i < bars; i++) {
    const o = price;
    const drift = up ? 0.55 : -0.3;
    const c = Math.max(3, Math.min(H - 3, o + (rand() - 0.5) * 7 + drift));
    out.push({
      x: i * (W + GAP),
      o,
      c,
      hi: Math.min(H - 1, Math.max(o, c) + rand() * 3),
      lo: Math.max(1, Math.min(o, c) - rand() * 3),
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
        const bull = d.c >= d.o;
        const col = bull ? 'var(--t-bull)' : 'var(--t-bear)';
        const top = H - Math.max(d.o, d.c);
        const bodyH = Math.max(1.5, Math.abs(d.c - d.o));
        return (
          <g key={i} fill={col} stroke={col}>
            <line
              x1={d.x + W / 2}
              x2={d.x + W / 2}
              y1={H - d.hi}
              y2={H - d.lo}
              strokeWidth={1}
            />
            <rect x={d.x} y={top} width={W} height={bodyH} />
          </g>
        );
      })}
    </svg>
  );
}
