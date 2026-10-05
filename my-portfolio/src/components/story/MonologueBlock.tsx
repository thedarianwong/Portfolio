import type { Monologue } from '@/data/story';
import { resolveSourceRef } from '@/lib/storySource';
import DataCard from './DataCard';
import MentionGrid from './MentionCard';
import SocialLinks from '@/components/ui/SocialLinks';
import profileData from '@/data/profile.json';

// The narration/monologue beat -- floating text between panels, never
// baked into generated art. Renders statically (no scroll-reveal motion
// -- that's reserved for panel art, see gsapScroll.ts). Carries the
// resume tie-in (DataCard), the notable-mentions grid, the CTA link pill,
// and the finale's resume/contact block.
export default function MonologueBlock({ beat }: { beat: Monologue }) {
  const record = beat.sourceRef ? resolveSourceRef(beat.sourceRef) : null;

  return (
    <div className="flex w-full flex-col items-center gap-4 py-2 text-center text-white">
      {beat.category && (
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--acc-vio)]">
          {beat.category}
        </p>
      )}
      {beat.line && (
        <p className="mx-auto max-w-md text-base leading-relaxed text-white/90 sm:max-w-lg sm:text-lg">
          {beat.line}
        </p>
      )}
      {record && <DataCard record={record} />}
      {beat.mentions && <MentionGrid refs={beat.mentions} />}
      {beat.link && (
        <a
          href={beat.link.href}
          className="mt-2 inline-block rounded-full border border-white/30 px-5 py-2 text-sm text-white/80 hover:bg-white/10"
        >
          {beat.link.label}
        </a>
      )}
      {beat.cta && (
        <div>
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
  );
}
