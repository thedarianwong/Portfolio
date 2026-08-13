'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { FiDownload } from 'react-icons/fi';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import TickerTape from '@/components/layout/TickerTape';
import Panel from '@/components/ui/Panel';
import Signature from '@/components/about/Signature';
import profileData from '@/data/profile.json';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const FUND_FACTS = [
  { label: 'LOC',  value: 'Vancouver, BC' },
  { label: 'EDU',  value: 'SFU — Math & CS' },
  { label: 'CLASS', value: '2026' },
  { label: 'PRG',  value: 'Python · TypeScript' },
];

const TRACK_RECORD = [
  { value: '3+',  label: 'YRS TRACK RECORD' },
  { value: '20+', label: 'POSITIONS CLOSED' },
  { value: '∞',   label: 'ALPHA' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0 },
};

const stagger = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.07 } },
};

export default function AboutPage() {
  const reduceMotion = useReducedMotion();

  return (
    <div
      className="h-dvh flex flex-col overflow-hidden text-white"
      style={{ background: 'var(--ll-bg-0)', color: 'var(--ll-fg-0)' }}
    >
      <StatusBar />
      <TickerTape />

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 md:px-10 pb-40 pt-8">
        <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">
          {/* Stamp + masthead */}
          <motion.div
            initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="flex flex-col gap-3"
          >
            <div
              className="self-start font-mono text-[9px] tracking-[0.2em] uppercase px-2.5 py-1 -rotate-2"
              style={{ border: '1px solid var(--ll-amber)', color: 'var(--ll-amber)' }}
            >
              Confidential · Prospectus · For Recruiter Eyes Only
            </div>
            <h1
              className="font-ledgerDisplay font-semibold leading-none"
              style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(2rem, 5.5vw, 3.75rem)' }}
            >
              {profileData.name}
            </h1>
            <p className="font-mono text-xs md:text-sm tracking-[0.1em] uppercase" style={{ color: 'var(--ll-fg-2)' }}>
              {profileData.tagline} · Manager Profile
            </p>
          </motion.div>

          <div style={{ borderTop: '1px solid var(--ll-line-dim)' }} />

          {/* Two-column layout */}
          <div className="flex flex-col md:flex-row gap-8 md:gap-10">
            {/* LEFT — photo, status, fund facts, resume */}
            <motion.div
              variants={stagger}
              initial="hidden"
              animate="shown"
              className="flex flex-col gap-4 md:w-[240px] flex-shrink-0"
            >
              <motion.div variants={fadeUp} className="relative hidden md:block">
                <div
                  className="w-full aspect-[3/4] flex items-center justify-center relative"
                  style={{ background: 'var(--ll-bg-1)', border: '1px solid var(--ll-line-dim)' }}
                >
                  <span className="absolute top-3 left-3 w-4 h-4 border-t border-l" style={{ borderColor: 'var(--ll-fg-3)' }} />
                  <span className="absolute top-3 right-3 w-4 h-4 border-t border-r" style={{ borderColor: 'var(--ll-fg-3)' }} />
                  <span className="absolute bottom-3 left-3 w-4 h-4 border-b border-l" style={{ borderColor: 'var(--ll-fg-3)' }} />
                  <span className="absolute bottom-3 right-3 w-4 h-4 border-b border-r" style={{ borderColor: 'var(--ll-fg-3)' }} />
                  <span className="font-mono text-[11px] tracking-[0.25em]" style={{ color: 'var(--ll-fg-4)' }}>
                    [ PHOTO ]
                  </span>
                </div>
              </motion.div>

              {profileData.openToWork && (
                <motion.div
                  variants={fadeUp}
                  className="inline-flex items-center gap-2 px-3 py-1.5 self-start"
                  style={{ border: '1px solid var(--ll-line-dim)' }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full status-dot"
                    style={{ background: 'var(--ll-bull)', boxShadow: '0 0 6px var(--ll-bull)' }}
                  />
                  <span className="text-[10px] font-mono tracking-widest uppercase" style={{ color: 'var(--ll-bull)' }}>
                    Open to Work
                  </span>
                </motion.div>
              )}

              <motion.div variants={fadeUp}>
                <Panel title="Fund Facts">
                  {FUND_FACTS.map((row, i) => (
                    <div
                      key={row.label}
                      className={`flex items-baseline justify-between gap-2 px-3 py-2 ${i % 2 === 0 ? 'bg-[var(--ll-bg-1)]' : ''}`}
                    >
                      <span className="font-mono text-[9px] tracking-widest uppercase" style={{ color: 'var(--ll-amber)' }}>
                        {row.label}
                      </span>
                      <span className="font-mono text-[11px] text-right" style={{ color: 'var(--ll-fg-1)' }}>
                        {row.value}
                      </span>
                    </div>
                  ))}
                </Panel>
              </motion.div>

              <motion.div variants={fadeUp}>
                <a
                  href={profileData.resumeUrl}
                  download
                  className="inline-flex items-center gap-2 px-4 py-2.5 w-full justify-center ll-glass-effect
                             font-mono text-[10px] tracking-widest uppercase
                             transition-[box-shadow,transform] duration-150 ease-out
                             hover:shadow-[var(--ll-glow-bull)] active:scale-[0.97]"
                  style={{ color: 'var(--ll-fg-1)' }}
                >
                  <FiDownload size={11} style={{ color: 'var(--ll-bull)' }} />
                  Resume
                </a>
              </motion.div>
            </motion.div>

            {/* RIGHT — letter, philosophy, track record, signature */}
            <motion.div
              variants={stagger}
              initial="hidden"
              animate="shown"
              className="flex flex-col gap-5 flex-1 min-w-0"
            >
              <motion.div variants={fadeUp} className="flex flex-col gap-4">
                <p className="text-[15px] leading-relaxed" style={{ color: 'var(--ll-fg-1)' }}>
                  I&apos;m a Data &amp; Fullstack Engineer who lives between raw data and
                  meaningful experience. I architect pipelines, build interfaces, and connect
                  systems that were never meant to talk to each other — a friendly, non-nefarious
                  information broker.
                </p>

                <blockquote
                  className="font-ledgerDisplay italic leading-snug pl-4"
                  style={{
                    color: 'var(--ll-fg-0)',
                    fontSize: 'clamp(1.1rem, 2.2vw, 1.5rem)',
                    borderLeft: '2px solid var(--ll-amber)',
                  }}
                >
                  &ldquo;Fast, intentional, and a little obsessive about the details.&rdquo;
                </blockquote>
              </motion.div>

              <motion.aside
                variants={fadeUp}
                className="text-xs italic pl-3"
                style={{ color: 'var(--ll-fg-3)', borderLeft: '1px solid var(--ll-line-dim)' }}
              >
                Off the record: when I&apos;m not engineering data flows, I&apos;m deep in anime,
                exploring the city at night, and finding patterns in places others walk past.
                Durarara taught me that every node in the network matters.
              </motion.aside>

              {/* Track record stats */}
              <motion.div
                variants={fadeUp}
                className="flex items-center gap-0 pt-4 flex-wrap"
                style={{ borderTop: '1px solid var(--ll-line-dim)' }}
              >
                {TRACK_RECORD.map((stat, i) => (
                  <div key={stat.label} className="flex items-center">
                    <div className="flex flex-col gap-0.5 pr-8">
                      <span
                        className="font-ledgerDisplay font-semibold leading-none"
                        style={{ color: 'var(--ll-fg-0)', fontSize: 'clamp(1.6rem, 3.6vw, 2.2rem)' }}
                      >
                        {stat.value}
                      </span>
                      <span className="font-mono text-[9px] tracking-widest uppercase" style={{ color: 'var(--ll-fg-3)' }}>
                        {stat.label}
                      </span>
                    </div>
                    {i < TRACK_RECORD.length - 1 && (
                      <div className="h-8 w-px mr-8 flex-shrink-0" style={{ background: 'var(--ll-line-dim)' }} />
                    )}
                  </div>
                ))}
              </motion.div>

              {/* Signature */}
              <motion.div variants={fadeUp} className="flex flex-col gap-1 pt-2">
                <Signature />
                <span className="font-mono text-[9px] tracking-[0.15em] uppercase" style={{ color: 'var(--ll-fg-4)' }}>
                  Authorized — Darian Wong, Manager
                </span>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
