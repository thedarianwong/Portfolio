import educationData from '@/data/education.json';
import experienceData from '@/data/experience.json';
import leadershipData from '@/data/leadership.json';
import profileData from '@/data/profile.json';
import projectsData from '@/data/projects.json';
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

/* ------------------------------------------------------------------ SKILLS */

export interface SkillItem {
  name: string;
  icon: string;
  proficiency: 'advanced' | 'intermediate' | 'beginner';
  years: number;
  description: string;
}

export interface SkillCategory {
  category: string;
  items: SkillItem[];
}

export function skillCategories(): SkillCategory[] {
  return skillsData as SkillCategory[];
}

export function allSkills(): SkillItem[] {
  return skillCategories().flatMap((c) => c.items);
}

/* -------------------------------------------------------------- LEADERSHIP */

export interface LeadershipEntry {
  id: string;
  role: string;
  org: string;
  orgShort: string;
  dates: string;
  detail: string;
}

/** Newest first -- the presidency should lead, not the first mentorship. */
export function leadership(): LeadershipEntry[] {
  const raw = leadershipData as LeadershipEntry[];
  return [...raw].sort((a, b) => b.id.localeCompare(a.id)).reverse();
}

/* ---------------------------------------------------------------- PROJECTS */

export interface ProjectEntry {
  id: string;
  title: string;
  category: string;
  tags: string[];
  description: string;
  longDescription: string | null;
  github: string | null;
  demo: string | null;
  featured: boolean;
  client: boolean;
  date: string;
  year: number;
  month: number;
}

interface RawProject {
  id: string;
  title: string;
  category: string;
  tags: string[];
  description: string;
  longDescription: string | null;
  github: string | null;
  demo: string | null;
  featured: boolean;
  client: boolean;
  date: string;
}

const FILLER_TAIL = /\s*details to be refined\.?\s*$/i;

/**
 * Several longDescriptions trail a filler sentence left over from seeding the
 * data. Strip it, and collapse the field entirely when nothing real remains,
 * so the UI can omit a section rather than render an apology.
 */
export function stripPlaceholderTail(text: string): string | null {
  const trimmed = text.replace(FILLER_TAIL, '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function projects(): ProjectEntry[] {
  return (projectsData as RawProject[])
    .map((p) => {
      const [y, m] = p.date.split('-');
      return {
        ...p,
        longDescription: p.longDescription ? stripPlaceholderTail(p.longDescription) : null,
        github: p.github || null,
        demo: p.demo || null,
        year: Number(y),
        month: Number(m ?? '1'),
      };
    })
    .sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month));
}

export function projectCategories(): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const p of projects()) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/* --------------------------------------------------------------- EDUCATION */

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  location: string;
}

export function education(): EducationEntry[] {
  return educationData as EducationEntry[];
}

export const profile = profileData;

/* -------------------------------------------------------------------- KPIs */

export interface Kpi {
  label: string;
  value: string;
  /** Small note under the number, terminal-style. */
  note: string;
  /** Drives the accent colour: up = bull, flat = neutral. */
  trend: 'up' | 'flat';
}

/**
 * Headline numbers for the terminal. Every one is derived from the JSON, so
 * they cannot drift out of sync with the rest of the page.
 */
export function kpis(): Kpi[] {
  const skills = allSkills();
  const years = skills.reduce((m, s) => Math.max(m, s.years ?? 0), 0);
  const tags = new Set(projects().flatMap((p) => p.tags));
  return [
    {
      label: 'Co-op terms',
      value: String(workHistory().length),
      note: 'shipped to production',
      trend: 'up',
    },
    {
      label: 'Projects',
      value: String(projects().length),
      note: `${projectCategories().length} categories`,
      trend: 'up',
    },
    {
      label: 'Technologies',
      value: String(skills.length),
      note: `${tags.size} in production`,
      trend: 'up',
    },
    {
      label: 'Years building',
      value: String(years),
      note: 'and counting',
      trend: 'up',
    },
  ];
}
