import { resolveSourceRef } from '@/lib/storySource';
import { Badge } from './DataCard';

// Compact "also shipped this" card for a project sourceRef -- deliberately
// smaller/quieter than DataCard, since these support a chapter's main
// project rather than standing as their own reveal beat.
function MentionCard({ sourceRef }: { sourceRef: string }) {
  const record = resolveSourceRef(sourceRef);
  if (!record || record.kind !== 'project') return null;

  return (
    <div className="w-full max-w-[220px] rounded-sm border border-[var(--acc-vio)]/20 bg-white/[0.02] p-4 text-left">
      <Badge>{record.entry.category}</Badge>
      <h4 className="mt-2 text-sm font-semibold text-white">{record.entry.title}</h4>
      <p className="mt-1 text-xs leading-relaxed text-white/60">{record.entry.description}</p>
    </div>
  );
}

export default function MentionGrid({ refs }: { refs: string[] }) {
  return (
    <div className="flex w-full max-w-2xl flex-wrap justify-center gap-3">
      {refs.map((ref) => (
        <MentionCard key={ref} sourceRef={ref} />
      ))}
    </div>
  );
}
