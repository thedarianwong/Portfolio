'use client';

import { motion } from 'framer-motion';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import experienceData from '@/data/experience.json';

const stagger = {
  animate: { transition: { staggerChildren: 0.08 } },
};

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } },
};

function ExperienceCard({
  exp,
  index,
  direction,
}: {
  exp: typeof experienceData[number];
  index: number;
  direction: 'left' | 'right';
}) {
  const num = String(index + 1).padStart(2, '0');

  return (
    <motion.div
      initial={{ opacity: 0, x: direction === 'left' ? -28 : 28 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.7, delay: 0.4 + index * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="relative h-full"
    >
      {/* Cyberpunk corner brackets */}
      <div className="absolute -top-1.5 -left-1.5 w-4 h-4 border-t border-l border-purple-500/35 pointer-events-none z-10" />
      <div className="absolute -bottom-1.5 -right-1.5 w-4 h-4 border-b border-r border-purple-500/35 pointer-events-none z-10" />

      <div
        className="glass-effect rounded-3xl p-7 border border-white/8 relative overflow-hidden h-full
                   hover:border-purple-500/20 hover:shadow-[0_0_35px_rgba(168,85,247,0.09)]
                   transition-all duration-300 group"
      >
        {/* Hover glow */}
        <div
          className="absolute inset-0 bg-gradient-to-br from-purple-500/0 to-pink-500/0
                     group-hover:from-purple-500/5 group-hover:to-pink-500/4
                     transition-all duration-300 rounded-3xl pointer-events-none"
        />

        {/* Ghost number */}
        <span
          className="absolute top-4 right-6 font-extrabold text-white/[0.045] leading-none select-none pointer-events-none"
          style={{ fontSize: 'clamp(3.5rem, 7vw, 6rem)' }}
        >
          {num}
        </span>

        {/* Type badge */}
        <p className="text-[9px] tracking-[0.4em] text-purple-400/70 uppercase mb-4 relative z-10">
          {exp.type}
        </p>

        {/* Company */}
        <h2 className="text-xl font-extrabold text-white leading-tight mb-1.5 relative z-10">
          {exp.company}
        </h2>

        {/* Role — gradient */}
        <p className="text-sm font-semibold text-gradient mb-3 relative z-10">
          {exp.role}
        </p>

        {/* Meta — dates · location */}
        <p className="text-[10px] text-white/25 font-mono mb-6 relative z-10 tracking-wide">
          {exp.startDate}&nbsp;–&nbsp;{exp.endDate}
          <span className="mx-2 text-white/12">·</span>
          {exp.location}
        </p>

        {/* Section divider */}
        <div className="h-px bg-gradient-to-r from-purple-500/25 via-purple-500/10 to-transparent mb-5" />

        {/* Bullets */}
        <ul className="flex flex-col gap-3 relative z-10">
          {exp.description.map((bullet, i) => (
            <li key={i} className="flex gap-3 text-[13px] text-white/45 leading-relaxed">
              <span className="w-1 h-1 rounded-full bg-purple-400/55 flex-shrink-0 mt-[0.42rem]" />
              {bullet}
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

export default function ExperiencePage() {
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
          WORK
        </span>
      </div>

      <StatusBar />

      {/* ── Page ── */}
      <main
        className="relative z-10 flex-1 flex flex-col min-h-0
                   max-w-5xl mx-auto w-full px-6 sm:px-10 pt-10 pb-40 gap-5"
      >

        {/* ── Centered heading — same pattern as About & Skills ── */}
        <motion.div
          variants={stagger}
          initial="initial"
          animate="animate"
          className="flex flex-col items-center text-center flex-shrink-0"
        >
          <motion.p
            variants={fadeUp}
            className="text-[10px] tracking-[0.45em] text-purple-400 uppercase font-medium mb-4"
          >
            Where I&apos;ve Been
          </motion.p>
          <motion.h1
            variants={fadeUp}
            className="font-extrabold leading-tight tracking-tight"
            style={{ fontSize: 'clamp(1.8rem, 4vw, 3rem)' }}
          >
            My <span className="text-gradient">Experience.</span>
          </motion.h1>
        </motion.div>

        {/* ── Divider ── */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="h-px flex-shrink-0 bg-gradient-to-r from-transparent via-purple-500/30 to-transparent"
        />

        {/* ── Timeline ── */}
        <div className="flex-1 min-h-0 flex items-center">
          <div className="w-full grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-8 lg:gap-0 items-stretch">

            {/* Card 1 — most recent */}
            <ExperienceCard exp={experienceData[0]} index={0} direction="left" />

            {/* ── Center connector — desktop only ── */}
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="hidden lg:flex items-center justify-center self-center px-6"
            >
              <div className="flex flex-row items-center gap-1.5">
                {/* Pink dot — newer */}
                <div className="w-2.5 h-2.5 rounded-full bg-pink-500 shadow-[0_0_12px_rgba(236,72,153,0.75)] flex-shrink-0" />
                {/* Gradient line */}
                <div className="w-12 h-px bg-gradient-to-r from-pink-500/55 to-purple-400/55" />
                {/* Purple dot — older */}
                <div className="w-2.5 h-2.5 rounded-full bg-purple-400 shadow-[0_0_12px_rgba(192,132,252,0.75)] flex-shrink-0" />
              </div>
            </motion.div>

            {/* Card 2 — older */}
            <ExperienceCard exp={experienceData[1]} index={1} direction="right" />

          </div>
        </div>

      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
