'use client';

import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Panel as PanelData } from '@/data/story';
import { resolveSourceRef } from '@/lib/storySource';
import { ensureScrollTrigger, useReducedMotionScroll } from '@/lib/gsapScroll';
import PanelArt from './PanelArt';
import StatPanel from './StatPanel';
import DataCard from './DataCard';
import SocialLinks from '@/components/ui/SocialLinks';
import profileData from '@/data/profile.json';

// Frame shape+size per shot type, so a wide establishing shot and a tight
// close-up don't render in the same box -- aspect-ratio is fixed by CSS
// here (not derived from the viewport), so the crop stays deterministic
// across screen sizes.
const FRAME_STYLES: Record<string, string> = {
  wide: 'aspect-[16/9] max-w-xl sm:max-w-2xl',
  tall: 'aspect-[3/4] max-w-sm sm:max-w-md',
  square: 'aspect-square max-w-xs sm:max-w-sm',
  medium: 'aspect-[4/5] max-w-sm sm:max-w-md',
};

export default function Panel({ panel, priority = false }: { panel: PanelData; priority?: boolean }) {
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
    { scope: rootRef, dependencies: [reducedMotion, panel.id] }
  );

  if (panel.layout === 'stat-sheet' && panel.skillCategory) {
    return <StatPanel categoryName={panel.skillCategory} caption={panel.caption} />;
  }

  const record = panel.sourceRef ? resolveSourceRef(panel.sourceRef) : null;

  return (
    <div
      ref={rootRef}
      className="relative flex min-h-screen w-full flex-col items-center justify-center gap-6 px-6 py-20"
    >
      <div
        className={`relative mx-auto w-full overflow-hidden rounded-sm border border-[var(--acc-vio)]/25 shadow-[0_0_40px_rgba(196,77,255,0.1)] ${FRAME_STYLES[panel.frame ?? 'medium']}`}
      >
        <PanelArt
          type={panel.type}
          art={panel.art}
          poster={panel.poster}
          alt={panel.caption}
          priority={priority}
        />
      </div>
      <div className="w-full max-w-md text-center text-white sm:max-w-lg">
        <p className="text-base leading-relaxed text-white/90 sm:text-lg">{panel.caption}</p>
        {panel.cta && (
          <div className="mt-6">
            <p className="text-sm text-white/70">
              {profileData.openToWork ? 'Open to work' : ''} · {profileData.email}
            </p>
            <a
              href={profileData.resumeUrl}
              className="mt-2 inline-block rounded-full border border-white/30 px-4 py-2 text-sm hover:bg-white/10"
            >
              Download resume
            </a>
            <SocialLinks />
          </div>
        )}
      </div>
      {record && (
        <div className="flex w-full justify-center">
          <DataCard record={record} />
        </div>
      )}
    </div>
  );
}
