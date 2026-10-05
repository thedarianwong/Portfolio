'use client';

import { allSkills, projectCategories, workHistory } from '@/lib/hero/content';

/**
 * The strip that never stops. Beyond being on-theme, it is the page's
 * guarantee against dead air: whatever else is on screen, something is always
 * in motion, which is the difference between a scroll piece and a slideshow.
 *
 * Track is rendered twice and translated by exactly -50%, so the loop is
 * seamless with no JS.
 */
export default function TickerTape() {
  const skills = allSkills();
  const work = workHistory();

  const items: Array<{ k: string; v: string; dir: 'up' | 'flat' }> = [
    ...work.map((w) => ({
      k: w.short.toUpperCase(),
      v: w.ongoing ? 'LIVE' : w.endDate.toUpperCase(),
      dir: (w.ongoing ? 'up' : 'flat') as 'up' | 'flat',
    })),
    ...projectCategories().map((c) => ({
      k: c.name.toUpperCase(),
      v: String(c.count),
      dir: 'up' as const,
    })),
    ...skills
      .filter((s) => s.proficiency === 'advanced')
      .map((s) => ({ k: s.name.toUpperCase(), v: `${s.years}Y`, dir: 'up' as const })),
  ];

  const track = (
    <div className="flex shrink-0 items-center">
      {items.map((it, i) => (
        <span
          key={`${it.k}-${i}`}
          className="flex items-center gap-2 whitespace-nowrap px-4 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em]"
        >
          <span className="text-[var(--t-fg-dim)]">{it.k}</span>
          <span
            className="tabular-nums"
            style={{ color: it.dir === 'up' ? 'var(--t-bull)' : 'var(--t-fg-faint)' }}
          >
            {it.v}
          </span>
          <span className="text-[var(--t-grid-strong)]">|</span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className="relative flex h-8 w-full items-center overflow-hidden border-y border-[var(--t-grid-strong)] bg-[var(--t-panel)]"
      aria-hidden="true"
    >
      <div className="t-ticker-track flex w-max">
        {track}
        {track}
      </div>
    </div>
  );
}
