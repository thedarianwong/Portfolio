'use client';

import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import type { Project } from '@/lib/projectsData';

type ProjectMediaProps = {
  project: Project;
  color: string;
};

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export default function ProjectMedia({ project, color }: ProjectMediaProps) {
  const reduceMotion = useReducedMotion();

  return (
    <div style={{ border: '1px solid var(--ll-line-dim)' }}>
      <div className="h-[2px]" style={{ background: color }} />

      <div className="p-4 flex flex-col gap-3">
        <div>
          <p className="font-mono text-[10px] tracking-widest uppercase" style={{ color }}>
            {project.category}
          </p>
          <h2
            className="font-ledgerDisplay font-semibold leading-tight mt-1"
            style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(1.25rem, 2.5vw, 1.75rem)' }}
          >
            {project.title}
          </h2>
        </div>

        {/* Screenshot — real image when available, honest placeholder otherwise */}
        <motion.div
          key={project.id}
          initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT }}
          className="relative w-full aspect-video overflow-hidden"
          style={{ background: 'var(--ll-bg-1)' }}
        >
          {project.image ? (
            <Image src={project.image} alt={`${project.title} screenshot`} fill className="object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute top-3 left-3 w-4 h-4 border-t border-l" style={{ borderColor: 'var(--ll-fg-4)' }} />
              <span className="absolute top-3 right-3 w-4 h-4 border-t border-r" style={{ borderColor: 'var(--ll-fg-4)' }} />
              <span className="absolute bottom-3 left-3 w-4 h-4 border-b border-l" style={{ borderColor: 'var(--ll-fg-4)' }} />
              <span className="absolute bottom-3 right-3 w-4 h-4 border-b border-r" style={{ borderColor: 'var(--ll-fg-4)' }} />
              <span className="font-mono text-[11px] tracking-[0.2em]" style={{ color: 'var(--ll-fg-4)' }}>
                [ SCREENSHOT PENDING ]
              </span>
            </div>
          )}
        </motion.div>

        {/* Tech stack */}
        <div className="flex flex-wrap gap-2">
          {project.tags.map((tag) => (
            <span
              key={tag}
              className="font-mono text-[10px] px-2 py-1"
              style={{ color: 'var(--ll-fg-2)', border: '1px solid var(--ll-line-dim)' }}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
