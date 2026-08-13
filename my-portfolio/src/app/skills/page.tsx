'use client';

import { motion, useReducedMotion } from 'framer-motion';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import TickerTape from '@/components/layout/TickerTape';
import TickerRow from '@/components/skills/TickerRow';
import Delta from '@/components/icons/Delta';
import { getAllMarketItems, getMarketSectors } from '@/lib/marketData';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

const stagger = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.06 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 10 },
  shown: { opacity: 1, y: 0 },
};

export default function SkillsPage() {
  const reduceMotion = useReducedMotion();
  const sectors = getMarketSectors();
  const totalCount = getAllMarketItems().length;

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
              Market Screener
            </h1>
            <p className="mt-3 font-mono text-xs md:text-sm tracking-[0.1em] uppercase" style={{ color: 'var(--ll-fg-3)' }}>
              {totalCount} instruments tracked across {sectors.length} sectors
            </p>
          </motion.div>

          {/* Column labels */}
          <div
            className="hidden md:flex items-center gap-4 px-3 font-mono text-[9px] tracking-widest uppercase"
            style={{ color: 'var(--ll-fg-4)', borderBottom: '1px solid var(--ll-line-dim)', paddingBottom: '8px' }}
          >
            <span className="w-4" />
            <span className="w-12">Symbol</span>
            <span className="flex-1">Instrument</span>
            <span className="w-16">Trend</span>
            <span className="w-16 text-right">Price</span>
            <span className="w-16 text-right">Chg</span>
          </div>

          {/* Sector-grouped listings */}
          {sectors.map((sector, sIdx) => (
            <motion.section
              key={sector.sector}
              variants={stagger}
              initial="hidden"
              whileInView="shown"
              viewport={{ once: true, margin: '-60px' }}
              className="flex flex-col"
            >
              <motion.div
                variants={fadeUp}
                className="flex items-center justify-between px-3 pb-2 mb-1"
                style={{ borderBottom: '1px solid var(--ll-line)' }}
              >
                <span className="font-mono text-[11px] tracking-[0.15em] uppercase" style={{ color: 'var(--ll-fg-1)' }}>
                  {sector.sector}
                </span>
                <span
                  className="flex items-center gap-1.5 font-mono text-[11px]"
                  style={{ color: sector.indexChange.positive ? 'var(--ll-bull)' : 'var(--ll-bear)' }}
                >
                  <Delta direction={sector.indexChange.positive ? 'up' : 'down'} size={8} />
                  Sector index {sector.indexChange.value}
                </span>
              </motion.div>

              {sector.items.map((item, i) => (
                <motion.div key={item.symbol} variants={fadeUp}>
                  <TickerRow item={item} seed={sIdx * 10 + i} />
                </motion.div>
              ))}
            </motion.section>
          ))}
        </div>
      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
