import skillsData from '@/data/skills.json';

export type SkillItem = {
  name: string;
  icon: string;
  proficiency: 'advanced' | 'intermediate' | 'beginner' | string;
  years: number;
  description?: string;
};

type SkillCategory = {
  category: string;
  items: SkillItem[];
};

export type MarketItem = {
  symbol: string;
  name: string;
  icon: string;
  change: string;
  positive: boolean;
  proficiency: SkillItem['proficiency'];
  years: number;
  description?: string;
};

export type MarketSector = {
  sector: string;
  items: MarketItem[];
  indexChange: { value: string; positive: boolean };
};

export function toSymbol(name: string): string {
  const compact = name.replace(/[^A-Za-z]/g, '');
  return compact.length <= 4 ? compact.toUpperCase() : compact.slice(0, 4).toUpperCase();
}

// Deterministic mock "change" from proficiency + years — same input
// always produces the same output, no Math.random().
export function toChange(item: SkillItem): { change: string; positive: boolean } {
  const base = item.proficiency === 'advanced' ? 2 : item.proficiency === 'intermediate' ? 1 : 0.3;
  const magnitude = (base + (item.years % 3) * 0.4).toFixed(1);
  const positive = item.proficiency !== 'beginner';
  return { change: `${positive ? '+' : '-'}${magnitude}%`, positive };
}

// Maps proficiency to a 0-100 "fill" for a mini progress/price bar.
export function proficiencyFill(proficiency: SkillItem['proficiency']): number {
  if (proficiency === 'advanced') return 88;
  if (proficiency === 'intermediate') return 58;
  return 30;
}

function allSkillItems(): SkillItem[] {
  const categories = skillsData as SkillCategory[];
  return categories.flatMap((c) => c.items);
}

function toMarketItem(item: SkillItem): MarketItem {
  return {
    symbol: toSymbol(item.name),
    name: item.name,
    icon: item.icon,
    proficiency: item.proficiency,
    years: item.years,
    description: item.description,
    ...toChange(item),
  };
}

export function getAllMarketItems(): MarketItem[] {
  return allSkillItems().map(toMarketItem);
}

// `offset` lets independent surfaces (ticker tape, watchlist) draw from
// non-overlapping slices of the same skill list instead of repeating
// the same symbols in both places.
export function getMarketItems(limit = 12, offset = 0): MarketItem[] {
  return getAllMarketItems().slice(offset, offset + limit);
}

// Skills grouped by category ("sector"), each with a computed index
// change derived from that sector's average proficiency — deterministic,
// not decoration: a genuinely different number per sector.
export function getMarketSectors(): MarketSector[] {
  const categories = skillsData as SkillCategory[];
  return categories.map((cat) => {
    const items = cat.items.map(toMarketItem);
    const avgFill = items.reduce((sum, it) => sum + proficiencyFill(it.proficiency), 0) / items.length;
    const magnitude = (Math.abs(avgFill - 50) / 50 * 3.2).toFixed(1);
    const positive = avgFill >= 50;
    return {
      sector: cat.category,
      items,
      indexChange: { value: `${positive ? '+' : '-'}${magnitude}%`, positive },
    };
  });
}
