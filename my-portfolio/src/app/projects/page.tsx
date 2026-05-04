'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiGithub, FiExternalLink, FiChevronDown, FiX } from 'react-icons/fi';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import projectsData from '@/data/projects.json';

type Project = typeof projectsData[number];

const ALL = 'All';

// Per-category placeholder gradient (swapped in when no image)
const categoryGradient: Record<string, string> = {
  Data:      'from-violet-950 via-purple-950 to-indigo-950',
  Analytics: 'from-purple-950 via-pink-950 to-violet-950',
  Web:       'from-indigo-950 via-violet-950 to-purple-950',
  Mobile:    'from-purple-950 via-fuchsia-950 to-pink-950',
  Software:  'from-slate-950 via-purple-950 to-violet-950',
};
const fallbackGradient = 'from-purple-950 via-violet-950 to-indigo-950';

const stagger = { animate: { transition: { staggerChildren: 0.07 } } };
const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } },
};

// ─── Project card ────────────────────────────────────────────────────────────
function ProjectCard({ project, index, onClick }: {
  project: Project;
  index: number;
  onClick: () => void;
}) {
  const gradient = categoryGradient[project.category] ?? fallbackGradient;
  const num = String(index + 1).padStart(2, '0');

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.055, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClick}
      className={`group relative rounded-2xl overflow-hidden cursor-pointer
                  transition-all duration-300
                  hover:shadow-[0_0_35px_rgba(168,85,247,0.14)]
                  ${project.featured
                    ? 'ring-1 ring-purple-500/30'
                    : 'border border-white/8 hover:border-purple-500/20'
                  }`}
    >
      {/* Image / placeholder */}
      <div className={`aspect-[4/3] relative bg-gradient-to-br ${gradient}`}>

        {/* Ghost project number */}
        <span
          className="absolute inset-0 flex items-center justify-center
                     font-extrabold text-white/[0.05] leading-none select-none pointer-events-none"
          style={{ fontSize: 'clamp(4rem, 9vw, 7rem)' }}
        >
          {num}
        </span>

        {/* Subtle grid pattern overlay */}
        <div className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'linear-gradient(rgba(168,85,247,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.4) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />

        {/* Top badges */}
        <div className="absolute top-3 left-3 flex gap-1.5 z-10">
          {project.featured && (
            <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold tracking-wide
                             bg-gradient-to-r from-purple-500 to-pink-500 text-white">
              Featured
            </span>
          )}
          {project.client && (
            <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold tracking-wide
                             bg-black/40 backdrop-blur-sm border border-white/15 text-white/55">
              Client
            </span>
          )}
        </div>

        {/* Bottom gradient overlay */}
        <div className="absolute inset-x-0 bottom-0 h-3/5
                        bg-gradient-to-t from-black/95 via-black/60 to-transparent
                        transition-all duration-300 group-hover:h-4/5" />

        {/* Card footer */}
        <div className="absolute inset-x-0 bottom-0 p-4 z-10">
          <span className="text-[9px] tracking-[0.35em] text-purple-400/75 uppercase font-medium">
            {project.category}
          </span>
          <h3 className="text-sm font-extrabold text-white mt-0.5 leading-tight">
            {project.title}
          </h3>

          {/* Hover-reveal: description + tags + links */}
          <div className="mt-2.5 opacity-0 translate-y-2
                          group-hover:opacity-100 group-hover:translate-y-0
                          transition-all duration-300 ease-out">
            <p className="text-[11px] text-white/45 leading-relaxed line-clamp-2 mb-3">
              {project.description}
            </p>
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {project.tags.slice(0, 3).map(tag => (
                  <span key={tag} className="px-1.5 py-0.5 rounded-md text-[8px]
                                             bg-white/8 border border-white/10 text-white/40">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                {project.github && (
                  <a
                    href={project.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15
                               text-white/45 hover:text-white transition-colors"
                  >
                    <FiGithub size={12} />
                  </a>
                )}
                {project.demo && (
                  <a
                    href={project.demo}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15
                               text-white/45 hover:text-white transition-colors"
                  >
                    <FiExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Project modal ───────────────────────────────────────────────────────────
function ProjectModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const gradient = categoryGradient[project.category] ?? fallbackGradient;

  return (
    <>
      {/* Dark, blurred backdrop — everything else recedes */}
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/88 backdrop-blur-md z-[60]"
      />

      <div className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-none">
      <motion.div
        key="modal"
        initial={{ opacity: 0, scale: 0.9, y: 28 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 14 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="w-[min(600px,92vw)] max-h-[90vh] overflow-y-auto pointer-events-auto
                   bg-[#0e0018] rounded-3xl border border-white/10
                   shadow-[0_0_80px_rgba(168,85,247,0.22)]"
      >
        {/* ── Banner image — hero area ── */}
        <div className={`aspect-[16/9] relative bg-gradient-to-br ${gradient} flex-shrink-0`}>

          {/* Ghost number */}
          <span
            className="absolute inset-0 flex items-center justify-center
                       font-extrabold text-white/[0.05] leading-none select-none pointer-events-none"
            style={{ fontSize: '8rem' }}
          >
            {project.id.replace('proj-', '0')}
          </span>

          {/* Grid overlay */}
          <div className="absolute inset-0 opacity-[0.05]" style={{
            backgroundImage: 'linear-gradient(rgba(168,85,247,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.4) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }} />

          {/* Badges — top left */}
          <div className="absolute top-4 left-4 flex gap-2 z-10">
            {project.featured && (
              <span className="px-2.5 py-1 rounded-full text-[9px] font-semibold tracking-wide
                               bg-gradient-to-r from-purple-500 to-pink-500 text-white">
                Featured
              </span>
            )}
            {project.client && (
              <span className="px-2.5 py-1 rounded-full text-[9px] font-semibold
                               bg-black/50 backdrop-blur-sm border border-white/15 text-white/60">
                Client
              </span>
            )}
          </div>

          {/* Close — top right */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/50 backdrop-blur-sm
                       text-white/55 hover:text-white hover:bg-black/75 transition-colors z-10"
          >
            <FiX size={14} />
          </button>

          {/* Deep fade — title lives here */}
          <div className="absolute inset-x-0 bottom-0 h-3/4
                          bg-gradient-to-t from-[#0e0018] via-[#0e0018]/70 to-transparent" />

          {/* Category + Title + Date — overlaid on image */}
          <div className="absolute bottom-0 left-0 right-0 px-7 pb-6 z-10">
            <p className="text-[9px] tracking-[0.4em] text-purple-400/80 uppercase font-medium mb-2">
              {project.category}
            </p>
            <h2 className="text-2xl font-extrabold text-white leading-tight mb-1">
              {project.title}
            </h2>
            <p className="text-[10px] text-white/28 font-mono tracking-wide">
              {project.date}
            </p>
          </div>
        </div>

        {/* ── Content ── */}
        <div className="px-7 pb-7 pt-6">

          <div className="h-px bg-gradient-to-r from-purple-500/25 via-purple-500/10 to-transparent mb-5" />

          {/* Description */}
          <p className="text-sm text-white/55 leading-relaxed mb-6">
            {project.longDescription}
          </p>

          {/* Tech stack */}
          <p className="text-[9px] tracking-[0.38em] text-white/28 uppercase font-medium mb-3">
            Tech Stack
          </p>
          <div className="flex flex-wrap gap-1.5 mb-7">
            {project.tags.map(tag => (
              <span key={tag} className="px-2.5 py-1 rounded-full text-[10px] font-medium
                                         bg-white/5 border border-white/10 text-white/50">
                {tag}
              </span>
            ))}
          </div>

          {/* Action buttons */}
          <div className="flex gap-3">
            {project.github && (
              <a
                href={project.github}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl
                           bg-white/6 border border-white/12 text-[12px] font-semibold
                           text-white/55 hover:text-white hover:border-purple-500/40
                           transition-all duration-200"
              >
                <FiGithub size={14} />
                GitHub
              </a>
            )}
            {project.demo && (
              <a
                href={project.demo}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl
                           bg-gradient-to-r from-purple-500 to-pink-500
                           text-[12px] font-semibold text-white
                           hover:opacity-88 transition-opacity duration-200"
              >
                <FiExternalLink size={14} />
                Live Demo
              </a>
            )}
          </div>

          <p className="text-[10px] text-white/14 mt-6 text-center">
            <kbd className="px-1.5 py-0.5 rounded bg-white/8 font-mono text-white/20">ESC</kbd>
            {' '}or click outside to close
          </p>
        </div>
      </motion.div>
      </div>
    </>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default function ProjectsPage() {
  const [activeCategory, setActiveCategory] = useState(ALL);
  const [dropdownOpen, setDropdownOpen]     = useState(false);
  const [selected, setSelected]             = useState<Project | null>(null);
  const dropdownRef                         = useRef<HTMLDivElement>(null);

  const categories = [ALL, ...Array.from(new Set(projectsData.map(p => p.category)))];
  const visible    = activeCategory === ALL
    ? projectsData
    : projectsData.filter(p => p.category === activeCategory);

  // ESC closes modal / dropdown
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setSelected(null); setDropdownOpen(false); }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  // Click-outside closes dropdown
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    if (dropdownOpen) document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, [dropdownOpen]);

  // Lock body scroll behind modal
  useEffect(() => {
    document.body.style.overflow = selected ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [selected]);

  return (
    <div className="min-h-dvh flex flex-col bg-bg0 text-white">

      {/* ── Atmosphere ── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 glow-purple" />
        <div className="absolute inset-0 glow-pink" />
      </div>

      {/* ── Ghost word ── */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0">
        <span
          className="absolute right-[-2%] bottom-[2%] font-extrabold text-white/[0.018]
                     leading-none tracking-tighter uppercase"
          style={{ fontSize: 'clamp(5rem, 18vw, 16rem)' }}
        >
          PROJECTS
        </span>
      </div>

      <StatusBar />

      {/* ── Page ── */}
      <main className="relative z-10 flex-1 flex flex-col
                       max-w-5xl mx-auto w-full px-6 sm:px-10 pb-40">

        {/* ── Sticky header ── */}
        <div className="sticky top-0 z-20 pt-10 pb-6
                        bg-gradient-to-b from-[#07000f] via-[#07000f]/98 to-transparent">

          {/* Centered heading + dropdown */}
          <motion.div
            variants={stagger}
            initial="initial"
            animate="animate"
            className="relative flex items-center justify-center mb-5"
          >
            <div className="flex flex-col items-center text-center">
              <motion.p
                variants={fadeUp}
                className="text-[10px] tracking-[0.45em] text-purple-400 uppercase font-medium mb-4"
              >
                What I&apos;ve Built
              </motion.p>
              <motion.h1
                variants={fadeUp}
                className="font-extrabold leading-tight tracking-tight"
                style={{ fontSize: 'clamp(1.8rem, 4vw, 3rem)' }}
              >
                My <span className="text-gradient">Projects.</span>
              </motion.h1>
            </div>

            {/* Dropdown */}
            <motion.div variants={fadeUp} ref={dropdownRef} className="absolute right-0 bottom-0">
              <button
                onClick={() => setDropdownOpen(v => !v)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl glass-effect
                           text-[11px] font-semibold text-white/50 hover:text-white/80
                           hover:border-purple-500/30 transition-all duration-200"
              >
                <span>{activeCategory}</span>
                <FiChevronDown
                  size={11}
                  className={`transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence>
                {dropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 top-full mt-2 w-48 bg-[#0e0018]
                               rounded-2xl border border-white/10 overflow-hidden z-30
                               shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
                  >
                    {categories.map(cat => (
                      <button
                        key={cat}
                        onClick={() => { setActiveCategory(cat); setDropdownOpen(false); }}
                        className={`w-full px-4 py-2.5 text-left text-[11px] font-semibold transition-colors ${
                          activeCategory === cat
                            ? 'text-purple-400 bg-purple-500/10'
                            : 'text-white/40 hover:text-white/70 hover:bg-white/5'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>

          {/* Divider */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="h-px bg-gradient-to-r from-transparent via-purple-500/30 to-transparent"
          />
        </div>

        {/* ── Project grid ── */}
        <motion.div
          key={activeCategory}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-2"
        >
          {visible.map((project, i) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={i}
              onClick={() => setSelected(project)}
            />
          ))}
        </motion.div>

      </main>

      {/* ── Modal ── */}
      <AnimatePresence>
        {selected && (
          <ProjectModal project={selected} onClose={() => setSelected(null)} />
        )}
      </AnimatePresence>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
