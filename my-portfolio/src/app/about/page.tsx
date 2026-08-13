'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { FiDownload } from 'react-icons/fi';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import TickerTape from '@/components/layout/TickerTape';
import Signature from '@/components/about/Signature';
import profileData from '@/data/profile.json';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const COVERAGE_LINE = [
  { label: 'Coverage', value: 'Initiated' },
  { label: 'Rating', value: 'Overweight' },
  { label: 'Sector', value: 'Data / Fullstack' },
];

const BYLINE = 'Vancouver, BC  ·  SFU — Math & CS, Class of 2026  ·  Python / TypeScript';

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0 },
};

const stagger = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.09 } },
};

export default function AboutPage() {
  const reduceMotion = useReducedMotion();

  return (
    <div
      className="h-dvh flex flex-col overflow-hidden text-white"
      style={{ background: 'var(--ll-bg-0)', color: 'var(--ll-fg-0)' }}
    >
      {/* Atmosphere — About has no chart to carry color, so a soft field does it instead */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 ll-atmosphere-bull" />
        <div className="absolute inset-0 ll-atmosphere-amber" />
      </div>

      <StatusBar />
      <TickerTape />

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 md:px-10 pb-40">
        <div className="max-w-3xl mx-auto w-full flex flex-col items-center gap-10 pt-10 md:pt-16">
          {/* Center-stage masthead */}
          <div className="relative w-full flex flex-col items-center text-center">
            <motion.span
              aria-hidden="true"
              className="absolute select-none pointer-events-none font-ledgerDisplay font-semibold whitespace-nowrap"
              style={{
                color: 'var(--ll-bull)',
                opacity: 0.12,
                fontSize: 'clamp(5rem, 20vw, 15rem)',
                top: '-1.2rem',
              }}
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.9 }}
              animate={{ opacity: 0.12, scale: 1 }}
              transition={{ duration: 0.9, ease: EASE_OUT }}
            >
              $DW
            </motion.span>

            <motion.h1
              className="relative font-ledgerDisplay font-semibold leading-none"
              style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(2.5rem, 7vw, 5.5rem)' }}
              initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: reduceMotion ? 0 : 0.25, ease: EASE_OUT }}
            >
              {profileData.name}
            </motion.h1>

            <motion.div
              className="relative mt-6 w-full max-w-md h-px"
              style={{
                background: 'linear-gradient(90deg, transparent 0%, var(--ll-bull) 50%, transparent 100%)',
                transformOrigin: 'center',
              }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.7, delay: reduceMotion ? 0 : 0.55, ease: EASE_OUT }}
            />

            <motion.div
              className="relative mt-4 flex items-center gap-4 md:gap-6 flex-wrap justify-center font-mono text-[10px] md:text-[11px] tracking-[0.1em] uppercase"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : 0.75 }}
            >
              {COVERAGE_LINE.map((item, i) => (
                <span key={item.label} className="flex items-center gap-4 md:gap-6">
                  <span>
                    <span style={{ color: 'var(--ll-fg-4)' }}>{item.label}: </span>
                    {item.label === 'Rating' ? (
                      <span
                        className="inline-block px-2 py-0.5 rounded-sm font-semibold"
                        style={{ background: 'var(--ll-bull)', color: 'var(--ll-bg-0)' }}
                      >
                        {item.value}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--ll-fg-2)' }}>{item.value}</span>
                    )}
                  </span>
                  {i < COVERAGE_LINE.length - 1 && (
                    <span style={{ color: 'var(--ll-amber)' }}>|</span>
                  )}
                </span>
              ))}
            </motion.div>
          </div>

          {/* Investment thesis */}
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="shown"
            className="flex flex-col items-center gap-6 w-full"
          >
            <motion.p
              variants={fadeUp}
              className="text-center leading-relaxed"
              style={{ color: 'var(--ll-fg-1)', fontSize: 'clamp(0.95rem, 1.3vw, 1.05rem)', maxWidth: '62ch' }}
            >
              A Data &amp; Fullstack Engineer who lives between raw data and meaningful
              experience — architecting pipelines, building interfaces, and connecting
              systems that were never meant to talk to each other. A friendly,
              non-nefarious information broker.<sup style={{ color: 'var(--ll-amber)' }}>†</sup>
            </motion.p>

            <motion.blockquote
              variants={fadeUp}
              className="relative font-ledgerDisplay italic text-center leading-snug"
              style={{ color: 'var(--ll-amber)', fontSize: 'clamp(1.5rem, 3.2vw, 2.25rem)', maxWidth: '22ch' }}
            >
              <span aria-hidden="true" style={{ color: 'var(--ll-bull)', opacity: 0.5 }}>&ldquo;</span>
              Fast, intentional, and a little obsessive about the details.
              <span aria-hidden="true" style={{ color: 'var(--ll-bull)', opacity: 0.5 }}>&rdquo;</span>
            </motion.blockquote>

            <motion.p
              variants={fadeUp}
              className="font-mono text-[11px] md:text-xs text-center"
              style={{ color: 'var(--ll-fg-3)' }}
            >
              {BYLINE}
            </motion.p>

            <motion.div variants={fadeUp} className="flex items-center gap-5">
              {profileData.openToWork && (
                <span className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase" style={{ color: 'var(--ll-bull)' }}>
                  <span
                    className="w-1.5 h-1.5 rounded-full status-dot"
                    style={{ background: 'var(--ll-bull)', boxShadow: '0 0 6px var(--ll-bull)' }}
                  />
                  Open to Work
                </span>
              )}
              <a
                href={profileData.resumeUrl}
                download
                className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest uppercase transition-colors duration-150"
                style={{ color: 'var(--ll-fg-2)' }}
              >
                <FiDownload size={11} style={{ color: 'var(--ll-amber)' }} />
                Resume
              </a>
            </motion.div>

            {/* Marginalia — the aside, marked by the † above */}
            <motion.p
              variants={fadeUp}
              className="text-center italic"
              style={{ color: 'var(--ll-fg-4)', fontSize: '11px', maxWidth: '48ch' }}
            >
              † Off the record: when I&apos;m not engineering data flows, I&apos;m deep in anime,
              exploring the city at night, and finding patterns in places others walk past.
              Durarara taught me that every node in the network matters.
            </motion.p>

            {/* Signature sign-off */}
            <motion.div variants={fadeUp} className="flex flex-col items-center gap-1 pt-4">
              <Signature />
              <span className="font-mono text-[9px] tracking-[0.15em] uppercase" style={{ color: 'var(--ll-fg-4)' }}>
                Coverage initiated by Darian Wong
              </span>
            </motion.div>
          </motion.div>
        </div>
      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
