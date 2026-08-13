'use client';

import type { Project } from '@/lib/projectsData';

type ProjectListProps = {
  projects: Project[];
  categories: string[];
  activeCategory: string;
  onCategoryChange: (category: string) => void;
  selectedId: string;
  onSelect: (id: string) => void;
  categoryColorFn: (category: string) => string;
};

export default function ProjectList({
  projects,
  categories,
  activeCategory,
  onCategoryChange,
  selectedId,
  onSelect,
  categoryColorFn,
}: ProjectListProps) {
  return (
    <div className="flex flex-col h-full" style={{ border: '1px solid var(--ll-line-dim)' }}>
      {/* Category filter */}
      <div
        className="flex flex-wrap gap-x-3 gap-y-1.5 px-3 py-2.5 shrink-0"
        style={{ borderBottom: '1px solid var(--ll-line-dim)' }}
      >
        <button
          type="button"
          onClick={() => onCategoryChange('All')}
          className="font-mono text-[10px] tracking-widest uppercase transition-colors duration-150"
          style={{ color: activeCategory === 'All' ? 'var(--ll-fg-0)' : 'var(--ll-fg-4)' }}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => onCategoryChange(cat)}
            className="font-mono text-[10px] tracking-widest uppercase transition-colors duration-150"
            style={{ color: activeCategory === cat ? categoryColorFn(cat) : 'var(--ll-fg-4)' }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Project list */}
      <div className="flex-1 overflow-y-auto">
        {projects.map((project) => {
          const active = project.id === selectedId;
          const color = categoryColorFn(project.category);
          return (
            <button
              key={project.id}
              type="button"
              onClick={() => onSelect(project.id)}
              className={`w-full text-left px-3 py-2.5 transition-colors duration-150 hover:bg-[var(--ll-bg-1)] ${
                active ? 'bg-[var(--ll-bg-1)]' : ''
              }`}
              style={{ borderBottom: '1px solid var(--ll-line-dim)' }}
            >
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
                <span
                  className="flex-1 min-w-0 truncate text-[12px]"
                  style={{ color: active ? 'var(--ll-fg-0)' : 'var(--ll-fg-2)', fontWeight: active ? 600 : 400 }}
                >
                  {project.title}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[9px] pl-3.5" style={{ color: 'var(--ll-fg-4)' }}>
                {project.date}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
