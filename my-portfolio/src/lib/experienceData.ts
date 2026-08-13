import experienceData from '@/data/experience.json';

export type ExperienceEntry = {
  id: string;
  company: string;
  role: string;
  type: string;
  startDate: string;
  endDate: string;
  location: string;
  description: string[];
  skills: string[];
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseMonthYear(s: string): { month: number; year: number } | null {
  const [mon, yearStr] = s.split(' ');
  const idx = MONTHS.indexOf(mon);
  const year = parseInt(yearStr, 10);
  if (idx === -1 || Number.isNaN(year)) return null;
  return { month: idx, year };
}

// Real computed duration from the entry's own dates — not a fabricated
// figure, the "quantity" column of the blotter.
export function durationMonths(entry: ExperienceEntry): number | null {
  const a = parseMonthYear(entry.startDate);
  const b = parseMonthYear(entry.endDate);
  if (!a || !b) return null;
  return (b.year - a.year) * 12 + (b.month - a.month) + 1;
}

export function formatDuration(months: number | null): string {
  if (months === null) return '';
  if (months < 1) return '<1 MO';
  return `${months} ${months === 1 ? 'MO' : 'MOS'}`;
}

function sortKey(entry: ExperienceEntry): number {
  const a = parseMonthYear(entry.startDate);
  return a ? a.year * 12 + a.month : 0;
}

export function getExperienceEntries(): ExperienceEntry[] {
  return [...(experienceData as ExperienceEntry[])].sort((a, b) => sortKey(b) - sortKey(a));
}

export function earliestYear(): number | null {
  const years = (experienceData as ExperienceEntry[])
    .map((e) => parseMonthYear(e.startDate)?.year)
    .filter((y): y is number => typeof y === 'number');
  return years.length ? Math.min(...years) : null;
}

export type ExperienceSection = {
  label: string;
  entries: ExperienceEntry[];
  totalMonths: number;
};

// Work (internships) and leadership/mentorship read as genuinely
// different kinds of positions — split into two blotter sections
// rather than one flat mixed list.
export function getExperienceSections(): ExperienceSection[] {
  const all = getExperienceEntries();
  const groups: { label: string; entries: ExperienceEntry[] }[] = [
    { label: 'Work', entries: all.filter((e) => e.type === 'INTERNSHIP') },
    { label: 'Leadership', entries: all.filter((e) => e.type === 'LEADERSHIP' || e.type === 'MENTORSHIP') },
  ];
  return groups
    .filter((g) => g.entries.length > 0)
    .map((g) => ({
      ...g,
      totalMonths: g.entries.reduce((sum, e) => sum + (durationMonths(e) ?? 0), 0),
    }));
}
