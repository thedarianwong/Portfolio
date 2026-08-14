'use client';

import type { Chapter as ChapterData } from '@/data/story';
import Panel from './Panel';

export default function Chapter({
  chapter,
  priority = false,
}: {
  chapter: ChapterData;
  priority?: boolean;
}) {
  return (
    <section className="relative" data-chapter-id={chapter.id}>
      <div className="pointer-events-none absolute left-6 top-6 z-20 sm:left-10 sm:top-10">
        <h2 className="text-xs uppercase tracking-[0.2em] text-white/50">{chapter.title}</h2>
        {chapter.subtitle && (
          <p className="mt-1 max-w-[220px] text-sm text-white/30">{chapter.subtitle}</p>
        )}
      </div>
      {chapter.panels.map((panel, i) => (
        <Panel key={panel.id} panel={panel} priority={priority && i === 0} />
      ))}
    </section>
  );
}
