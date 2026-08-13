'use client';

import { FiGithub, FiExternalLink } from 'react-icons/fi';
import MiniSparkline from '@/components/ui/MiniSparkline';
import { projectTrendValue, type Project } from '@/lib/projectsData';

type ProjectCardProps = {
  project: Project;
  color: string;
  seed: number;
};

export default function ProjectCard({ project, color, seed }: ProjectCardProps) {
  const trend = projectTrendValue(project);

  return (
    <div
      className="group relative shrink-0 w-64 h-40 snap-start overflow-hidden"
      style={{ background: 'var(--ll-bg-1)' }}
    >
      <div className="absolute top-0 inset-x-0 h-[2px] z-10" style={{ background: color }} />

      {/* Front face — always visible, works without hover on touch */}
      <div className="flex flex-col h-full p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3
            className="flex-1 text-[13px] font-semibold leading-snug line-clamp-2"
            style={{ color: 'var(--ll-fg-0)' }}
          >
            {project.title}
          </h3>
          <div className="flex items-center gap-2 shrink-0">
            {project.github && (
              <a
                href={project.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${project.title} on GitHub`}
                style={{ color: 'var(--ll-fg-3)' }}
              >
                <FiGithub size={12} />
              </a>
            )}
            {project.demo && (
              <a
                href={project.demo}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${project.title} live demo`}
                style={{ color: 'var(--ll-bull)' }}
              >
                <FiExternalLink size={12} />
              </a>
            )}
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[9px] tracking-wide truncate" style={{ color: 'var(--ll-fg-4)' }}>
              {project.tags.slice(0, 3).join(' · ')}
            </p>
            <p className="font-mono text-[9px]" style={{ color: 'var(--ll-fg-4)' }}>
              {project.date}
            </p>
          </div>
          <MiniSparkline seed={seed} endValue={trend} positive />
        </div>
      </div>

      {/* Hover preview — desktop only in practice, front face already covers touch */}
      <div
        className="absolute inset-0 flex flex-col p-3.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200"
        style={{ background: 'var(--ll-bg-2)' }}
      >
        <h3 className="text-[13px] font-semibold leading-snug" style={{ color: 'var(--ll-fg-0)' }}>
          {project.title}
        </h3>
        <p className="mt-1.5 text-[11px] leading-relaxed line-clamp-5" style={{ color: 'var(--ll-fg-2)' }}>
          {project.longDescription}
        </p>
      </div>
    </div>
  );
}
