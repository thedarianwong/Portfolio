'use client';

export type HeroMode = 'story' | 'catalog';

export const HERO_MODE_KEY = 'dw-hero-mode';

interface Props {
  mode: HeroMode;
  /** Measured frames per second, or null while unknown. */
  fps: number | null;
  /** Current shot title, e.g. "THE PIPELINE". */
  shotTitle: string;
  particles: number;
  onModeChange: (mode: HeroMode) => void;
}

export default function HeroTopbar({
  mode,
  fps,
  shotTitle,
  particles,
  onModeChange,
}: Props) {
  return (
    <div className="fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-black/90 to-transparent px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+12px)]">
      <div className="flex min-w-0 items-baseline gap-3.5">
        <b className="font-[family-name:var(--font-display)] text-[22px] leading-none tracking-[0.04em] text-white">
          DW
        </b>
        {mode === 'story' && fps !== null && (
          <span className="truncate font-[family-name:var(--font-mono)] text-[11px] tabular-nums text-white/50">
            {fps} fps
            <span className="hidden sm:inline">
              {' · '}
              {particles.toLocaleString()} points · {shotTitle}
            </span>
          </span>
        )}
      </div>

      <div
        role="group"
        aria-label="Viewing mode"
        className="inline-flex rounded-full border border-white/15 bg-black/70 p-[3px]"
      >
        {(['story', 'catalog'] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => onModeChange(m)}
            className={`rounded-full px-3.5 py-2 text-[13px] font-medium capitalize transition-colors ${
              mode === m
                ? 'bg-[var(--ll-amber)] text-black'
                : 'text-white/55 hover:text-white/80'
            }`}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
