'use client';

import { useState } from 'react';
import Delta from '@/components/icons/Delta';
import MiniSparkline from '@/components/ui/MiniSparkline';
import { proficiencyFill, type MarketItem } from '@/lib/marketData';
import { skillIcons } from '@/lib/skillIcons';

type TickerRowProps = {
  item: MarketItem;
  seed: number;
};

// Stylized "price" from the proficiency fill — flavor text for the
// metaphor, not a real financial figure.
function priceFromFill(fill: number): string {
  return `$${(fill * 1.85 + 12).toFixed(2)}`;
}

export default function TickerRow({ item, seed }: TickerRowProps) {
  const [open, setOpen] = useState(false);
  const iconConf = skillIcons[item.icon];
  const Icon = iconConf?.icon;
  const fill = proficiencyFill(item.proficiency);

  return (
    <div style={{ borderBottom: '1px solid var(--ll-line-dim)' }}>
      <button
        type="button"
        onClick={() => item.description && setOpen((o) => !o)}
        className="w-full flex items-center gap-3 md:gap-4 px-3 py-3 text-left transition-colors duration-150 hover:bg-[var(--ll-bg-1)]"
      >
        {Icon ? (
          <Icon size={16} style={{ color: iconConf.color }} className="shrink-0" />
        ) : (
          <span className="w-4 shrink-0" />
        )}
        <span className="w-12 shrink-0 font-mono text-[11px] font-semibold" style={{ color: 'var(--ll-fg-0)' }}>
          {item.symbol}
        </span>
        <span className="flex-1 min-w-0 truncate text-[12px]" style={{ color: 'var(--ll-fg-3)' }}>
          {item.name}
        </span>
        <span className="hidden md:block shrink-0">
          <MiniSparkline seed={seed} endValue={fill} positive={item.positive} />
        </span>
        <span className="w-16 shrink-0 text-right font-mono text-[11px]" style={{ color: 'var(--ll-fg-1)' }}>
          {priceFromFill(fill)}
        </span>
        <span
          className="w-16 shrink-0 flex items-center justify-end gap-1 font-mono text-[11px]"
          style={{ color: item.positive ? 'var(--ll-bull)' : 'var(--ll-bear)' }}
        >
          <Delta direction={item.positive ? 'up' : 'down'} size={7} />
          {item.change}
        </span>
      </button>

      {item.description && (
        <div
          className="grid transition-[grid-template-rows] duration-300 ease-out"
          style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
        >
          <div className="overflow-hidden">
            <div className="px-3 pb-4 pl-[3.25rem] md:pl-[3.75rem] max-w-[62ch]">
              <p className="font-mono text-[9px] tracking-widest uppercase mb-1.5" style={{ color: 'var(--ll-amber)' }}>
                {item.years} {item.years === 1 ? 'yr' : 'yrs'} · {item.proficiency}
              </p>
              <p className="text-[12px] leading-relaxed" style={{ color: 'var(--ll-fg-2)' }}>
                {item.description}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
