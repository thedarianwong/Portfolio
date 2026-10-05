'use client';

import { useEffect, useRef, useState } from 'react';
import type { Chapter as ChapterData } from '@/data/story';
import Chapter from './Chapter';

// Keeps chapters far below the fold out of the DOM until the visitor is
// about to scroll into them, so the whole page doesn't hydrate and mount
// every chapter's GSAP timelines at once. A generous rootMargin means the
// swap happens before the chapter is actually visible.
export default function LazyChapter({ chapter }: { chapter: ChapterData }) {
  const placeholderRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted || !placeholderRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: '100% 0px' }
    );
    observer.observe(placeholderRef.current);
    return () => observer.disconnect();
  }, [mounted]);

  useEffect(() => {
    if (mounted) return;
    // ProgressRail dispatches this before jumping to a chapter, so
    // everything above and including the destination mounts with its
    // real height before the scroll target is computed -- see the
    // comment in ProgressRail.tsx's jumpTo for why that ordering matters.
    const handleForceMount = (e: Event) => {
      const ids = (e as CustomEvent<{ ids: string[] }>).detail?.ids;
      if (ids?.includes(chapter.id)) setMounted(true);
    };
    window.addEventListener('story:force-mount', handleForceMount);
    return () => window.removeEventListener('story:force-mount', handleForceMount);
  }, [mounted, chapter.id]);

  if (mounted) return <Chapter chapter={chapter} />;

  // No background here — Backdrop.tsx owns the page's color and needs to
  // show through; an opaque placeholder would hide its cross-chapter blend.
  return <div ref={placeholderRef} data-chapter-id={chapter.id} className="min-h-screen" />;
}
