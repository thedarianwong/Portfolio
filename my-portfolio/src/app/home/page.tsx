'use client';

import { motion } from 'framer-motion';
import { FaGithub, FaLinkedin, FaEnvelope, FaFacebook } from 'react-icons/fa';
import type { IconType } from 'react-icons';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import profileData from '@/data/profile.json';
import socialsData from '@/data/socials.json';

const iconMap: Record<string, IconType> = {
  github:   FaGithub,
  linkedin: FaLinkedin,
  email:    FaEnvelope,
  facebook: FaFacebook,
};

const stagger = {
  animate: { transition: { staggerChildren: 0.1 } },
};

const fadeUp = {
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } },
};

const [firstName, ...rest] = profileData.name.split(' ');
const lastName = rest.join(' ');

export default function HomePage() {
  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-bg0 text-white">

      {/* ── Atmosphere orbs ── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 glow-purple" />
        <div className="absolute inset-0 glow-pink" />
      </div>

      {/* ── Decorative ghost word ── */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0">
        <span
          className="absolute right-[-2%] bottom-[2%] font-extrabold text-white/[0.018]
                     leading-none tracking-tighter uppercase"
          style={{ fontSize: 'clamp(5rem, 18vw, 16rem)' }}
        >
          HOME
        </span>
      </div>

      <StatusBar />

      {/* ── Main content ── */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center min-h-0
                       max-w-5xl mx-auto w-full px-6 sm:px-12 pb-40 overflow-y-auto">

        <motion.div
          variants={stagger}
          initial="initial"
          animate="animate"
          className="flex flex-col items-center text-center w-full"
        >
          {/* Eyebrow */}
          <motion.p variants={fadeUp} className="text-[10px] tracking-[0.45em] text-white/30 uppercase font-medium mb-10">
            Portfolio
          </motion.p>

          {/* Name — first line white, second line gradient */}
          <motion.h1
            variants={fadeUp}
            className="font-extrabold leading-[0.88] tracking-tight text-white"
            style={{ fontSize: 'clamp(3.8rem, 10.5vw, 9rem)' }}
          >
            {firstName}
          </motion.h1>
          <motion.h1
            variants={fadeUp}
            className="font-extrabold leading-[0.88] tracking-tight text-gradient mb-8"
            style={{ fontSize: 'clamp(3.8rem, 10.5vw, 9rem)' }}
          >
            {lastName}.
          </motion.h1>

          {/* Tagline */}
          <motion.p
            variants={fadeUp}
            className="text-sm sm:text-base text-white/38 font-medium tracking-[0.1em] uppercase mb-12"
          >
            {profileData.tagline}
          </motion.p>

          {/* Divider */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.9, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="h-px w-full max-w-xs bg-gradient-to-r from-transparent via-purple-500/30 to-transparent mb-10"
          />

          {/* Social links */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="flex flex-wrap justify-center gap-2.5"
          >
          {socialsData.map((social) => {
            const Icon = iconMap[social.icon] ?? FaEnvelope;
            const isEmail = social.id === 'email';
            return (
              <motion.a
                key={social.id}
                href={social.url}
                target={isEmail ? undefined : '_blank'}
                rel="noopener noreferrer"
                whileHover={{ y: -3, scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                className="group flex items-center gap-2 px-4 py-2.5 rounded-full glass-effect
                           text-[11px] font-semibold tracking-[0.06em] text-white/45
                           hover:text-white hover:border-purple-500/30
                           hover:shadow-[0_0_18px_rgba(168,85,247,0.12)]
                           transition-all duration-200"
              >
                <Icon
                  size={13}
                  className="text-white/35 group-hover:text-purple-400 transition-colors"
                />
                {social.label}
              </motion.a>
            );
          })}
          </motion.div>
        </motion.div>

      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
