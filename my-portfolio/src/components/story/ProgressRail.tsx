'use client';

import { useEffect, useState } from 'react';
import type { IconType } from 'react-icons';
import { HiSparkles, HiUser, HiUserGroup, HiCode, HiCollection, HiBriefcase, HiFlag } from 'react-icons/hi';
import type { Chapter as ChapterData } from '@/data/story';

// Reuses the exact icon set from the old finance-terminal PageNavigator
// (HiUser/HiCode/HiCollection/HiBriefcase for About/Skills/Projects/
// Experience) mapped onto the chapters that now carry that same content,
// plus two new ones for beats that didn't exist before (Prologue, Guild).
const CHAPTER_ICONS: Record<string, IconType> = {
  prologue: HiSparkles,
  origins: HiUser,
  guild: HiUserGroup,
  training: HiCode,
  'side-quests': HiCollection,
  'boss-battles': HiBriefcase,
  'present-day': HiFlag,
};

// Prologue and Present Day are the first/last thing the reader hits by
// just scrolling -- a rail button for them is redundant. They're still
// tracked by the IntersectionObserver below (chapters, not the filtered
// rail, drives activeId), so scroll position stays accurate; there's
// just no pill for those two states.
const EXCLUDED_FROM_RAIL = new Set(['prologue', 'present-day']);

export default function ProgressRail({ chapters }: { chapters: ChapterData[] }) {
  const [activeId, setActiveId] = useState(chapters[0]?.id ?? '');

  useEffect(() => {
    let observer: IntersectionObserver | null = null;

    // Re-collects [data-chapter-id] elements and re-subscribes whenever the
    // DOM changes. This matters because LazyChapter swaps its placeholder
    // <div> for the real <Chapter> <section> at runtime — a one-time query
    // here would keep watching the detached placeholder forever.
    const attach = () => {
      observer?.disconnect();
      const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-chapter-id]'));
      observer = new IntersectionObserver(
        (entries) => {
          // Chapters run many viewports tall, so intersectionRatio (visible
          // area / total element area) never gets close to a normal
          // threshold while scrolling through one -- it'd only fire right
          // at a chapter boundary. Instead, watch a thin horizontal band
          // near the vertical center of the viewport (via rootMargin) and
          // treat whichever chapter currently spans that band as active.
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.getAttribute('data-chapter-id');
            if (id) setActiveId(id);
          });
        },
        { rootMargin: '-45% 0px -50% 0px', threshold: 0 }
      );
      sections.forEach((el) => observer!.observe(el));
    };

    attach();
    const mutationObserver = new MutationObserver(attach);
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer?.disconnect();
      mutationObserver.disconnect();
    };
  }, [chapters]);

  const jumpTo = (id: string) => {
    const targetIndex = chapters.findIndex((c) => c.id === id);
    if (targetIndex === -1) return;

    // Every LazyChapter above and including the target must be mounted
    // with its real (non-placeholder) height *before* we compute the
    // scroll target -- otherwise scrollIntoView aims at a position based
    // on placeholder heights, and the destination shifts underneath the
    // in-flight smooth scroll the moment those chapters lazy-mount for
    // real, landing short or past the intended chapter.
    const idsToMount = chapters.slice(0, targetIndex + 1).map((c) => c.id);
    window.dispatchEvent(new CustomEvent('story:force-mount', { detail: { ids: idsToMount } }));

    // Give instant feedback on click rather than waiting for the smooth
    // scroll to finish and the IntersectionObserver to catch up -- the
    // observer's own callback still corrects this if it settles on a
    // different chapter (e.g. the target is short and scrolls past).
    setActiveId(id);

    // Two animation frames is the standard "wait for the DOM to reflect a
    // just-dispatched state update" pattern -- gives React time to render
    // the newly-mounted chapters and the browser time to lay them out
    // before we read their real position.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.querySelector(`[data-chapter-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth' });
      });
    });
  };

  return (
    <nav className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
      <div className="flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/60 p-1.5 backdrop-blur-md">
        {chapters.filter((chapter) => !EXCLUDED_FROM_RAIL.has(chapter.id)).map((chapter) => {
          const active = activeId === chapter.id;
          const Icon = CHAPTER_ICONS[chapter.id];
          return (
            <button
              key={chapter.id}
              onClick={() => jumpTo(chapter.id)}
              aria-label={chapter.navLabel}
              title={chapter.navLabel}
              className={`group relative flex shrink-0 items-center justify-center rounded-full p-2.5 transition-colors ${
                active
                  ? 'bg-[var(--acc-vio)] text-white'
                  : 'text-white/50 hover:bg-white/10 hover:text-white/80'
              }`}
            >
              {Icon && <Icon size={16} />}
              <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#1c1e22] px-2 py-1 text-[10px] tracking-wide text-white/70 opacity-0 transition-opacity group-hover:opacity-100">
                {chapter.navLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
