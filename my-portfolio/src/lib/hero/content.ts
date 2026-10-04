import experienceData from '@/data/experience.json';
import skillsData from '@/data/skills.json';
import { LAND_A, LAND_B } from './constants';

/**
 * The JSON still carries seeded placeholder rows and filler bullets. They are
 * removed by pattern, never by id, so cleaning up the data later is a pure
 * content edit with no code change -- and re-adding real rows needs none either.
 */
const PLACEHOLDER_COMPANY = /^company name\b/i;
const PLACEHOLDER_BULLET = /^(details to be refined|placeholder\b)/i;

const MONTHS = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];

/** A concrete end date starts with a month name; "Present"/"Upcoming" do not. */
const STARTS_WITH_MONTH = new RegExp(`^(${MONTHS.join('|')})`, 'i');

export function isPlaceholderCompany(company: string): boolean {
  return PLACEHOLDER_COMPANY.test(company.trim());
}

export function isPlaceholderBullet(line: string): boolean {
  return PLACEHOLDER_BULLET.test(line.trim());
}

export interface WorkEntry {
  id: string;
  company: string;
  /** Display name for on-screen use -- legal suffixes in parentheses dropped. */
  short: string;
  role: string;
  startDate: string;
  endDate: string;
  /** Real bullets only; filler stripped. May be empty. */
  bullets: string[];
  /** No concrete end date yet. Shot 5 renders this arrival unresolved. */
  ongoing: boolean;
  /** year * 100 + month, for stable chronological sorting. */
  sortKey: number;
}

interface RawExperience {
  id: string;
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  description?: string[];
}

/** "BCI (British Columbia Investment Management Corporation)" -> "BCI" */
function shortName(company: string): string {
  return company.split(' (')[0].trim();
}

/** "Jan 2024" -> 202401. Unparseable dates sort first rather than throwing. */
function sortKeyOf(date: string): number {
  const year = Number(date.match(/\d{4}/)?.[0] ?? 0);
  const month = MONTHS.indexOf(date.slice(0, 3).toLowerCase()) + 1;
  return year * 100 + Math.max(month, 1);
}

/**
 * Real paid work, oldest first. Leadership is deliberately excluded -- it
 * lives in leadership.json, which is the single source for it.
 */
export function workHistory(): WorkEntry[] {
  const raw = experienceData as RawExperience[];
  return raw
    .filter((e) => e.id.startsWith('work-'))
    .filter((e) => !isPlaceholderCompany(e.company))
    .map((e) => ({
      id: e.id,
      company: e.company,
      short: shortName(e.company),
      role: e.role,
      startDate: e.startDate,
      endDate: e.endDate,
      bullets: (e.description ?? []).filter((b) => !isPlaceholderBullet(b)),
      ongoing: !STARTS_WITH_MONTH.test(e.endDate.trim()),
      sortKey: sortKeyOf(e.startDate),
    }))
    .sort((a, b) => a.sortKey - b.sortKey);
}

interface RawSkillCategory {
  category: string;
  items: unknown[];
}

/**
 * Shot 4's bars. Heights come from how many skills each category actually
 * contains, so adding a skill grows its bar with no code change.
 */
export function skillBars(): Array<{
  category: string;
  count: number;
  ratio: number;
}> {
  const raw = skillsData as RawSkillCategory[];
  const counts = raw.map((c) => ({
    category: c.category,
    count: c.items.length,
  }));
  const max = counts.reduce((m, c) => Math.max(m, c.count), 1);
  return counts.map((c) => ({ ...c, ratio: c.count / max }));
}

/**
 * Evenly spaces n landing beats across the shot's landing window, so a shot
 * adapts its rhythm when its item count changes instead of overrunning HOLD.
 * One beat always lands on LAND_B, the emphatic position.
 */
export function beatTimes(n: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [LAND_B];
  const step = (LAND_B - LAND_A) / (n - 1);
  return Array.from({ length: n }, (_, i) => LAND_A + i * step);
}
