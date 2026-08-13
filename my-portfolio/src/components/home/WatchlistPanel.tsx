'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { getMarketItems, proficiencyFill } from '@/lib/marketData';
import Delta from '@/components/icons/Delta';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export default function WatchlistPanel() {
  // Offset past the 12 symbols TickerTape already shows, so the two
  // surfaces never repeat the same skill.
  const items = getMarketItems(8, 12);
  const reduceMotion = useReducedMotion();

  return (
    <div className="flex flex-col h-full" style={{ border: '1px solid var(--ll-line-dim)' }}>
      <div
        className="flex items-center justify-between px-3 py-2 shrink-0"
        style={{ borderBottom: '1px solid var(--ll-line-dim)' }}
      >
        <span className="font-mono text-[10px] tracking-[0.15em] uppercase" style={{ color: 'var(--ll-fg-2)' }}>
          Watchlist
        </span>
        <span
          className="w-1.5 h-1.5 rounded-full status-dot"
          style={{ background: 'var(--ll-bull)', boxShadow: '0 0 6px var(--ll-bull)' }}
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {items.map((item, i) => (
          <motion.div
            key={item.symbol}
            className={`flex items-center gap-3 px-3 py-2.5 transition-colors duration-150 hover:bg-[var(--ll-bg-2)] ${
              i % 2 === 0 ? 'bg-[var(--ll-bg-1)]' : ''
            }`}
            initial={{ opacity: 0, x: reduceMotion ? 0 : -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: reduceMotion ? 0 : 0.1 + i * 0.05, duration: 0.3, ease: EASE_OUT }}
          >
            <div className="w-10 shrink-0 font-mono text-[11px] font-semibold" style={{ color: 'var(--ll-fg-0)' }}>
              {item.symbol}
            </div>
            <div className="flex-1 min-w-0">
              <div className="truncate text-[10px] font-mono" style={{ color: 'var(--ll-fg-3)' }}>
                {item.name}
              </div>
              <div className="mt-1 h-[3px] rounded-full overflow-hidden" style={{ background: 'var(--ll-line-dim)' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${proficiencyFill(item.proficiency)}%`,
                    background: item.positive ? 'var(--ll-bull)' : 'var(--ll-bear)',
                  }}
                />
              </div>
            </div>
            <div
              className="flex items-center gap-1 font-mono text-[10px] shrink-0"
              style={{ color: item.positive ? 'var(--ll-bull)' : 'var(--ll-bear)' }}
            >
              <Delta direction={item.positive ? 'up' : 'down'} size={7} />
              {item.change}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
