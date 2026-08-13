'use client';

import { FaGithub, FaLinkedin, FaEnvelope } from 'react-icons/fa';
import type { IconType } from 'react-icons';
import AudioToggle from '@/components/animations/AudioToggle';
import PageNavigator from '@/components/navigations/PageNavigator';
import StatusBar from '@/components/navigations/StatusBar';
import HeroInstrument from '@/components/home/HeroInstrument';
import TickerTape from '@/components/layout/TickerTape';
import WatchlistPanel from '@/components/home/WatchlistPanel';
import Delta from '@/components/icons/Delta';
import socialsData from '@/data/socials.json';

const iconMap: Record<string, IconType> = {
  github:   FaGithub,
  linkedin: FaLinkedin,
  email:    FaEnvelope,
};

const DOSSIER = [
  { label: 'LOC',     value: 'Vancouver, BC' },
  { label: 'STATUS',  value: 'Open to Work' },
  { label: 'STACK',   value: 'Data & Fullstack' },
  { label: 'SIGNAL',  value: 'SFU Class of 2026' },
  { label: 'CHANNEL', value: 'Available for hire' },
];

export default function HomePage() {
  return (
    <div
      className="h-dvh flex flex-col overflow-hidden text-white"
      style={{ color: 'var(--ll-fg-0)' }}
    >
      <StatusBar />
      <TickerTape />

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 md:px-10 pb-40 flex flex-col justify-center gap-6">
        {/* Multi-pane: chart on the left, watchlist pane on the right (Bloomberg-style split) */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
          <HeroInstrument name="DARIAN WONG" role="Data & Fullstack Engineer" dossier={DOSSIER} />
          <WatchlistPanel />
        </div>

        {/* CTA row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl">
          {socialsData.map((social) => {
            const Icon = iconMap[social.icon] ?? FaEnvelope;
            const isEmail = social.id === 'email';
            return (
              <a
                key={social.id}
                href={social.url}
                target={isEmail ? undefined : '_blank'}
                rel="noopener noreferrer"
                data-magnetic
                className="flex items-center justify-between gap-3 rounded-xl ll-glass-effect px-5 py-4
                           transition-[box-shadow,transform] duration-150 ease-out
                           hover:border-[var(--ll-line-acc)] hover:shadow-[var(--ll-glow-bull)]
                           active:scale-[0.97]"
                style={{ color: 'var(--ll-fg-1)' }}
              >
                <span className="flex items-center gap-3">
                  <Icon size={16} style={{ color: 'var(--ll-fg-1)' }} />
                  <span className="font-mono text-xs tracking-[0.12em] uppercase">{social.label}</span>
                </span>
                <Delta direction="up" size={10} style={{ color: 'var(--ll-bull)' }} />
              </a>
            );
          })}
        </div>
      </main>

      <PageNavigator />
      <AudioToggle />
    </div>
  );
}
