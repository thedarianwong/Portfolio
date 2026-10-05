'use client';

import { skillBars, workHistory } from '@/lib/hero/content';
import profile from '@/data/profile.json';

/**
 * The hero object: Darian as a boxed product. A terminal tile that rotates
 * through a single monotonic 0 -> 360 arc across the whole film, so the faces
 * arrive as a consequence of the turn rather than as separate tricks.
 *
 * Markup only -- every transform is applied by timeline.ts on the master
 * timeline, so the card stays frame-locked to the canvas and to seek().
 */
export default function ProductCard() {
  const bars = skillBars();
  const work = workHistory();
  const latest = work[work.length - 1];

  return (
    <div
      data-card-wrap
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[2] flex items-center justify-center"
      style={{ perspective: '1200px', perspectiveOrigin: '50% 45%' }}
    >
      <div
        data-card
        className="relative"
        style={{
          width: 'clamp(260px, 30vw, 400px)',
          aspectRatio: '3 / 4',
          transformStyle: 'preserve-3d',
          willChange: 'transform',
        }}
      >
        {/* ---------- FRONT: identity ---------- */}
        <div
          data-card-face="front"
          className="absolute inset-0 flex flex-col justify-between border-[1.5px] border-[var(--ad-rule)] bg-[var(--ad-paper)] p-5"
          style={{ backfaceVisibility: 'hidden', transform: 'translateZ(14px)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.18em] text-[var(--ad-ink-soft)]">
              Model
            </span>
            <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.18em] text-[var(--ad-ink-soft)]">
              Est. 2022
            </span>
          </div>

          <div>
            <h2 className="font-[family-name:var(--font-display)] text-[clamp(26px,3.4vw,40px)] uppercase leading-[0.86] tracking-[-0.01em] text-[var(--ad-ink)]">
              Darian
              <br />
              Wong
            </h2>
            <p className="mt-3 border-t-[1.5px] border-[var(--ad-rule)] pt-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.14em] text-[var(--ad-ink)]">
              {profile.tagline}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em]">
            <dt className="text-[var(--ad-ink-soft)]">Base</dt>
            <dd className="text-right text-[var(--ad-ink)]">Vancouver</dd>
            <dt className="text-[var(--ad-ink-soft)]">Status</dt>
            <dd className="text-right text-[var(--ad-ink)]">Available</dd>
            <dt className="text-[var(--ad-ink-soft)]">Deployed</dt>
            <dd className="text-right tabular-nums text-[var(--ad-ink)]">
              {work.length}&times;
            </dd>
          </dl>
        </div>

        {/* ---------- BACK: spec sheet ---------- */}
        <div
          data-card-face="back"
          className="absolute inset-0 flex flex-col justify-between border-[1.5px] border-[var(--ad-rule)] bg-[var(--ad-paper)] p-5"
          style={{
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg) translateZ(14px)',
          }}
        >
          <div className="flex items-baseline justify-between">
            <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.18em] text-[var(--ad-ink-soft)]">
              Specifications
            </span>
            <span className="font-[family-name:var(--font-mono)] text-[10px] tabular-nums text-[var(--ad-ink-soft)]">
              {bars.length}
            </span>
          </div>

          <ul className="flex flex-col gap-2.5">
            {bars.map((bar) => (
              <li key={bar.category}>
                <div className="flex items-baseline justify-between font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--ad-ink)]">
                  <span>{bar.category}</span>
                  <span className="tabular-nums text-[var(--ad-ink-soft)]">
                    {bar.count}
                  </span>
                </div>
                {/* Scale, not width -- width animates layout, scale composites. */}
                <div className="mt-1 h-[6px] w-full border-[1.5px] border-[var(--ad-rule)]">
                  <div
                    data-card-bar
                    className="h-full origin-left bg-[var(--ad-ink)]"
                    style={{ transform: `scaleX(${bar.ratio})` }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <p className="border-t-[1.5px] border-[var(--ad-rule)] pt-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--ad-ink-soft)]">
            Latest &middot; {latest?.short ?? '--'}
          </p>
        </div>

        {/* ---------- EDGES: thickness ----------
            Four slabs so the card reads as a solid object at the 90 and 270
            degree points of the arc, where a flat plane would vanish. */}
        {(
          [
            { t: 'rotateY(90deg) translateZ(calc(50% - 0px))', w: '28px', h: '100%', x: 'right-0 top-0' },
            { t: 'rotateY(-90deg) translateZ(calc(50% - 0px))', w: '28px', h: '100%', x: 'left-0 top-0' },
          ] as const
        ).map((edge, i) => (
          <div
            key={i}
            className={`absolute ${edge.x} border-y-[1.5px] border-[var(--ad-rule)] bg-[var(--ad-ink)] opacity-90`}
            style={{
              width: edge.w,
              height: edge.h,
              transform: edge.t,
              transformOrigin: i === 0 ? 'right center' : 'left center',
            }}
          />
        ))}
      </div>
    </div>
  );
}
