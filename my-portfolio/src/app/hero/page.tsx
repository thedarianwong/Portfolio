'use client';

import { useCallback, useEffect, useState } from 'react';
import HeroBackdrop, { type HeroMeter } from '@/components/hero/HeroBackdrop';
import HeroTopbar from '@/components/hero/HeroTopbar';
import HeroAct from '@/components/hero/terminal/HeroAct';
import TickerTape from '@/components/hero/terminal/TickerTape';
import {
  ContactAct,
  ExperienceAct,
  LeadershipAct,
  ProfileAct,
  ProjectsAct,
  SkillsAct,
} from '@/components/hero/terminal/ActSections';
import { ACTS } from '@/lib/hero/acts';
import { THEME_KEY, resolveTheme, type AdTheme } from '@/lib/hero/theme';

export default function HeroPage() {
  const [theme, setTheme] = useState<AdTheme>('dark');
  const [meter, setMeter] = useState<HeroMeter | null>(null);

  // Resolved after mount so SSR output stays stable and there is no
  // hydration mismatch on the theme attribute.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_KEY);
    } catch {
      stored = null;
    }
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    // A terminal defaults to dark; the toggle is there for people who want paper.
    setTheme(resolveTheme(stored, prefersDark || stored === null));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    return () => document.documentElement.removeAttribute('data-theme');
  }, [theme]);

  const changeTheme = (next: AdTheme) => {
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* private browsing -- in-memory only */
    }
  };

  const onMeter = useCallback((m: HeroMeter) => setMeter(m), []);

  return (
    <div className="relative min-h-screen bg-[var(--t-bg)]">
      <HeroBackdrop theme={theme} onMeter={onMeter} />

      {/* Opaque, or content scrolls visibly through the chrome. */}
      <div className="fixed inset-x-0 top-0 z-40 bg-[var(--t-bg)]">
        <HeroTopbar
          theme={theme}
          fps={meter?.fps ?? null}
          beatTitle={meter?.shotTitle ?? ACTS[0].title}
          particles={meter?.particles ?? 0}
          onThemeChange={changeTheme}
        />
        <TickerTape />
      </div>

      {/* Content sits above the fixed canvas layers in normal document flow,
          so the page can be as tall as the content needs. */}
      <main className="relative z-10">
        <HeroAct />
        <ProfileAct />
        <LeadershipAct />
        <SkillsAct />
        <ProjectsAct />
        <ExperienceAct />
        <ContactAct />
        <footer className="mx-auto w-full max-w-6xl px-5 pb-16 sm:px-8">
          <div className="border-t border-[var(--t-grid)] pt-4 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[var(--t-fg-faint)]">
            Darian Wong · Vancouver, BC · Built with Next.js, GSAP and Canvas
          </div>
        </footer>
      </main>
    </div>
  );
}
