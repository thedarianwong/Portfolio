'use client';

import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Chapter as ChapterData } from '@/data/story';
import { ensureScrollTrigger, useIsDesktopViewport, useReducedMotionScroll } from '@/lib/gsapScroll';
import Panel from './Panel';

export default function Chapter({
  chapter,
  priority = false,
}: {
  chapter: ChapterData;
  priority?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const reducedMotion = useReducedMotionScroll();
  const isDesktop = useIsDesktopViewport();
  const usePinning = !reducedMotion && isDesktop && chapter.panels.length > 1;

  useGSAP(
    () => {
      if (!usePinning || !containerRef.current) return;
      ensureScrollTrigger();

      const panels = panelRefs.current.filter((el): el is HTMLDivElement => el !== null);
      if (panels.length < 2) return;

      const trigger = ScrollTrigger.create({
        trigger: containerRef.current,
        start: 'top top',
        end: () => `+=${panels.length * window.innerHeight}`,
        pin: true,
        scrub: true,
        onUpdate: (self) => {
          const idx = Math.min(panels.length - 1, Math.floor(self.progress * panels.length));
          panels.forEach((panelEl, i) => {
            gsap.to(panelEl, { opacity: i === idx ? 1 : 0, duration: 0.3, overwrite: true });
          });
        },
      });

      return () => trigger.kill();
    },
    { scope: containerRef, dependencies: [usePinning, chapter.id] }
  );

  return (
    <section ref={containerRef} className="relative" data-chapter-id={chapter.id}>
      <h2 className="sr-only">{chapter.title}</h2>
      {chapter.panels.map((panel, i) => (
        <div
          key={panel.id}
          ref={(el) => {
            panelRefs.current[i] = el;
          }}
          className={
            usePinning
              ? `min-h-screen ${i === 0 ? 'relative opacity-100' : 'absolute inset-0 opacity-0'}`
              : 'relative min-h-screen'
          }
        >
          <Panel panel={panel} priority={priority && i === 0} />
        </div>
      ))}
    </section>
  );
}
