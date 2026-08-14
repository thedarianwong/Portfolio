'use client';

import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getSkillCategory } from '@/lib/storySource';
import { ensureScrollTrigger, useReducedMotionScroll } from '@/lib/gsapScroll';
import { Badge } from './DataCard';

const PROFICIENCY_WIDTH: Record<string, string> = {
  beginner: '33%',
  intermediate: '66%',
  advanced: '100%',
};

export default function StatPanel({
  categoryName,
  caption,
}: {
  categoryName: string;
  caption: string;
}) {
  const category = getSkillCategory(categoryName);
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotionScroll();

  useGSAP(
    () => {
      if (reducedMotion || !rootRef.current) return;
      ensureScrollTrigger();
      const trigger = ScrollTrigger.create({
        trigger: rootRef.current,
        start: 'top 80%',
        onEnter: () =>
          gsap.fromTo(
            rootRef.current,
            { opacity: 0, y: 40 },
            { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }
          ),
      });
      return () => trigger.kill();
    },
    { scope: rootRef, dependencies: [reducedMotion, categoryName] }
  );

  return (
    <div
      ref={rootRef}
      className="relative flex min-h-screen w-full flex-col items-center justify-center gap-6 px-6 py-20"
    >
      <div className="w-full max-w-md rounded-sm border border-[var(--acc-vio)]/30 bg-white/[0.03] p-6 text-left shadow-[0_0_30px_rgba(196,77,255,0.08)] sm:max-w-lg">
        <Badge>Training Arc</Badge>
        <h3 className="mt-2 text-xl font-semibold text-white">{categoryName}</h3>
        <p className="mt-1 text-sm text-white/60">{caption}</p>
        <div className="mt-5 flex flex-col gap-3">
          {(category?.items ?? []).map((item) => (
            <div key={item.name}>
              <div className="flex justify-between text-sm text-white/90">
                <span>{item.name}</span>
                <span className="text-white/40">
                  {item.years} yr{item.years === 1 ? '' : 's'}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-white/10">
                <div
                  className="h-1.5 rounded-full bg-[var(--acc-vio)]"
                  style={{ width: PROFICIENCY_WIDTH[item.proficiency] ?? '33%' }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
