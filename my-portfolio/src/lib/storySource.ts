import { getExperienceEntries, type ExperienceEntry } from './experienceData';
import { getAllProjects, type Project } from './projectsData';
import educationData from '@/data/education.json';
import skillsData from '@/data/skills.json';

export type EducationEntry = {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  location: string;
  gpa: number | null;
  highlights: string[];
};

export type SourceRecord =
  | { kind: 'experience'; entry: ExperienceEntry }
  | { kind: 'project'; entry: Project }
  | { kind: 'education'; entry: EducationEntry };

// sourceRef format is "<kind>:<id>", e.g. "experience:lead-2".
export function resolveSourceRef(ref: string): SourceRecord | null {
  const [kind, id] = ref.split(':');

  if (kind === 'experience') {
    const entry = getExperienceEntries().find((e) => e.id === id);
    return entry ? { kind: 'experience', entry } : null;
  }
  if (kind === 'project') {
    const entry = getAllProjects().find((p) => p.id === id);
    return entry ? { kind: 'project', entry } : null;
  }
  if (kind === 'education') {
    const entry = (educationData as EducationEntry[]).find((e) => e.id === id);
    return entry ? { kind: 'education', entry } : null;
  }
  return null;
}

export type SkillItem = {
  name: string;
  icon: string;
  proficiency: string;
  years: number;
  description: string;
};

export type SkillCategory = {
  category: string;
  items: SkillItem[];
};

export function getSkillCategory(name: string): SkillCategory | null {
  return (skillsData as SkillCategory[]).find((c) => c.category === name) ?? null;
}
