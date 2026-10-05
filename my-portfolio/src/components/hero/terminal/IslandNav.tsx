'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { IconType } from 'react-icons';
import {
  LuBriefcase,
  LuHouse,
  LuLayers,
  LuLayoutGrid,
  LuMail,
  LuUser,
  LuUsers,
} from 'react-icons/lu';
import { ACT_COUNT } from '@/lib/hero/acts';

/**
 * One Lucide set, one stroke weight. Labels still exist -- they name the
 * button for screen readers and appear above the island for the active tab --
 * but the island itself is marks, so seven destinations fit a phone without
 * scrolling.
 */
const TABS: ReadonlyArray<{ label: string; Icon: IconType }> = [
  { label: 'Intro', Icon: LuHouse },
  { label: 'Profile', Icon: LuUser },
  { label: 'Leadership', Icon: LuUsers },
  { label: 'Skills', Icon: LuLayers },
  { label: 'Projects', Icon: LuLayoutGrid },
  { label: 'Experience', Icon: LuBriefcase },
  { label: 'Contact', Icon: LuMail },
];

interface Props {
  /** Rounded act index, 0..ACT_COUNT-1. */
  active: number;
}

/**
 * A floating island of icon tabs.
 *
 * The selection is one pill that SLIDES between tabs rather than each tab
 * lighting its own background: it says the tabs are positions on a single
 * track, and gives the eye something continuous to follow when scrolling
 * moves the selection on its own.
 *
 * Every button is the same width, which is what lets the pill be positioned
 * from `offsetLeft` alone and stay exact after a font swap or a resize.
 */
export default function IslandNav({ active }: Props) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pillRef = useRef<HTMLSpanElement>(null);

  const goTo = useCallback((i: number) => {
    const clamped = Math.max(0, Math.min(ACT_COUNT - 1, i));
    const max = document.body.scrollHeight - window.innerHeight;
    window.scrollTo({ top: (clamped / (ACT_COUNT - 1)) * max, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const move = () => {
      const btn = btnRefs.current[active];
      const pill = pillRef.current;
      if (!btn || !pill) return;
      pill.style.transform = `translate3d(${btn.offsetLeft}px, 0, 0)`;
      pill.style.width = `${btn.offsetWidth}px`;
    };
    move();
    window.addEventListener('resize', move);
    return () => window.removeEventListener('resize', move);
  }, [active]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') goTo(active + 1);
    else if (e.key === 'ArrowLeft') goTo(active - 1);
    else if (e.key === 'Home') goTo(0);
    else if (e.key === 'End') goTo(ACT_COUNT - 1);
    else return;
    e.preventDefault();
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] sm:pb-6">
      {/* Names the current destination, since the island itself is marks. */}
      <span
        key={active}
        className="island-label text-[11px] font-medium tracking-[0.01em] text-[var(--t-fg-dim)]"
      >
        {TABS[active]?.label}
      </span>

      <nav
        aria-label="Sections"
        onKeyDown={onKey}
        className="pointer-events-auto relative flex items-center gap-0.5 rounded-full border border-[var(--t-island-edge)] bg-[var(--t-island)] p-1 shadow-[0_10px_34px_-10px_rgba(0,0,0,0.3)] backdrop-blur-2xl"
      >
        <span
          ref={pillRef}
          aria-hidden="true"
          className="absolute left-0 top-1 h-[calc(100%-0.5rem)] rounded-full bg-[var(--t-fg)] transition-[transform,width] duration-[460ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
        />
        {TABS.map(({ label, Icon }, i) => {
          const on = i === active;
          return (
            <button
              key={label}
              type="button"
              ref={(el) => {
                btnRefs.current[i] = el;
              }}
              onClick={() => goTo(i)}
              aria-label={label}
              aria-current={on ? 'true' : undefined}
              className="relative z-10 grid h-9 w-11 place-items-center rounded-full transition-colors duration-200 sm:h-10 sm:w-12"
              style={{ color: on ? 'var(--t-bg)' : 'var(--t-fg-dim)' }}
            >
              <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
            </button>
          );
        })}
      </nav>
    </div>
  );
}
