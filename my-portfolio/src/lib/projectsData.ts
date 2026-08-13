import projectsData from '@/data/projects.json';

export type Project = {
  id: string;
  title: string;
  category: string;
  tags: string[];
  description: string;
  longDescription: string;
  github: string | null;
  demo: string | null;
  image: string | null;
  featured: boolean;
  client: boolean;
  date: string;
};

const CATEGORY_COLORS = ['var(--ll-bull)', 'var(--ll-data)', 'var(--ll-amber)'];

export function categoryColor(category: string, categories: string[]): string {
  const idx = categories.indexOf(category);
  return CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
}

// A deterministic 0-100 "trend endpoint" per project, seeded from its
// own date + tag count — real per-project variation, not filler.
export function projectTrendValue(project: Project): number {
  const [year, month] = project.date.split('-').map(Number);
  const recency = (year - 2021) * 12 + (month ?? 1); // more recent = higher
  const base = 40 + recency * 3 + project.tags.length * 4;
  return Math.min(92, Math.max(20, base));
}

export function getAllProjects(): Project[] {
  return [...(projectsData as Project[])].sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getCategories(): string[] {
  return Array.from(new Set(getAllProjects().map((p) => p.category)));
}

// Deterministic per-project candlestick sequence — a pure function of
// the project's own id + trend value, no randomness. Each project gets
// a genuinely different chart, not a shared/reused shape.
export function generateProjectCandles(project: Project, count = 18): [number, number, number, number][] {
  const idSeed = project.id.split('').reduce((sum, c, i) => sum + c.charCodeAt(0) * (i + 1), 0);
  const endFill = projectTrendValue(project);
  const targetY = 95 - (endFill / 100) * 85;
  const candles: [number, number, number, number][] = [];
  let price = 88 - Math.abs(Math.sin(idSeed)) * 12;

  for (let i = 0; i < count; i++) {
    const trend = price + (targetY - price) * 0.22;
    const wiggle = Math.sin(idSeed + i * 1.7) * 3 + Math.cos(idSeed * 0.5 + i * 0.9) * 2;
    const open = price;
    const close = Math.min(94, Math.max(6, trend + wiggle));
    const spread = 1.5 + Math.abs(Math.sin(idSeed + i * 2.1)) * 2.5;
    const high = Math.max(2, Math.min(open, close) - spread);
    const low = Math.min(98, Math.max(open, close) + spread);
    candles.push([open, close, high, low]);
    price = close;
  }
  return candles;
}

// Price/change derived directly from the generated chart, so the
// headline numbers always match what the chart actually shows.
export function chartHeadline(candles: [number, number, number, number][]): { price: string; change: string; positive: boolean } {
  const first = candles[0];
  const last = candles[candles.length - 1];
  const startPrice = 100 - first[1];
  const endPrice = 100 - last[1];
  const pct = startPrice > 0 ? ((endPrice - startPrice) / startPrice) * 100 : 0;
  const positive = pct >= 0;
  return {
    price: `$${(endPrice * 1.85 + 12).toFixed(2)}`,
    change: `${positive ? '+' : ''}${pct.toFixed(1)}%`,
    positive,
  };
}
