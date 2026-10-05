'use client';

import { BEATS } from '@/lib/hero/beats';

/**
 * Narration boxes, one pair per beat, following the Santioni grammar: hard
 * 1.5px rule, paper fill, uppercase, asymmetric placement that alternates
 * sides so the eye is never parked.
 *
 * Deliberately poster-scale. Small type here is the single thing most likely
 * to make the page read as a dashboard with effects rather than as an ad.
 *
 * All boxes are rendered up front and driven to/from opacity 0 by the master
 * timeline, so captions stay frame-locked to the card and the canvas.
 */
export default function CaptionLayer() {
  return (
    <div
      data-caption-layer
      className="pointer-events-none fixed inset-0 z-[5]"
      aria-hidden="true"
    >
      {BEATS.map((beat) => {
        const side =
          beat.align === 'left'
            ? 'left-5 sm:left-10 items-start text-left'
            : 'right-5 sm:right-10 items-end text-right';

        // Split the emphasis phrase out of caption B so it can carry the
        // serif italic -- one word per beat, the only soft shape in the piece.
        const idx = beat.caption.b.toLowerCase().indexOf(beat.caption.emphasis.toLowerCase());
        const before = idx >= 0 ? beat.caption.b.slice(0, idx) : beat.caption.b;
        const emph = idx >= 0 ? beat.caption.b.slice(idx, idx + beat.caption.emphasis.length) : '';
        const after = idx >= 0 ? beat.caption.b.slice(idx + beat.caption.emphasis.length) : '';

        return (
          <div
            key={beat.id}
            data-caption={beat.id}
            className={`absolute top-[22vh] flex max-w-[min(30rem,78vw)] flex-col gap-3 ${side}`}
            style={{ opacity: 0 }}
          >
            <span
              data-caption-eyebrow
              className="border-[1.5px] border-[var(--ad-rule)] bg-[var(--ad-paper)] px-2.5 py-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[var(--ad-ink)]"
            >
              {String(beat.index + 1).padStart(2, '0')} / {beat.title}
            </span>

            <p
              data-caption-a
              className="border-[1.5px] border-[var(--ad-rule)] bg-[var(--ad-paper)] px-4 py-3 font-[family-name:var(--font-display)] text-[clamp(22px,3.1vw,42px)] uppercase leading-[0.94] tracking-[-0.01em] text-[var(--ad-ink)]"
            >
              {beat.caption.a}
            </p>

            <p
              data-caption-b
              className="border-[1.5px] border-[var(--ad-rule)] bg-[var(--ad-paper)] px-4 py-2.5 font-[family-name:var(--font-sans)] text-[clamp(13px,1.3vw,17px)] leading-snug text-[var(--ad-ink)]"
            >
              {before}
              {emph && (
                <em className="font-[family-name:var(--font-ledger-display)] not-italic italic">
                  {emph}
                </em>
              )}
              {after}
            </p>
          </div>
        );
      })}
    </div>
  );
}
