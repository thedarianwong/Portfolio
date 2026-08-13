'use client';

import { useRef } from 'react';
import { motion } from 'framer-motion';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { getMarketItems, proficiencyFill } from '@/lib/marketData';
import { useSafeReducedMotion } from '@/lib/motionPrefs';
import Delta from '@/components/icons/Delta';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export default function WatchlistPanel() {
  // Offset past the 12 symbols TickerTape already shows, so the two
  // surfaces never repeat the same skill.
  const items = getMarketItems(8, 12);
  const reduceMotion = useSafeReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (reduceMotion || !containerRef.current) return;
      items.forEach((item) => {
        const bar = containerRef.current!.querySelector<HTMLDivElement>(`[data-bar="${item.symbol}"]`);
        const changeEl = containerRef.current!.querySelector<HTMLSpanElement>(`[data-change="${item.symbol}"]`);

        if (bar) {
          gsap.fromTo(
            bar,
            { width: '0%' },
            { width: `${proficiencyFill(item.proficiency)}%`, duration: 0.8, delay: 0.3, ease: 'power2.out' }
          );
        }

        if (changeEl) {
          const magnitude = Math.abs(parseFloat(item.change));
          const proxy = { value: 0 };
          gsap.to(proxy, {
            value: magnitude,
            duration: 0.8,
            delay: 0.3,
            ease: 'power2.out',
            onUpdate: () => {
              changeEl.textContent = `${item.positive ? '+' : '-'}${proxy.value.toFixed(1)}%`;
            },
          });
        }
      });
    },
    { scope: containerRef, dependencies: [reduceMotion] }
  );

  return (
    <div ref={containerRef} className="flex flex-col h-full" style={{ border: '1px solid var(--ll-line-dim)' }}>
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
                  data-bar={item.symbol}
                  className="h-full rounded-full"
                  style={{
                    width: reduceMotion ? `${proficiencyFill(item.proficiency)}%` : '0%',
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
              <span data-change={item.symbol}>{reduceMotion ? item.change : '+0.0%'}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
