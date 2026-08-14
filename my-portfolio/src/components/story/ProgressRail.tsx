'use client';

import { useEffect, useState } from 'react';
import type { Chapter as ChapterData } from '@/data/story';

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
          const visible = entries.filter((e) => e.isIntersecting);
          if (visible.length > 0) {
            const topMost = visible.reduce((a, b) => (a.intersectionRatio > b.intersectionRatio ? a : b));
            const id = topMost.target.getAttribute('data-chapter-id');
            if (id) setActiveId(id);
          }
        },
        { threshold: [0.3, 0.6] }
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
    document.querySelector(`[data-chapter-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <nav className="fixed right-4 top-1/2 z-50 flex -translate-y-1/2 flex-col gap-3">
      {chapters.map((chapter) => (
        <button
          key={chapter.id}
          aria-label={chapter.title}
          onClick={() => jumpTo(chapter.id)}
          className={`h-2.5 w-2.5 rounded-full transition-colors ${
            activeId === chapter.id ? 'bg-white' : 'bg-white/25 hover:bg-white/50'
          }`}
        />
      ))}
    </nav>
  );
}
