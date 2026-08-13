'use client';

import { getMarketItems } from '@/lib/marketData';
import Delta from '@/components/icons/Delta';

export default function TickerTape() {
  const items = getMarketItems(12);
  // Duplicate the list once so the CSS scroll (-50%) loops seamlessly.
  const doubled = [...items, ...items];

  return (
    <div
      className="ticker-fade relative w-full overflow-hidden select-none"
      style={{ borderTop: '1px solid var(--ll-line-dim)', borderBottom: '1px solid var(--ll-line-dim)' }}
    >
      <div className="ticker-track flex w-max">
        {doubled.map((entry, i) => (
          <span
            key={`${entry.symbol}-${i}`}
            className="flex items-center gap-2 px-5 py-2 font-mono text-xs tracking-wide whitespace-nowrap"
          >
            <span style={{ color: 'var(--ll-fg-1)' }}>{entry.symbol}</span>
            <span
              className="flex items-center gap-1"
              style={{ color: entry.positive ? 'var(--ll-bull)' : 'var(--ll-bear)' }}
            >
              <Delta direction={entry.positive ? 'up' : 'down'} size={8} />
              {entry.change}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
