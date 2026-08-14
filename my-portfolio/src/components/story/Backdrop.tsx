'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ensureScrollTrigger } from '@/lib/gsapScroll';
import { chapters } from '@/data/story';

// A single fixed layer behind the whole page whose color eases smoothly
// between each chapter's mood as you scroll past its boundary, instead of
// every chapter section carrying its own opaque background and hard-cutting
// at the edge. Re-attaches its triggers on every DOM mutation because
// LazyChapter swaps its placeholder <div> for a real <section> at runtime —
// a one-time query would keep a trigger bound to a detached node forever
// (same reasoning as ProgressRail's re-attach logic).
export default function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    ensureScrollTrigger();
    const el = ref.current;
    gsap.set(el, { backgroundColor: chapters[0]?.bg ?? '#000' });

    let triggers: ScrollTrigger[] = [];

    const attach = () => {
      triggers.forEach((t) => t.kill());
      triggers = [];
      chapters.forEach((chapter) => {
        const target = document.querySelector<HTMLElement>(`[data-chapter-id="${chapter.id}"]`);
        if (!target) return;
        triggers.push(
          ScrollTrigger.create({
            trigger: target,
            start: 'top center',
            end: 'bottom center',
            onEnter: () =>
              gsap.to(el, { backgroundColor: chapter.bg, duration: 0.8, ease: 'power1.inOut', overwrite: 'auto' }),
            onEnterBack: () =>
              gsap.to(el, { backgroundColor: chapter.bg, duration: 0.8, ease: 'power1.inOut', overwrite: 'auto' }),
          })
        );
      });
    };

    attach();
    const mutationObserver = new MutationObserver(attach);
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      triggers.forEach((t) => t.kill());
      mutationObserver.disconnect();
    };
  }, []);

  return <div ref={ref} className="fixed inset-0 -z-10" aria-hidden="true" />;
}
