'use client';

import type { Panel as PanelData } from '@/data/story';
import { useStoryUI } from '@/lib/storyUI';
import PanelArt from './PanelArt';
import StatPanel from './StatPanel';
import SocialLinks from '@/components/ui/SocialLinks';
import profileData from '@/data/profile.json';

export default function Panel({ panel, priority = false }: { panel: PanelData; priority?: boolean }) {
  const { openDrawer } = useStoryUI();

  if (panel.layout === 'stat-sheet' && panel.skillCategory) {
    return <StatPanel categoryName={panel.skillCategory} caption={panel.caption} />;
  }

  const clickable = Boolean(panel.sourceRef);

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center gap-6 px-6 py-20">
      <div className="relative aspect-[3/4] w-full max-w-md overflow-hidden rounded-sm border-2 border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.55)] sm:max-w-lg">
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
        {clickable && (
          <button
            className="mt-3 text-sm text-white/60 underline hover:text-white"
            onClick={() => openDrawer(panel.sourceRef as string)}
          >
            See the details
          </button>
        )}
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
    </div>
  );
}
