'use client';

import type { ReactNode } from 'react';

type PanelProps = {
  title: string;
  children: ReactNode;
  statusColor?: 'bull' | 'bear' | 'amber';
  className?: string;
};

// Shared bordered-panel grammar (header row + content) used across the
// Live Ledger pages — first introduced by Home's WatchlistPanel, pulled
// out here so other pages can reuse the same visual language.
export default function Panel({ title, children, statusColor = 'bull', className = '' }: PanelProps) {
  const dotColor = `var(--ll-${statusColor})`;

  return (
    <div className={`flex flex-col ${className}`} style={{ border: '1px solid var(--ll-line-dim)' }}>
      <div
        className="flex items-center justify-between px-3 py-2 shrink-0"
        style={{ borderBottom: '1px solid var(--ll-line-dim)' }}
      >
        <span className="font-mono text-[10px] tracking-[0.15em] uppercase" style={{ color: 'var(--ll-fg-2)' }}>
          {title}
        </span>
        <span
          className="w-1.5 h-1.5 rounded-full status-dot"
          style={{ background: dotColor, boxShadow: `0 0 6px ${dotColor}` }}
        />
      </div>
      <div className="flex flex-col">{children}</div>
    </div>
  );
}
