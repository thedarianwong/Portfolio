'use client';

import { motion } from 'framer-motion';
import ProjectCard from './ProjectCard';
import type { Project } from '@/lib/projectsData';

type ProjectRowProps = {
  label: string;
  projects: Project[];
  color: string;
  seedOffset: number;
};

const stagger = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.05 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 10 },
  shown: { opacity: 1, y: 0 },
};

export default function ProjectRow({ label, projects, color, seedOffset }: ProjectRowProps) {
  return (
    <motion.section
      variants={stagger}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: '-60px' }}
      className="flex flex-col gap-3"
    >
      <motion.div variants={fadeUp} className="flex items-center gap-2.5 px-1">
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
        <span className="font-mono text-[11px] tracking-[0.15em] uppercase" style={{ color: 'var(--ll-fg-1)' }}>
          {label}
        </span>
        <span className="font-mono text-[10px]" style={{ color: 'var(--ll-fg-4)' }}>
          {projects.length}
        </span>
      </motion.div>

      <motion.div variants={fadeUp} className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 px-1 -mx-1">
        {projects.map((project, i) => (
          <ProjectCard key={project.id} project={project} color={color} seed={seedOffset + i} />
        ))}
      </motion.div>
    </motion.section>
  );
}
