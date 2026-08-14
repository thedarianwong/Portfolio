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
    <div className="relative flex min-h-screen w-full items-end">
      <PanelArt
        type={panel.type}
        art={panel.art}
        poster={panel.poster}
        alt={panel.caption}
        priority={priority}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <div className="relative z-10 w-full p-6 text-white">
        <p className="max-w-xl text-base leading-relaxed sm:text-lg">{panel.caption}</p>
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
