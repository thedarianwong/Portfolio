import skillsData from '@/data/skills.json';

export type SkillItem = {
  name: string;
  proficiency: 'advanced' | 'intermediate' | 'beginner' | string;
  years: number;
};

type SkillCategory = {
  category: string;
  items: SkillItem[];
};

export type MarketItem = {
  symbol: string;
  name: string;
  change: string;
  positive: boolean;
  proficiency: SkillItem['proficiency'];
  years: number;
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

export function getMarketItems(limit = 12): MarketItem[] {
  const categories = skillsData as SkillCategory[];
  const flat = categories.flatMap((c) => c.items);
  return flat.slice(0, limit).map((item) => ({
    symbol: toSymbol(item.name),
    name: item.name,
    proficiency: item.proficiency,
    years: item.years,
    ...toChange(item),
  }));
}
