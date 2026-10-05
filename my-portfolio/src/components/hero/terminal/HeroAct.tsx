'use client';

import { ACTS } from '@/lib/hero/acts';
import { profile, workHistory } from '@/lib/hero/content';
import ProductCard from '@/components/hero/ProductCard';
import { Label } from './primitives';

/**
 * Act 00. The only cinematic screen -- full viewport, the product card
 * centred, everything else deferring to it. From here down the page becomes a
 * terminal, which is the contrast that makes the opening read as an opening.
 */
export default function HeroAct() {
  const act = ACTS[0];
  const work = workHistory();
  const live = work.find((w) => w.ongoing);

  return (
    <section
      id={act.id}
      data-act={act.id}
      className="relative flex min-h-[100svh] flex-col justify-between px-5 pb-10 pt-36 sm:px-8 sm:pb-14 sm:pt-40"
    >
      <div data-reveal className="max-w-[22rem]">
        <Label>Now trading</Label>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-[clamp(38px,8.5vw,92px)] uppercase leading-[0.84] tracking-[-0.02em] text-[var(--t-fg)]">
          Darian
          <br />
          Wong
        </h1>
        <p className="mt-4 max-w-[30ch] font-[family-name:var(--font-mono)] text-[12px] uppercase leading-relaxed tracking-[0.12em] text-[var(--t-fg-dim)]">
          {profile.tagline} · Vancouver, BC
        </p>
      </div>

      {/* The card sits in its own fixed layer (z-2) between the particle
          canvases, so it is not laid out here -- only summoned. */}
      <ProductCard />

      <div
        data-reveal
        className="flex flex-wrap items-end justify-between gap-4 border-t border-[var(--t-grid)] pt-4"
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.14em]">
            <span
              className="status-dot inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: 'var(--t-bull)' }}
            />
            <span style={{ color: 'var(--t-bull)' }}>Available 2026</span>
          </span>
          {live && (
            <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)]">
              Currently · {live.short}
            </span>
          )}
        </div>
        <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[var(--t-fg-faint)]">
          Scroll &darr;
        </span>
      </div>
    </section>
  );
}
