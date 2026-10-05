'use client';

import { kpis, workHistory } from '@/lib/hero/content';
import { Candles } from './terminal/primitives';

/**
 * The quote tile: Darian as a ticker.
 *
 * Deliberately NOT `position: fixed`. The stage applies a transform to each
 * act wrapper, and a transformed ancestor becomes the containing block for
 * fixed descendants -- so a fixed card stops positioning against the viewport
 * and blows out of its column. It lays out in flow instead.
 *
 * It also no longer repeats the name: the headline next to it already says
 * that, and the tile earns its place by showing what the headline cannot.
 */
export default function ProductCard() {
  const work = workHistory();
  const live = work.find((w) => w.ongoing);
  const stats = kpis().slice(0, 3);

  return (
    <div
      className="w-full max-w-[380px] border border-[var(--t-grid-strong)] bg-[var(--t-panel)]/95 backdrop-blur-[3px]"
      style={{ willChange: 'transform' }}
    >
      {/* Quote header */}
      <div className="flex items-baseline justify-between border-b border-[var(--t-grid-strong)] px-4 py-2.5">
        <span className="font-[family-name:var(--font-display)] text-[15px] tracking-[0.04em] text-[var(--t-fg)]">
          DW
        </span>
        <span className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.16em] text-[var(--t-fg-dim)]">
          Vancouver · Est. 2022
        </span>
      </div>

      {/* The "price": availability is the thing a recruiter is actually
          checking, so it gets the big number treatment. */}
      <div className="flex items-end justify-between gap-3 px-4 py-4">
        <div>
          <span className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.16em] text-[var(--t-fg-dim)]">
            Status
          </span>
          <p
            className="mt-1 font-[family-name:var(--font-display)] text-[34px] leading-none"
            style={{ color: 'var(--t-bull)' }}
          >
            OPEN
          </p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--t-fg-dim)]">
            &#9650; Available 2026
          </p>
        </div>
        <Candles seed="dw-quote" bars={16} up />
      </div>

      {/* Derived stats -- nothing here is typed by hand. */}
      <dl className="grid grid-cols-3 divide-x divide-[var(--t-grid)] border-y border-[var(--t-grid-strong)]">
        {stats.map((k) => (
          <div key={k.label} className="px-3 py-2.5">
            <dt className="font-[family-name:var(--font-mono)] text-[8.5px] uppercase leading-tight tracking-[0.12em] text-[var(--t-fg-faint)]">
              {k.label}
            </dt>
            <dd className="mt-1 font-[family-name:var(--font-display)] text-[20px] leading-none tabular-nums text-[var(--t-fg)]">
              {k.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex items-center justify-between px-4 py-2.5">
        <span className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)]">
          Current
        </span>
        <span className="flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--t-fg)]">
          <span
            className="status-dot inline-block h-1.5 w-1.5 rounded-full"
            style={{ background: 'var(--t-bull)' }}
          />
          {live?.short ?? '--'}
        </span>
      </div>
    </div>
  );
}
