'use client';

import { motion } from 'framer-motion';
import { FiDownload, FiMapPin } from 'react-icons/fi';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import profileData from '@/data/profile.json';
import educationData from '@/data/education.json';
import leadershipData from '@/data/leadership.json';

const stagger = {
  animate: { transition: { staggerChildren: 0.07 } },
};

const fadeUp = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

const edu = educationData[0];

export default function AboutPage() {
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
          ABOUT
        </span>
      </div>

      <StatusBar />

      {/* ── Page ── */}
      <main className="relative z-10 flex-1 flex flex-col min-h-0
                       max-w-5xl mx-auto w-full px-6 sm:px-10 pt-10 pb-40 gap-5">

        {/* ── Centered heading ── */}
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
            Get to know me
          </motion.p>
          <motion.h1
            variants={fadeUp}
            className="font-extrabold leading-tight tracking-tight"
            style={{ fontSize: 'clamp(1.8rem, 4vw, 3rem)' }}
          >
            About <span className="text-gradient">Me.</span>
          </motion.h1>
        </motion.div>

        {/* ── Divider ── */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="h-px flex-shrink-0 bg-gradient-to-r from-transparent via-purple-500/30 to-transparent"
        />

        {/* ── Two-zone grid — fills remaining height ── */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[180px_1fr] gap-8 lg:gap-14">

          {/* ── LEFT ── */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center gap-3"
          >
            {/* Glowing circle */}
            <div className="relative flex-shrink-0">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-purple-500 to-pink-500
                              blur-xl opacity-20 scale-110 -z-10" />
              <div className="p-[2px] rounded-full bg-gradient-to-br from-purple-500 to-pink-500">
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0e0018]
                                flex flex-col items-center justify-center gap-1 overflow-hidden">
                  <span className="text-3xl font-extrabold text-white/25">D</span>
                  <span className="text-[7px] tracking-[0.3em] text-white/12 uppercase">Photo</span>
                </div>
              </div>
              <div className="absolute -top-1 -left-1 w-3 h-3 border-t-[1.5px] border-l-[1.5px] border-purple-500/50" />
              <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-[1.5px] border-r-[1.5px] border-purple-500/50" />
            </div>

            {/* Chips */}
            <div className="flex flex-col gap-1.5 w-full">
              {profileData.openToWork && (
                <div className="glass-effect rounded-full px-3 py-1.5 flex items-center gap-2">
                  <span className="relative flex h-1.5 w-1.5 flex-shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-70" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-400" />
                  </span>
                  <span className="text-[10px] text-green-400 font-semibold tracking-wide">Open to Work</span>
                </div>
              )}
              <div className="glass-effect rounded-full px-3 py-1.5 flex items-center gap-2">
                <FiMapPin size={10} className="text-purple-400 flex-shrink-0" />
                <span className="text-[10px] text-white/55">Vancouver, BC</span>
              </div>
              <div className="glass-effect rounded-full px-3 py-1.5 flex items-center gap-2">
                <span className="text-[10px] flex-shrink-0">🎓</span>
                <span className="text-[10px] text-white/55">Class of 2026</span>
              </div>
            </div>

            {/* Resume */}
            <motion.a
              href={profileData.resumeUrl}
              download
              whileHover={{ scale: 1.03, boxShadow: '0 0 18px rgba(168,85,247,0.2)' }}
              whileTap={{ scale: 0.97 }}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-xl
                         border border-white/10 text-[10px] font-semibold tracking-wide text-white/55
                         hover:text-white hover:border-purple-500/40 transition-all duration-200"
            >
              <FiDownload size={10} />
              Resume
            </motion.a>
          </motion.div>

          {/* ── RIGHT ── */}
          <motion.div
            variants={stagger}
            initial="initial"
            animate="animate"
            className="flex flex-col gap-5 min-h-0 overflow-hidden"
          >

            {/* Bio */}
            <motion.div variants={fadeUp} className="relative pl-4 flex-shrink-0">
              <div className="absolute left-0 top-0 bottom-0 w-[1.5px] rounded-full
                              bg-gradient-to-b from-purple-500 via-purple-400/40 to-transparent" />
              <p className="text-[10px] tracking-[0.4em] text-purple-400 uppercase mb-2">Who I Am</p>
              <p className="text-[11px] text-white/55 leading-relaxed">
                {profileData.bio}
              </p>
            </motion.div>

            {/* Divider */}
            <motion.div
              variants={fadeUp}
              className="h-px flex-shrink-0 bg-gradient-to-r from-purple-500/20 via-white/6 to-transparent"
            />

            {/* Education */}
            <motion.div variants={fadeUp} className="relative pl-4 flex-shrink-0">
              <div className="absolute left-0 top-0 bottom-0 w-[1.5px] rounded-full
                              bg-gradient-to-b from-white/25 to-transparent" />
              <p className="text-[10px] tracking-[0.4em] text-purple-400 uppercase mb-2">Education</p>
              {edu && (
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[13px] font-semibold text-white/80 leading-snug">{edu.institution}</p>
                    <p className="text-[11px] text-white/55 mt-0.5">{edu.degree} · {edu.field}</p>
                  </div>
                  <p className="text-[10px] text-white/30 whitespace-nowrap font-mono pt-0.5 flex-shrink-0">
                    {edu.startDate} – {edu.endDate}
                  </p>
                </div>
              )}
            </motion.div>

            {/* Divider */}
            <motion.div
              variants={fadeUp}
              className="h-px flex-shrink-0 bg-gradient-to-r from-purple-500/20 via-white/6 to-transparent"
            />

            {/* Leadership */}
            <motion.div variants={fadeUp} className="relative pl-4 flex-shrink-0">
              <div className="absolute left-0 top-0 bottom-0 w-[1.5px] rounded-full
                              bg-gradient-to-b from-pink-500 via-pink-400/30 to-transparent" />
              <p className="text-[10px] tracking-[0.4em] text-purple-400 uppercase mb-3">Leadership</p>
              <div className="flex flex-col gap-3">
                {leadershipData.map((item, i) => (
                  <div key={item.id}>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[13px] font-semibold text-white/80 leading-snug">{item.role}</p>
                        <p className="text-[11px] text-purple-400 mt-0.5">{item.org}</p>
                      </div>
                      <p className="text-[10px] text-white/30 whitespace-nowrap font-mono pt-0.5 flex-shrink-0">
                        {item.dates}
                      </p>
                    </div>
                    <p className="text-[11px] text-white/55 leading-relaxed mt-1">{item.detail}</p>
                    {i < leadershipData.length - 1 && (
                      <div className="mt-3 h-px bg-white/[0.04]" />
                    )}
                  </div>
                ))}
              </div>
            </motion.div>

          </motion.div>
        </div>
      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
