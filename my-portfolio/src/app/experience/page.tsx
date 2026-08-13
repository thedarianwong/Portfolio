'use client';

import { motion, useReducedMotion } from 'framer-motion';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import TickerTape from '@/components/layout/TickerTape';
import TradeRow from '@/components/experience/TradeRow';
import { getExperienceEntries, earliestYear } from '@/lib/experienceData';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const stagger = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.05 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 10 },
  shown: { opacity: 1, y: 0 },
};

export default function ExperiencePage() {
  const reduceMotion = useReducedMotion();
  const entries = getExperienceEntries();
  const sinceYear = earliestYear();

  return (
    <div
      className="h-dvh flex flex-col overflow-hidden text-white"
      style={{ background: 'var(--ll-bg-0)', color: 'var(--ll-fg-0)' }}
    >
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 ll-atmosphere-bull" />
        <div className="absolute inset-0 ll-atmosphere-amber" />
      </div>

      <StatusBar />
      <TickerTape />

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 md:px-10 pb-40 pt-8">
        <div className="max-w-3xl mx-auto w-full flex flex-col gap-8">
          {/* Masthead */}
          <motion.div
            initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <h1
              className="font-ledgerDisplay font-semibold leading-none"
              style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(2rem, 5vw, 3.25rem)' }}
            >
              Execution Log
            </h1>
            <p className="mt-3 font-mono text-xs md:text-sm tracking-[0.1em] uppercase" style={{ color: 'var(--ll-fg-3)' }}>
              {entries.length} positions filled{sinceYear ? ` since ${sinceYear}` : ''}
            </p>
          </motion.div>

          {/* Column labels */}
          <div
            className="hidden md:flex items-center gap-4 px-3 font-mono text-[9px] tracking-widest uppercase"
            style={{ color: 'var(--ll-fg-4)', borderBottom: '1px solid var(--ll-line-dim)', paddingBottom: '8px' }}
          >
            <span>Type / Date</span>
            <span className="ml-auto">Duration</span>
          </div>

          {/* Blotter */}
          <motion.div variants={stagger} initial="hidden" animate="shown" className="flex flex-col">
            {entries.map((entry) => (
              <motion.div key={entry.id} variants={fadeUp}>
                <TradeRow entry={entry} />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
