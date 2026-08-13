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

export function getAllProjects(): Project[] {
  return [...(projectsData as Project[])].sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getCategories(): string[] {
  return Array.from(new Set(getAllProjects().map((p) => p.category)));
}
