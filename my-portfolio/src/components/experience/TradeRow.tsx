'use client';

import { useState } from 'react';
import Delta from '@/components/icons/Delta';
import { durationMonths, formatDuration, type ExperienceEntry } from '@/lib/experienceData';

type TradeRowProps = {
  entry: ExperienceEntry;
};

const TYPE_COLOR: Record<string, string> = {
  INTERNSHIP: 'var(--ll-data)',
  LEADERSHIP: 'var(--ll-bull)',
  MENTORSHIP: 'var(--ll-amber)',
};

export default function TradeRow({ entry }: TradeRowProps) {
  const [open, setOpen] = useState(false);
  const color = TYPE_COLOR[entry.type] ?? 'var(--ll-fg-3)';
  const months = durationMonths(entry);

  return (
    <div style={{ borderBottom: '1px solid var(--ll-line-dim)' }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full text-left px-3 py-3 transition-colors duration-150 hover:bg-[var(--ll-bg-1)]"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
            <span className="font-mono text-[9px] tracking-widest uppercase shrink-0" style={{ color }}>
              {entry.type}
            </span>
            <span className="font-mono text-[10px] shrink-0 hidden sm:inline" style={{ color: 'var(--ll-fg-4)' }}>
              {entry.startDate} – {entry.endDate}
            </span>
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] shrink-0" style={{ color: 'var(--ll-fg-3)' }}>
            {formatDuration(months)}
            <Delta direction="up" size={7} style={{ opacity: 0.5 }} />
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-3">
          <span className="font-semibold" style={{ color: 'var(--ll-fg-0)', fontSize: '14px' }}>
            {entry.role}
          </span>
        </div>
        <div className="mt-0.5 text-[12px] truncate" style={{ color: 'var(--ll-fg-3)' }}>
          {entry.company} · {entry.location}
        </div>
        <div className="mt-0.5 font-mono text-[9px] tracking-widest uppercase sm:hidden" style={{ color: 'var(--ll-fg-4)' }}>
          {entry.startDate} – {entry.endDate}
        </div>
      </button>

      <div
        className="grid transition-[grid-template-rows] duration-300 ease-out"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
          <div className="px-3 pb-4">
            <ul className="flex flex-col gap-1.5">
              {entry.description.map((line, i) => (
                <li
                  key={i}
                  className="text-[12px] leading-relaxed pl-3 relative max-w-[62ch]"
                  style={{ color: 'var(--ll-fg-2)' }}
                >
                  <span className="absolute left-0" style={{ color: 'var(--ll-amber)' }}>·</span>
                  {line}
                </li>
              ))}
            </ul>
            {entry.skills.length > 0 && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-3 font-mono text-[10px]" style={{ color: 'var(--ll-fg-4)' }}>
                {entry.skills.map((skill) => (
                  <span key={skill}>{skill}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
