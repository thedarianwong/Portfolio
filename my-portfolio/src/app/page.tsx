'use client';

import { chapters } from '@/data/story';
import Backdrop from '@/components/story/Backdrop';
import Cover from '@/components/story/Cover';
import Chapter from '@/components/story/Chapter';
import LazyChapter from '@/components/story/LazyChapter';
import ProgressRail from '@/components/story/ProgressRail';

export default function Home() {
  const [first, ...rest] = chapters;

  return (
    <>
      <Backdrop />
      <main className="relative">
        <Cover />
        <Chapter chapter={first} priority />
        {rest.map((chapter) => (
          <LazyChapter key={chapter.id} chapter={chapter} />
        ))}
        <ProgressRail chapters={chapters} />
      </main>
    </>
  );
}
