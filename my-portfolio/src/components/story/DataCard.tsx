import type { SourceRecord } from '@/lib/storySource';
import { COMPANY_LOGOS } from '@/lib/companyLogos';

export function Badge({ children }: { children: string }) {
  return (
    <span className="inline-block rounded-full border border-[var(--acc-vio)]/50 bg-[var(--acc-vio)]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--acc-vio)]">
      {children}
    </span>
  );
}

export default function DataCard({ record }: { record: SourceRecord }) {
  return (
    <div className="w-full max-w-md rounded-sm border border-[var(--acc-vio)]/30 bg-white/[0.03] p-5 text-left shadow-[0_0_30px_rgba(196,77,255,0.08)] sm:max-w-lg">
      {record.kind === 'experience' && (
        <>
          <div className="flex items-center justify-between">
            <Badge>{record.entry.type}</Badge>
            {COMPANY_LOGOS[record.entry.id] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={COMPANY_LOGOS[record.entry.id]}
                alt={`${record.entry.company} logo`}
                className="h-9 w-9 rounded-md object-cover"
              />
            )}
          </div>
          <h3 className="mt-2 text-lg font-semibold text-white">{record.entry.role}</h3>
          <p className="text-sm text-white/60">
            {record.entry.company} · {record.entry.location}
          </p>
          <p className="mt-1 text-xs text-white/40">
            {record.entry.startDate} – {record.entry.endDate}
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-white/75">
            {record.entry.description.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      {record.kind === 'project' && (
        <>
          <Badge>{record.entry.category}</Badge>
          <h3 className="mt-2 text-lg font-semibold text-white">{record.entry.title}</h3>
          <p className="mt-2 text-sm text-white/75">{record.entry.longDescription}</p>
          <p className="mt-3 text-xs text-white/40">{record.entry.tags.join(' · ')}</p>
        </>
      )}
      {record.kind === 'education' && (
        <>
          <Badge>Education</Badge>
          <h3 className="mt-2 text-lg font-semibold text-white">
            {record.entry.degree}, {record.entry.field}
          </h3>
          <p className="text-sm text-white/60">
            {record.entry.institution} · {record.entry.location}
          </p>
          <p className="mt-1 text-xs text-white/40">
            {record.entry.startDate} – {record.entry.endDate}
          </p>
        </>
      )}
    </div>
  );
}
