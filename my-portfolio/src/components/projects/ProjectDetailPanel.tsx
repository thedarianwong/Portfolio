'use client';

import { FiGithub, FiExternalLink } from 'react-icons/fi';
import type { Project } from '@/lib/projectsData';

type ProjectDetailPanelProps = {
  project: Project;
  color: string;
};

export default function ProjectDetailPanel({ project, color }: ProjectDetailPanelProps) {
  return (
    <div className="flex flex-col gap-4 p-4" style={{ border: '1px solid var(--ll-line-dim)' }}>
      <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ll-fg-1)' }}>
        {project.longDescription}
      </p>

      <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[10px]" style={{ color: 'var(--ll-fg-3)' }}>
        {project.tags.map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>

      <div className="flex items-center justify-between pt-3" style={{ borderTop: '1px solid var(--ll-line-dim)' }}>
        <span className="font-mono text-[10px] tracking-widest uppercase" style={{ color: 'var(--ll-fg-4)' }}>
          {project.date}
        </span>
        <div className="flex items-center gap-4">
          {project.github && (
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wide"
              style={{ color: 'var(--ll-fg-2)' }}
            >
              <FiGithub size={12} /> Code
            </a>
          )}
          {project.demo && (
            <a
              href={project.demo}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wide"
              style={{ color }}
            >
              <FiExternalLink size={12} /> Live
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
