'use client';

import type { AdTheme } from '@/lib/hero/theme';

interface Props {
  theme: AdTheme;
  /** Measured frames per second, or null while unknown. */
  fps: number | null;
  /** Current beat title, e.g. "SPECS". */
  beatTitle: string;
  particles: number;
  onThemeChange: (theme: AdTheme) => void;
}

/**
 * Deliberately minimal, following the reference: wordmark left, one control
 * right, nothing else competing with the field. Chrome is ink-on-transparent
 * so it reads against whatever field colour is underneath.
 */
export default function HeroTopbar({
  theme,
  fps,
  beatTitle,
  particles,
  onThemeChange,
}: Props) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex items-start justify-between gap-3 px-5 pb-3 pt-[calc(env(safe-area-inset-top,0px)+16px)] sm:px-7">
      <div className="flex min-w-0 flex-col gap-1">
        <b className="font-[family-name:var(--font-display)] text-[20px] leading-none tracking-[0.02em] text-[var(--ad-ink)] sm:text-[22px]">
          DW
        </b>
        {fps !== null && (
          <span className="hidden truncate font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] tabular-nums text-[var(--ad-ink-soft)] sm:block">
            {fps} fps · {particles.toLocaleString()} pts · {beatTitle}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        className="pointer-events-auto flex items-center gap-2 border-[1.5px] border-[var(--ad-rule)] bg-[var(--ad-paper)] px-3 py-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.14em] text-[var(--ad-ink)] transition-opacity hover:opacity-70"
      >
        <span
          aria-hidden="true"
          className="inline-block h-2.5 w-2.5 border-[1.5px] border-[var(--ad-rule)]"
          style={{ background: theme === 'dark' ? 'transparent' : 'var(--ad-ink)' }}
        />
        {theme === 'dark' ? 'Dark' : 'Light'}
      </button>
    </header>
  );
}
