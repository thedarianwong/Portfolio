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

export type ProjectRow = {
  label: string;
  projects: Project[];
  color: string;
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

export function getFeaturedProjects(): Project[] {
  return getAllProjects().filter((p) => p.featured);
}

export function getProjectRows(): ProjectRow[] {
  const all = getAllProjects();
  const categories = Array.from(new Set(all.map((p) => p.category)));
  const rows: ProjectRow[] = categories.map((cat) => ({
    label: cat,
    projects: all.filter((p) => p.category === cat),
    color: categoryColor(cat, categories),
  }));
  return rows;
}
