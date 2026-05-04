'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SiPython, SiTypescript, SiJavascript, SiCplusplus, SiPostgresql,
  SiPandas, SiNumpy, SiTableau, SiScikitlearn, SiStreamlit, SiSnowflake, SiMetabase,
  SiReact, SiNextdotjs, SiFirebase, SiSupabase, SiNodedotjs, SiExpress, SiFlutter,
  SiGit, SiDocker, SiApacheairflow, SiDbt, SiAmazonwebservices, SiGitlab, SiFigma, SiApachespark,
} from 'react-icons/si';
import { FiX, FiChevronDown, FiCode, FiBarChart2, FiCloud } from 'react-icons/fi';
import type { IconType } from 'react-icons';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import skillsData from '@/data/skills.json';

interface IconConfig { icon: IconType; color: string }

const iconConfig: Record<string, IconConfig> = {
  python:     { icon: SiPython,            color: '#3776AB' },
  typescript: { icon: SiTypescript,        color: '#3178C6' },
  javascript: { icon: SiJavascript,        color: '#F7DF1E' },
  sql:        { icon: SiPostgresql,        color: '#336791' },
  java:       { icon: FiCode,             color: '#ED8B00' },
  cpp:        { icon: SiCplusplus,        color: '#659AD2' },
  pandas:     { icon: SiPandas,           color: '#E0A0C8' },
  powerbi:    { icon: FiBarChart2,        color: '#F2C811' },
  tableau:    { icon: SiTableau,          color: '#E97627' },
  numpy:      { icon: SiNumpy,            color: '#4DABCF' },
  sklearn:    { icon: SiScikitlearn,      color: '#F7931E' },
  streamlit:  { icon: SiStreamlit,        color: '#FF4B4B' },
  snowflake:  { icon: SiSnowflake,        color: '#29B5E8' },
  metabase:   { icon: SiMetabase,         color: '#509EE3' },
  react:      { icon: SiReact,            color: '#61DAFB' },
  nextjs:     { icon: SiNextdotjs,        color: '#FFFFFF' },
  firebase:   { icon: SiFirebase,         color: '#FFCA28' },
  supabase:   { icon: SiSupabase,         color: '#3ECF8E' },
  nodejs:     { icon: SiNodedotjs,        color: '#5FA04E' },
  express:    { icon: SiExpress,          color: '#CCCCCC' },
  flutter:    { icon: SiFlutter,          color: '#54C5F8' },
  git:        { icon: SiGit,             color: '#F05032' },
  docker:     { icon: SiDocker,          color: '#2496ED' },
  adf:        { icon: FiCloud,           color: '#0078D4' },
  airflow:    { icon: SiApacheairflow,    color: '#017CEE' },
  dbt:        { icon: SiDbt,             color: '#FF694B' },
  aws:        { icon: SiAmazonwebservices, color: '#FF9900' },
  azure:      { icon: FiCloud,           color: '#0089D6' },
  postgresql: { icon: SiPostgresql,       color: '#336791' },
  gitlab:     { icon: SiGitlab,          color: '#FC6D26' },
  spark:      { icon: SiApachespark,     color: '#E25A1C' },
  figma:      { icon: SiFigma,           color: '#F24E1E' },
};

const proficiency = {
  beginner:     { label: 'Beginner',     level: 1, color: 'bg-white/25' },
  intermediate: { label: 'Intermediate', level: 2, color: 'bg-purple-400' },
  advanced:     { label: 'Advanced',     level: 3, color: 'bg-gradient-to-r from-purple-500 to-pink-500' },
} as const;

type ProficiencyKey = keyof typeof proficiency;

interface Skill {
  name: string;
  icon: string;
  proficiency: ProficiencyKey;
  description: string;
  years: number;
}

const ALL = 'All';

// ── SkillCard — switches to spring transition after entry so hover-exit is instant ──
function SkillCard({
  skill, i, onClick,
}: {
  skill: Skill;
  i: number;
  onClick: () => void;
}) {
  const [entered, setEntered] = useState(false);
  const cfg  = iconConfig[skill.icon];
  const prof = proficiency[skill.proficiency];

  useEffect(() => {
    // Mark as entered after this card's entry animation would finish
    const ms = i * 28 + 420;
    const t  = setTimeout(() => setEntered(true), ms);
    return () => clearTimeout(t);
  }, [i]);

  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.82, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={
        entered
          ? { type: 'spring', stiffness: 380, damping: 28 }
          : { duration: 0.38, delay: i * 0.028, ease: [0.22, 1, 0.36, 1] }
      }
      whileHover={{
        scale: 1.07,
        y: -4,
        transition: { type: 'spring', stiffness: 400, damping: 24, mass: 0.7 },
      }}
      whileTap={{
        scale: 0.94,
        transition: { type: 'spring', stiffness: 420, damping: 30 },
      }}
      onClick={onClick}
      className="group relative flex flex-col items-center justify-center gap-1.5
                 h-[68px] sm:h-[76px] rounded-xl glass-effect
                 px-1 overflow-hidden cursor-pointer
                 hover:border-purple-500/35
                 hover:shadow-[0_0_20px_rgba(168,85,247,0.15)]"
      style={{ WebkitTapHighlightColor: 'transparent' }}
    >
      {/* Hover glow */}
      <div className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100
                      bg-gradient-to-br from-purple-500/8 to-pink-500/6
                      transition-opacity duration-300" />

      {/* Proficiency dot */}
      <div className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${prof.color}`} />

      {/* Icon */}
      <div className="relative z-10 flex items-center justify-center flex-shrink-0">
        {cfg
          ? <cfg.icon size={20} color={cfg.color} />
          : <span className="text-sm font-extrabold text-white/40">{skill.name[0]}</span>
        }
      </div>

      {/* Label */}
      <span className="text-[8px] font-semibold text-white/45
                       group-hover:text-white/80 transition-colors duration-200
                       text-center leading-tight relative z-10 w-full px-1 line-clamp-2">
        {skill.name}
      </span>
    </motion.button>
  );
}

const stagger = {
  animate: { transition: { staggerChildren: 0.06 } },
};

const fadeUp = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

export default function SkillsPage() {
  const [activeCategory, setActiveCategory] = useState(ALL);
  const [selected, setSelected]             = useState<Skill | null>(null);
  const [dropdownOpen, setDropdownOpen]     = useState(false);
  const dropdownRef                         = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setSelected(null); setDropdownOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    if (dropdownOpen) document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [dropdownOpen]);

  const categories = [ALL, ...skillsData.map(c => c.category)];

  const visibleSkills: Skill[] =
    activeCategory === ALL
      ? skillsData.flatMap(c => c.items as Skill[])
      : (skillsData.find(c => c.category === activeCategory)?.items as Skill[]) ?? [];

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-bg0 text-white">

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
          SKILLS
        </span>
      </div>

      <StatusBar />

      {/* ── Page ── */}
      <main className="relative z-10 flex-1 flex flex-col min-h-0
                       max-w-5xl mx-auto w-full px-6 sm:px-10 pt-10 pb-40 gap-5">

        {/* ── Header ── */}
        <motion.div
          variants={stagger}
          initial="initial"
          animate="animate"
          className="relative flex items-center justify-center flex-shrink-0"
        >
          <div className="flex flex-col items-center text-center">
            <motion.p
              variants={fadeUp}
              className="text-[10px] tracking-[0.45em] text-purple-400 uppercase font-medium mb-4"
            >
              My Arsenal
            </motion.p>
            <motion.h1
              variants={fadeUp}
              className="font-extrabold leading-tight tracking-tight"
              style={{ fontSize: 'clamp(1.8rem, 4vw, 3rem)' }}
            >
              Skills &amp; <span className="text-gradient">Tools.</span>
            </motion.h1>
          </div>

          {/* Category dropdown */}
          <motion.div
            variants={fadeUp}
            ref={dropdownRef}
            className="absolute right-0 bottom-0"
          >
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
                  className="absolute right-0 top-full mt-2 w-48 glass-effect rounded-2xl
                             border border-white/10 overflow-hidden z-20"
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

        {/* ── Divider ── */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="h-px flex-shrink-0 bg-gradient-to-r from-transparent via-purple-500/30 to-transparent"
        />

        {/* ── Skill grid ── */}
        <motion.div
          key={activeCategory}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain
                     grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8
                     gap-2 content-start
                     pt-2 pb-2 px-2
                     [&::-webkit-scrollbar]:w-[3px]
                     [&::-webkit-scrollbar-track]:bg-transparent
                     [&::-webkit-scrollbar-thumb]:bg-purple-500/20
                     [&::-webkit-scrollbar-thumb]:rounded-full"
        >
          {visibleSkills.map((skill, i) => (
            <SkillCard
              key={skill.name}
              skill={skill}
              i={i}
              onClick={() => setSelected(skill)}
            />
          ))}
        </motion.div>

        {/* ── Legend ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="flex items-center gap-4 sm:gap-5 flex-shrink-0"
        >
          {Object.entries(proficiency).map(([, val]) => (
            <div key={val.label} className="flex items-center gap-1.5 sm:gap-2">
              <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${val.color}`} />
              <span className="text-[9px] sm:text-[10px] text-white/25 tracking-wide">{val.label}</span>
            </div>
          ))}
        </motion.div>

      </main>

      {/* ── Modal ── */}
      <AnimatePresence>
        {selected && (() => {
          const cfg = iconConfig[selected.icon];
          const prof = proficiency[selected.proficiency];
          return (
            <>
              <motion.div
                key="backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setSelected(null)}
                className="fixed inset-0 bg-black/85 backdrop-blur-md z-[60]"
              />

              <div className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-none px-4">
                <motion.div
                  key="modal"
                  initial={{ opacity: 0, scale: 0.86, y: 28 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, y: 16 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 26, mass: 0.9 }}
                  className="w-full max-w-[500px] pointer-events-auto"
                >
                  <div className="bg-[#0e0018] rounded-3xl overflow-hidden border border-white/10
                                  shadow-[0_0_80px_rgba(168,85,247,0.22)]">

                    {/* ── Top: icon + title centered ── */}
                    <div className="relative flex flex-col items-center text-center pt-10 pb-7 px-8
                                    bg-gradient-to-b from-purple-950/60 via-violet-950/30 to-transparent">

                      {/* Subtle grid texture */}
                      <div className="absolute inset-0 opacity-[0.05]" style={{
                        backgroundImage: 'linear-gradient(rgba(168,85,247,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.6) 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                      }} />

                      {/* Close */}
                      <button
                        onClick={() => setSelected(null)}
                        className="absolute top-4 right-4 p-2 rounded-full bg-black/40 backdrop-blur-sm
                                   text-white/40 hover:text-white hover:bg-black/60 transition-colors z-10"
                      >
                        <FiX size={13} />
                      </button>

                      {/* Icon tile */}
                      <motion.div
                        initial={{ scale: 0.55, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 340, damping: 24, delay: 0.05 }}
                        className="relative z-10 p-[2px] rounded-3xl bg-gradient-to-br from-purple-500 to-pink-500 mb-5"
                      >
                        <div className="w-[88px] h-[88px] rounded-[22px] bg-[#0e0018] flex items-center justify-center">
                          {cfg
                            ? <cfg.icon size={40} color={cfg.color} />
                            : <span className="text-3xl font-extrabold" style={{ color: '#a855f7' }}>{selected.name[0]}</span>
                          }
                        </div>
                      </motion.div>

                      {/* Name */}
                      <motion.h2
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                        className="text-2xl font-extrabold text-white leading-tight relative z-10"
                      >
                        {selected.name}
                      </motion.h2>

                      {/* Years */}
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.4, delay: 0.15 }}
                        className="text-[11px] text-white/35 mt-1.5 font-mono relative z-10 tracking-wide"
                      >
                        {selected.years} {selected.years === 1 ? 'year' : 'years'} of experience
                      </motion.p>
                    </div>

                    {/* ── Divider ── */}
                    <div className="h-px bg-gradient-to-r from-transparent via-purple-500/25 to-transparent" />

                    {/* ── Content ── */}
                    <div className="px-8 pb-7 pt-6">

                      {/* XP bar */}
                      <div className="mb-6">
                        <div className="flex items-center justify-between mb-2.5">
                          <span className="text-[10px] tracking-[0.35em] text-white/25 uppercase">Proficiency</span>
                          <span className="text-[10px] font-semibold text-purple-400">{prof.label}</span>
                        </div>
                        <div className="flex gap-2">
                          {[1, 2, 3].map(seg => (
                            <motion.div
                              key={seg}
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{ duration: 0.45, delay: 0.18 + seg * 0.09, ease: [0.22, 1, 0.36, 1] }}
                              style={{ originX: 0 }}
                              className={`h-1.5 flex-1 rounded-full ${seg <= prof.level ? prof.color : 'bg-white/8'}`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="h-px bg-gradient-to-r from-purple-500/20 via-purple-500/10 to-transparent mb-6" />

                      {/* Description */}
                      <p className="text-[13px] text-white/55 leading-relaxed">
                        {selected.description}
                      </p>

                      {/* ESC hint */}
                      <p className="text-[10px] text-white/15 mt-6 text-center">
                        <kbd className="px-1.5 py-0.5 rounded bg-white/8 font-mono text-white/20">ESC</kbd>
                        {' '}or click outside to close
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </>
          );
        })()}
      </AnimatePresence>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
