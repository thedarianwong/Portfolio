'use client';

import type { AdTheme } from '@/lib/hero/theme';

interface Props {
  theme: AdTheme;
  onThemeChange: (theme: AdTheme) => void;
}

/**
 * Wordmark left, one control right, nothing else.
 *
 * The FPS and particle readouts that used to live here were instrumentation
 * dressed as design -- the first thing an elegant page should drop.
 */
export default function HeroTopbar({ theme, onThemeChange }: Props) {
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-[calc(env(safe-area-inset-top,0px)+16px)] sm:px-8">
      <span className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--t-fg)]">
        Darian Wong
      </span>

      <button
        type="button"
        onClick={() => onThemeChange(next)}
        aria-label={`Switch to ${next} mode`}
        className="rounded-full px-3 py-1.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg-dim)] transition-colors hover:text-[var(--t-fg)]"
      >
        {theme === 'dark' ? 'Light' : 'Dark'}
      </button>
    </header>
  );
}
