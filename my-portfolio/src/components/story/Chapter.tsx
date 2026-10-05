'use client';

import type { Chapter as ChapterData } from '@/data/story';
import Panel from './Panel';
import PanelRow from './PanelRow';
import MonologueBlock from './MonologueBlock';
import StatPanel from './StatPanel';
import StatPanelRow from './StatPanelRow';

export default function Chapter({
  chapter,
  priority = false,
}: {
  chapter: ChapterData;
  priority?: boolean;
}) {
  return (
    <section className="relative py-20 sm:py-28" data-chapter-id={chapter.id}>
      <div className="mx-auto mb-14 flex w-full max-w-2xl flex-col items-center px-4 text-center sm:mb-20 sm:px-0">
        <h2 className="text-sm uppercase tracking-[0.4em] text-white/60">{chapter.title}</h2>
        {chapter.subtitle && (
          <p className="mt-1 max-w-[260px] text-sm text-white/30">{chapter.subtitle}</p>
        )}
      </div>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 sm:px-0">
        {chapter.beats.map((beat, i) => {
          switch (beat.kind) {
            case 'panel':
              return <Panel key={beat.panel.id} panel={beat.panel} priority={priority && i === 0} />;
            case 'row':
              return <PanelRow key={`row-${i}`} row={beat} />;
            case 'text':
              return <MonologueBlock key={`text-${i}`} beat={beat} />;
            case 'stat':
              return (
                <StatPanel key={beat.skillCategory} categoryName={beat.skillCategory} caption={beat.caption} />
              );
            case 'statRow':
              return <StatPanelRow key={`statRow-${i}`} row={beat} />;
          }
        })}
      </div>
    </section>
  );
}
