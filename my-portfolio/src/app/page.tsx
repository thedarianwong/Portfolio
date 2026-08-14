'use client';

import { chapters } from '@/data/story';
import { StoryUIProvider } from '@/lib/storyUI';
import Backdrop from '@/components/story/Backdrop';
import Chapter from '@/components/story/Chapter';
import LazyChapter from '@/components/story/LazyChapter';
import ProgressRail from '@/components/story/ProgressRail';
import DetailDrawer from '@/components/story/DetailDrawer';

export default function Home() {
  const [first, ...rest] = chapters;

  return (
    <StoryUIProvider>
      <Backdrop />
      <main className="relative">
        <Chapter chapter={first} priority />
        {rest.map((chapter) => (
          <LazyChapter key={chapter.id} chapter={chapter} />
        ))}
        <ProgressRail chapters={chapters} />
        <DetailDrawer />
      </main>
    </StoryUIProvider>
  );
}
