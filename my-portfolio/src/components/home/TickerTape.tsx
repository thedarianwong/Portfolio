'use client';

import skillsData from '@/data/skills.json';
import Delta from '@/components/icons/Delta';

type SkillItem = {
  name: string;
  proficiency: 'advanced' | 'intermediate' | 'beginner' | string;
  years: number;
};

type SkillCategory = {
  category: string;
  items: SkillItem[];
};

function toSymbol(name: string): string {
  const compact = name.replace(/[^A-Za-z]/g, '');
  return compact.length <= 4 ? compact.toUpperCase() : compact.slice(0, 4).toUpperCase();
}

// Deterministic mock "change" from proficiency + years — same input always
// produces the same output, no Math.random().
function toChange(item: SkillItem): { change: string; positive: boolean } {
  const base = item.proficiency === 'advanced' ? 2 : item.proficiency === 'intermediate' ? 1 : 0.3;
  const magnitude = (base + (item.years % 3) * 0.4).toFixed(1);
  const positive = item.proficiency !== 'beginner';
  return { change: `${positive ? '+' : '-'}${magnitude}%`, positive };
}

function buildTickerItems(): { symbol: string; name: string; change: string; positive: boolean }[] {
  const categories = skillsData as SkillCategory[];
  const flat = categories.flatMap((c) => c.items);
  return flat.slice(0, 12).map((item) => ({
    symbol: toSymbol(item.name),
    name: item.name,
    ...toChange(item),
  }));
}

export default function TickerTape() {
  const items = buildTickerItems();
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
